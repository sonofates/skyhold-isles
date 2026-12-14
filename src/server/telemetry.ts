import process from 'node:process';
import { Pool } from 'pg';
import { ENEMY_DEFS } from '../data/enemies.ts';
import { TOWER_DEFS } from '../data/towers.ts';
import { LEVELS_2D } from '../data/levels2d/index.ts';
import { isDemoIsland } from '../challenge/ids.ts';
import { REVISION } from '../challenge/setup.ts';
import { MAX_BATCH, MAX_BUILDS, type BattleEvent } from '../telemetry/model.ts';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const fields = ['id','session','edition','island','mode','revision','outcome','wave','lives',
  'towers','firstLeak','leaks','seconds','device'];
const modes = ['easy','normal','hard','challenge','daily','endless','voyage'];
const islands = new Map(LEVELS_2D.map(l => [l.id, l.layout2d!.plots.length]));
const int = (n: unknown, min: number, max: number) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
function object(x: unknown): x is Record<string, unknown> {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}
function exact(x: unknown, names: string[]): x is Record<string, unknown> {
  return object(x) && Object.keys(x).length === names.length && names.every(k => Object.hasOwn(x, k));
}

// Reject unexpected fields even inside JSONB. No free-form strings, URL,
// cookie, IP address or challenge identifier reaches the database.
export function validEvent(e: unknown): e is BattleEvent {
  if (!exact(e, fields) || typeof e.id !== 'string' || !uuid.test(e.id) ||
      typeof e.session !== 'string' || !uuid.test(e.session) || e.revision !== REVISION ||
      typeof e.island !== 'string' || typeof e.mode !== 'string') return false;
  const plots = islands.get(e.island);
  if (!plots) return false;
  if (e.edition === 'demo') {
    if (!isDemoIsland(e.island) || (e.mode !== 'normal' && e.mode !== 'rescue')) return false;
  } else if (e.edition !== 'full' || !modes.includes(e.mode)) return false;
  if ((e.outcome !== 'won' && e.outcome !== 'lost') || (e.device !== 'mobile' && e.device !== 'desktop') ||
      !int(e.wave, 1, 1000000) || !int(e.lives, 0, 10000) || !int(e.seconds, 0, 604800)) return false;
  if (!Array.isArray(e.towers) || e.towers.length > MAX_BUILDS ||
      !e.towers.every(t => exact(t, ['type','tier','plot']) && typeof t.type === 'string' &&
        Object.hasOwn(TOWER_DEFS, t.type) && int(t.tier, 1, 4) && int(t.plot, 0, plots - 1))) return false;
  if (!object(e.leaks) || !Object.entries(e.leaks).every(([k, v]) =>
    Object.hasOwn(ENEMY_DEFS, k) && int(v, 1, 1000000))) return false;
  return e.firstLeak === null ? Object.keys(e.leaks).length === 0 :
    typeof e.firstLeak === 'string' && Object.hasOwn(e.leaks, e.firstLeak);
}

const maxBytes = 56000;
async function body(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let size = 0, text = '';
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) return text + decoder.decode();
    size += chunk.value.length;
    if (size > maxBytes) { void reader.cancel().catch(() => {}); return null; }
    text += decoder.decode(chunk.value, { stream: true });
  }
}
function reply(status: number) {
  const headers = new Headers({ 'cache-control': 'no-store' });
  if (status === 429) headers.set('retry-after','60');
  return new Response(null, { status, headers });
}

export async function ingest(req: Request, db: Pool) {
  if (req.method !== 'POST') return reply(405);
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return reply(415);
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return reply(403);
  if (Number(req.headers.get('content-length')) > maxBytes) return reply(413);
  let events: BattleEvent[];
  try {
    const text = await body(req);
    if (text === null) return reply(413);
    const input: unknown = JSON.parse(text);
    if (!exact(input, ['events']) || !Array.isArray(input.events) || !input.events.length ||
        input.events.length > MAX_BATCH || !input.events.every(validEvent)) return reply(400);
    events = input.events;
  } catch { return reply(400); }
  try {
    // Bound total request pressure as well as each ephemeral session. No
    // network address or account identifiers (including digests) are used.
    const sessions = [...new Set(events.map(e => e.session))].sort();
    const { rows } = await db.query<{ subject: string; hits: number }>(
      `with expired as (delete from skyhold.quota where bucket < now() - interval '3 minutes')
       insert into skyhold.quota(route,subject,bucket,hits)
       select 'telemetry',subject,date_trunc('minute',now()),1 from unnest($1::text[]) as subject
       on conflict(route,subject,bucket) do update set hits=skyhold.quota.hits+1
       returning subject,hits`, [['global', ...sessions]]);
    if (rows.some(r => r.hits > (r.subject === 'global' ? 3000 : 60))) return reply(429);
    await db.query(
      `insert into skyhold.battle_events
        (id,session_id,edition,island,mode,revision,outcome,wave,lives,towers,first_leak,leaks,seconds,device)
       select id,session,edition,island,mode,revision,outcome,wave,lives,towers,"firstLeak",leaks,seconds,device
       from jsonb_to_recordset($1::jsonb) as b(id uuid, session uuid, edition text, island text, mode text,
         revision text, outcome text, wave int, lives int, towers jsonb, "firstLeak" text, leaks jsonb,
         seconds int, device text) order by id on conflict do nothing`,
      [JSON.stringify(events)]);
    return reply(204);
  } catch { return reply(503); }
}

let db: Pool | undefined;
export function handleTelemetry(req: Request) {
  const connectionString = process.env.SKYHOLD_DATABASE_URL;
  if (!connectionString) return reply(503);
  db ??= new Pool({ connectionString, ssl: { rejectUnauthorized: true }, max: 2,
    connectionTimeoutMillis: 3000, idleTimeoutMillis: 10000, statement_timeout: 5000 });
  return ingest(req, db);
}
