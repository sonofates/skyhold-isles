import assert from 'node:assert/strict';
import { log } from 'node:console';
const { Request } = globalThis;
import { details } from '../../src/server/challenges.ts';
import { serve } from '../../.challenge/handler.mjs';
import { GET } from '../../api/challenge.js';
import { localPool, secret } from './local.mjs';
import { EventBus } from '../../src/core/eventBus.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { restoreRescue } from '../../src/sim/rescue.ts';
import { setupFor } from '../../src/challenge/setup.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { BALANCE } from '../../src/data/balance.ts';

let db = await localPool();
function session() {
  let cookie = '';
  return async (op, body, status = 200, ip = '127.0.0.1') => {
    const method = body === undefined ? 'GET' : 'POST';
    const request = new Request('https://localhost/api/challenge?op=' + op, {
      headers: { 'content-type': 'application/json', cookie },
      method,
      body: JSON.stringify(body),
    });
    const res = await serve(request, db, secret, ip);
    const next = res.headers.get('set-cookie');
    if (next) cookie = next.split(';')[0];
    const result = await res.json();
    assert.equal(res.status, status, op + ' returned ' + res.status + ' ' + result.error);
    if (status === 429) assert.ok(res.headers.get('retry-after'));
    return result;
  };
}
function play({ island, seed, revision, handoff }, defend = false) {
  const level = getLevelById(island);
  const setup = setupFor(island, seed);
  const w = handoff
    ? restoreRescue(level, setup, revision, handoff)
    : new SimWorld(level, new EventBus(), { ...setup, recordCommands: true });
  try {
    const pending = [...level.scriptedBuildOrder];
    while (w.outcome === 'ongoing' && w.tick < 100000) {
      if (w.tick % 120 === 0) {
        if (defend) {
          while (pending.length) {
            const a = pending[0];
            const ok =
              a.action === 'build'
                ? w.placeTowerOnPlot(a.col, a.towerType, a.targetingMode)
                : w.upgradeTower(w.grid.getTowerIdAt(a.col, 0));
            if (!ok) break;
            pending.shift();
          }
          const e = w.enemyPool.items.find((x) => x.active);
          if (e) {
            w.castOvercharge();
            w.castMeteor(e.x, e.z);
            w.castHeroSkill(0, e.x, e.z);
            w.castHeroSkill(1);
          }
        }
        if (!defend || w.waveSystem.state !== 'clearing') w.startNextWave();
      }
      w.fixedTick(BALANCE.fixedDt);
    }
    const { summary, commands: inputs } = w.exportReplay();
    assert.notEqual(summary.outcome, 'ongoing');
    return { body: { revision, inputs, stateHash: summary.stateHash }, summary };
  } finally {
    w.dispose();
  }
}
try {
  assert.equal((await GET(new Request('https://localhost'))).status, 503);
  const owner = session(),
    guest = session();
  await owner('start', { island: 'i10' }, 400);
  await owner('start', { island: 'i01', seed: 1 }, 400);
  await owner('start', { island: 'l1c', locale: 'xx' }, 400);
  const attempt = await owner('start', { island: 'l1c', locale: 'tr', displayName: 'Emre' }, 201);
  const op = 'score&attempt=' + attempt.attempt;
  const { body, summary } = play(attempt);
  assert.equal(summary.outcome, 'lost');
  await guest(op, body, 404);
  await owner(op, { ...body, score: 900 }, 422);
  await owner(op, { ...body, stateHash: '0123456789abcdef' }, 422);
  await owner(op, { ...body, inputs: [{ seq: 0, tick: 0, command: { kind: 'enterEndless' } }] }, 422);
  const [a, b] = await Promise.all([owner(op, body), owner(op, body)]);
  assert.deepEqual(a, b);
  assert.deepEqual(a.result, summary);
  assert.equal(a.score, 0);
  assert.match(a.code, /^[\w-]{16}$/);
  await owner(op, body, 200);
  await owner(op, body, 429, '127.0.0.2');
  log('Hash, ownership, replay validation, concurrent idempotency and player quota passed');
  await db.end();
  db = await localPool();
  const lookup = 'invite&code=' + a.code;
  assert.equal((await guest(lookup)).attempts, 0);
  const edit = { code: a.code, displayName: 'Özgür' };
  await guest('share', edit, 404);
  await owner('share', { ...edit, locale: 'en' }, 400);
  await owner('share', { ...edit, displayName: 42 }, 400);
  await owner('share', { ...edit, displayName: '---' }, 400);
  const [alias, same] = await Promise.all([owner('share', edit), owner('share', edit)]);
  assert.deepEqual(alias, same);
  assert.notEqual(alias.code, a.code);
  assert.equal(alias.locale, 'tr');
  assert.equal((await details(db, alias.code)).displayName, 'Özgür');
  assert.equal((await details(db, a.code)).displayName, 'Emre');
  assert.equal((await owner('share', { ...edit, displayName: '' })).displayName, 'Kaptan');
  assert.equal((await owner('share', { ...edit, displayName: 'Emre' })).code, a.code);
  const resume = await guest('start', { code: alias.code }, 201);
  assert.ok([15, 20, 25, 30].includes(a.seconds));
  assert.equal(resume.handoff.tick, summary.totalTicks - a.seconds * 60);
  const row = (
    await db.query(
      'select i.scene,i.locale,i.display_name,s.rescue_tick from skyhold.scores s join skyhold.invites i on i.code=s.rescue where attempt=$1',
      [attempt.attempt],
    )
  ).rows[0];
  assert.equal(row.locale, 'tr');
  assert.equal(row.display_name, 'Emre');
  assert.equal(row.rescue_tick, resume.handoff.tick);
  const restored = restoreRescue(
    getLevelById(resume.island),
    setupFor(resume.island, resume.seed),
    resume.revision,
    resume.handoff,
  );
  assert.equal(restored.gold, row.scene.gold);
  assert.equal(restored.lives, row.scene.lives);
  restored.dispose();
  assert.ok(resume.handoff.state.length > 1000);
  assert.equal((await guest(lookup)).attempts, 0);
  const continued = play(resume);
  // Dropping the original post-handoff wave calls can change the outcome.
  const retry = 'score&attempt=' + resume.attempt;
  await guest(retry, { ...continued.body, handoff: resume.handoff }, 422);
  const loss = await guest(retry, continued.body);
  assert.equal(loss.result.stateHash, continued.summary.stateHash);
  if (loss.code) assert.notEqual(loss.code, a.code);
  assert.equal((await guest(lookup)).attempts, 1);
  assert.equal((await guest('invite&code=' + alias.code)).attempts, 1);
  log('Named links preserve creator, locale, snapshot and shared counts');
  const winning = await guest('start', { island: 'l1c' }, 201);
  const win = play(winning, true);
  const receipt = await guest('score&attempt=' + winning.attempt, win.body);
  assert.equal(receipt.result.outcome, 'won');
  assert.ok(receipt.score > 0 && !receipt.code);
  log('Persistent full snapshot, resumption, verified counts and win', receipt.score);
  const search = session();
  const noLine = await search('start', { island: 'i06' }, 201);
  const world = new SimWorld(getLevelById(noLine.island), new EventBus(), {
    ...setupFor(noLine.island, noLine.seed),
    recordCommands: true,
  });
  world.startNextWave();
  while (world.outcome === 'ongoing' && world.tick < 10000) world.fixedTick(1 / 60);
  const unwon = world.exportReplay();
  world.dispose();
  assert.equal(unwon.summary.outcome, 'lost');
  const blocked = await search('score&attempt=' + noLine.attempt, {
    revision: noLine.revision,
    inputs: unwon.commands,
    stateHash: unwon.summary.stateHash,
  });
  assert.equal(blocked.code, null);
  assert.equal(blocked.seconds, null);
  log('Unsolved loss saved without invite');
  for (const [op, body, limit] of [
    ['start', {}, 30],
    ['score', {}, 20],
    ['share', {}, 40],
    ['invite', undefined, 120],
    ['play', undefined, 120],
    ['image', undefined, 60],
  ]) {
    const ip = '127.0.0.' + limit;
    const status = body === undefined ? 404 : 400;
    const batch = Array.from({ length: limit }, () => session()(op, body, status, ip));
    await Promise.all(batch);
    await session()(op, body, 429, ip);
  }
  log('All IP quotas enforced across distinct identities');
  for (const [op, body, limit] of [
    ['start', {}, 12],
    ['share', {}, 15],
    ['invite', undefined, 60],
    ['play', undefined, 60],
    ['image', undefined, 20],
  ]) {
    const same = session();
    for (let i = 0; i <= limit; i++)
      await same(op, body, i === limit ? 429 : body === undefined ? 404 : 400, '127.1.0.' + (i + 1));
  }
  log('Start and lookup player quotas enforced across IP changes');
} finally {
  await db.end();
}
