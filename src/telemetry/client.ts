import { REVISION } from '../challenge/setup.ts';
import { observeBattle, type WatchBattle } from './battle.ts';
import type { BattleEvent, BattleMode } from './model.ts';
import { createOutbox } from './queue.ts';

let enqueue: ReturnType<typeof createOutbox> | undefined;
let session: string | undefined;

function sessionId(): string {
  if (session) return session;
  const key = 'skyhold.battle-session';
  const id = crypto.randomUUID();
  try {
    const existing = sessionStorage.getItem(key);
    if (existing && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(existing))
      return session = existing;
    sessionStorage.setItem(key, id);
  } catch { /* A blocked session store limits this id to the current page. */ }
  return session = id;
}

// Called even on the map so a previous offline session can finish sending.
export function startWebOutbox() {
  if (!/^https?:$/.test(location.protocol)) return;
  enqueue ??= createOutbox();
}

export function watchWebBattle(edition: BattleEvent['edition'], mode: BattleMode): WatchBattle {
  return (world, bus) => observeBattle(world, bus, sample => {
    enqueue?.({
      ...sample, edition, mode, revision: REVISION, id: crypto.randomUUID(), session: sessionId(),
      device: matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop',
    });
  });
}
