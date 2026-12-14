import { MAX_BATCH, type BattleEvent } from './model.ts';

// One IndexedDB record per battle. Tabs can drain the same ids safely. Never
// clear the entire outbox on success, another tab may have added a battle.
const LIMIT = 100;
const WEEK = 7 * 24 * 3600 * 1000;
const STORE = 'pending';
interface Pending { queued: number; event: BattleEvent }

function open(): Promise<IDBDatabase | null> {
  return new Promise<IDBDatabase | null>((resolve) => {
    const request = indexedDB.open('skyhold-battle-outbox', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'event.id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = request.onblocked = () => resolve(null);
  }).catch(() => null);
}

async function change(db: IDBDatabase | null, action: (s: IDBObjectStore) => void) {
  if (!db) return;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject();
    action(tx.objectStore(STORE));
  }).catch(() => undefined); // Memory still works with a blocked or full store.
}

export function createOutbox() {
  const db = open();
  const pending = new Map<string, Pending>();
  let timer: number | undefined;
  let busy = false;
  let retry = 1000;
  let batchSize = MAX_BATCH;

  function forget(ids: string[]) {
    for (const id of ids) pending.delete(id);
    if (ids.length) void db.then(d => change(d, s => { for (const id of ids) s.delete(id); }));
  }
  function trim() {
    const cutoff = Date.now() - WEEK;
    const rows = [...pending.values()].sort((a, b) => b.queued - a.queued);
    forget(rows.filter((r, i) => r.queued < cutoff || i >= LIMIT).map(r => r.event.id));
  }
  function schedule(ms: number) {
    if (timer === undefined && pending.size)
      timer = window.setTimeout(flush, ms);
  }
  async function flush() {
    window.clearTimeout(timer);
    timer = undefined;
    if (busy || !pending.size) return;
    trim();
    if (!pending.size) return;
    // Connectivity flags can be stale. The actual POST decides delivery.
    busy = true;
    const events = [...pending.values()].slice(0, batchSize).map(r => r.event);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    let delay = 100;
    try {
      const response = await fetch('/api/telemetry', {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'content-type': 'application/json' }, mode: 'same-origin',
        redirect: 'error', cache: 'no-store', keepalive: true,
        body: JSON.stringify({ events }), signal: controller.signal,
      });
      if (response.status === 204) {
        forget(events.map(e => e.id));
        batchSize = MAX_BATCH;
        retry = 1000;
      } else if ([400, 413, 422].includes(response.status)) {
        // Split on permanent rejection so one invalid event cannot lose a valid batch.
        if (events.length === 1) forget([events[0].id]);
        batchSize = 1;
      } else {
        delay = response.status === 429 ? 60000 : retry;
      }
    } catch {
      delay = retry;
    } finally {
      window.clearTimeout(timeout);
      busy = false;
      if (delay >= 1000) retry = Math.min(300000, retry * 2);
      schedule(delay);
    }
  }
  void db.then(d => change(d, s => {
    const read = s.getAll();
    read.onsuccess = () => {
      for (const row of read.result as Pending[]) pending.set(row.event.id, row);
      trim();
      schedule(250);
    };
  }));
  window.addEventListener('online', flush);
  window.addEventListener('pagehide', flush);
  window.addEventListener('pageshow', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) void flush(); });
  return (event: BattleEvent) => {
    const row = { queued: Date.now(), event };
    pending.set(event.id, row);
    void db.then(d => change(d, s => s.put(row)));
    trim();
    schedule(350);
  };
}
