import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { getLevelById } from '../data/levels2d/index.ts';
import { isDemoIsland, type DemoIsland } from '../challenge/ids.ts';
import { setupFor, REVISION } from '../challenge/setup.ts';
import type { RescueSnapshot } from '../sim/rescue.ts';
import { publicName, shareProfile, type ShareProfile } from '../challenge/profile.ts';
import { chooseRescue, type Scene } from './rescueSolver.ts';
import { verifyBattle, type ChallengeRules } from './verifyBattle.ts';

export class Problem extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function checkCode(code: string | null): string {
  if (!code || !/^[\w-]{16}$/.test(code)) throw new Problem(404, 'invite');
  return code;
}

interface Session extends ShareProfile {
  island: DemoIsland;
  seed: string;
  revision: string;
  handoff: RescueSnapshot | null;
  invite: string | null;
}

export async function start(db: Pool, player: string, body: unknown) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((k) => !['island', 'code', 'locale', 'displayName'].includes(k)) ||
    Object.hasOwn(body, 'island') === Object.hasOwn(body, 'code')
  )
    throw new Problem(400, 'start');
  const locale = 'locale' in body ? body.locale : 'en';
  const nickname = 'displayName' in body ? body.displayName : '';
  if ((locale !== 'tr' && locale !== 'en') || typeof nickname !== 'string' || nickname.length > 80)
    throw new Problem(400, 'profile');
  const { displayName } = shareProfile(locale, nickname);
  const attempt = randomUUID();
  let seed: number, island: DemoIsland;
  let invite: string | null = null,
    handoff: RescueSnapshot | null = null;
  if ('island' in body && isDemoIsland(body.island)) {
    island = body.island;
    seed = randomBytes(4).readUInt32BE();
  } else if ('code' in body && typeof body.code === 'string') {
    invite = (await resolveLink(db, checkCode(body.code))).invite;
    const {
      rows: [row],
    } = await db.query<Session>('select island,seed,handoff,revision from skyhold.invites where code=$1', [
      invite,
    ]);
    if (!row) throw new Problem(404, 'invite');
    if (row.revision !== REVISION || !isDemoIsland(row.island)) throw new Problem(409, 'revision');
    island = row.island;
    seed = Number(row.seed);
    handoff = row.handoff;
  } else throw new Problem(400, 'island');
  await db.query(
    'insert into skyhold.attempts(id,player,island,seed,revision,invite,locale,display_name) values($1,$2,$3,$4,$5,$6,$7,$8)',
    [attempt, player, island, seed, REVISION, invite, locale, displayName],
  );
  return { attempt, revision: REVISION, island, seed, handoff, locale, displayName };
}

async function resolveLink(db: Pool, code: string) {
  const {
    rows: [alias],
  } = await db.query<{ invite: string; displayName: string }>(
    'select invite,display_name as "displayName" from skyhold.invite_names where code=$1',
    [code],
  );
  return alias ?? { invite: code, displayName: null };
}

// Only the creator of an already verified rescue may issue a named link.
// Never edit a shared URL or copy a snapshot when the player changes the name.
export async function personalize(db: Pool, player: string, body: unknown) {
  if (
    !body ||
    typeof body !== 'object' ||
    !('code' in body) ||
    typeof body.code !== 'string' ||
    !('displayName' in body) ||
    typeof body.displayName !== 'string' ||
    body.displayName.length > 80 ||
    Object.keys(body).length !== 2
  )
    throw new Problem(400, 'share');
  if (body.displayName.trim() && !publicName(body.displayName)) throw new Problem(400, 'profile');
  const code = checkCode(body.code);
  const {
    rows: [original],
  } = await db.query<ShareProfile>(
    `select i.locale, i.display_name as "displayName" from skyhold.invites i
     join skyhold.scores s on s.rescue=i.code
     join skyhold.attempts a on a.id=s.attempt
     where i.code=$1 and a.player=$2 and i.revision=$3`,
    [code, player, REVISION],
  );
  if (!original) throw new Problem(404, 'invite');
  const profile = shareProfile(original.locale, body.displayName);
  if (profile.displayName === original.displayName) return { code, ...profile };
  const {
    rows: [created],
  } = await db.query<{ code: string }>(
    `insert into skyhold.invite_names(code,invite,display_name)
     values($1,$2,$3) on conflict(invite,display_name) do nothing returning code`,
    [randomBytes(12).toString('base64url'), code, profile.displayName],
  );
  if (created) return { ...created, ...profile };
  // A separate statement sees the committed winning insert on concurrent retries.
  const {
    rows: [prior],
  } = await db.query<{ code: string }>(
    'select code from skyhold.invite_names where invite=$1 and display_name=$2',
    [code, profile.displayName],
  );
  return { ...prior, ...profile };
}

export async function details(db: Pool, code: string) {
  const link = await resolveLink(db, code);
  const {
    rows: [row],
  } = await db.query<
    ShareProfile & {
      island: DemoIsland;
      wave: number;
      attempts: number;
      wins: number;
      seconds: number;
      scene: Scene;
    }
  >(
    `select i.island,i.wave,i.locale,i.display_name as "displayName",i.scene,i.seconds,count(s.attempt)::int attempts,
     count(*) filter(where s.outcome='won')::int wins from skyhold.invites i
     left join skyhold.attempts a on a.invite=i.code
     left join skyhold.scores s on s.attempt=a.id
     where i.code=$1 and i.revision=$2 group by i.code`,
    [link.invite, REVISION],
  );
  if (!row || !isDemoIsland(row.island)) throw new Problem(404, 'invite');
  return { code, ...row, displayName: link.displayName ?? row.displayName };
}

export async function submit(db: Pool, player: string, attempt: string | null, body: unknown) {
  if (!attempt || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(attempt))
    throw new Problem(400, 'attempt');
  const {
    rows: [a],
  } = await db.query<Session>(
    `select a.island,a.seed,a.revision,a.invite,i.handoff,a.locale,a.display_name as "displayName" from skyhold.attempts a
    left join skyhold.invites i on i.code=a.invite where a.id=$1 and a.player=$2`,
    [attempt, player],
  );
  if (!a) throw new Problem(404, 'attempt');
  if (a.revision !== REVISION || !isDemoIsland(a.island)) throw new Problem(409, 'revision');
  const digest = createHash('sha256').update(JSON.stringify(body)).digest('hex');
  const previous = async () => {
    const {
      rows: [s],
    } = await db.query(
      'select digest,points,summary,rescue,rescue_tick from skyhold.scores where attempt=$1',
      [attempt],
    );
    if (!s) return null;
    if (s.digest !== digest) throw new Problem(409, 'finished');
    return {
      score: s.points,
      result: s.summary,
      code: s.rescue,
      seconds: s.rescue ? (s.summary.totalTicks - s.rescue_tick) / 60 : null,
    };
  };
  const prior = await previous();
  if (prior) return prior;
  const rules: ChallengeRules = {
    revision: REVISION,
    level: getLevelById(a.island)!,
    setup: setupFor(a.island, Number(a.seed)),
    handoff: a.handoff ?? undefined,
    maxTick: 60 * 60 * 40,
    maxInputs: 2000,
    score: (r) => (r.outcome === 'won' ? r.stars * 100000 + r.lives * 1000 + Math.min(r.gold, 999) : 0),
  };
  const verified = verifyBattle(rules, body);
  if (!verified.ok) throw new Problem(422, verified.reason);
  const { result, score } = verified;
  const rescue = result.outcome === 'lost' ? chooseRescue(rules, body, result.totalTicks) : null;
  const code = rescue ? randomBytes(12).toString('base64url') : null;
  const client = await db.connect();
  try {
    await client.query('begin');
    if (rescue)
      await client.query(
        `insert into skyhold.invites(code,island,revision,seed,handoff,wave,scene,seconds,locale,display_name)
         values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          code,
          a.island,
          REVISION,
          a.seed,
          rescue.snapshot,
          rescue.scene.wave,
          rescue.scene,
          rescue.seconds,
          a.locale,
          a.displayName,
        ],
      );
    // Concurrent duplicate submissions cannot create a second invite or score.
    const saved = await client.query(
      `insert into skyhold.scores(attempt,digest,outcome,points,summary,inputs,rescue,rescue_tick)
       values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(attempt) do nothing`,
      [
        attempt,
        digest,
        result.outcome,
        score,
        result,
        JSON.stringify((body as { inputs: unknown[] }).inputs),
        code,
        rescue?.snapshot.tick ?? null,
      ],
    );
    if (!saved.rowCount) {
      await client.query('rollback');
      return previous();
    }
    await client.query('commit');
    return { score, result, code, seconds: rescue?.seconds ?? null };
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
