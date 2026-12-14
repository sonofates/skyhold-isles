import { specializationsFor, TOWER_DEFS } from '../../src/data/towers.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { FixedTimestepStepper } from '../../src/core/gameLoop.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { getLevelById, LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { campaignLevel, VOYAGE_V1_PRESSURE, withCampaignTuning, withDifficulty } from '../../src/data/difficulty.ts';
import { combineRunModifiers } from '../../src/data/runModifiers.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { computeSimStateHash, serializeSimReplay } from '../../src/sim/replay.ts';
import { applyRunCommand, RunRecorder, ReplayCursor } from '../../src/render2d/ui/replay2d.ts';

import { battleState } from '../../src/sim/battleState.ts';
import { captureRescue, restoreRescue } from '../../src/sim/rescue.ts';

const dt = BALANCE.fixedDt;
const limit = 90000;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const check = (c, m) => {
  if (!c) throw new Error(m);
};
function noRandom(f) {
  const prev = Math.random;
  Math.random = () => {
    throw new Error('Math.random used in simulation');
  };
  try {
    return f();
  } finally {
    Math.random = prev;
  }
}

const special = [
  ['l1c', 'easy', 'bran'],
  ['i03', 'hard', null],
  ['i16', 'easy', 'wren'],
  ['i16', 'hard', 'bran'],
  ['i09', 'normal', 'wren', 'rich'],
  ['i54', 'normal', 'wren', 'rich'],
  ['i03', 'normal', 'wren', 'endless'],
  ['i05', 'normal', 'bran', 'restricted'],
  ['l1c', 'normal', 'wren', 'rich'],
  ['i26', 'easy', 'wren', 'items'],
];
function recipe(id, index, diff, hero, profile) {
  const seed = (0xa5b30001 + 65537 * index) >>> 0;
  const extras =
    profile === 'stress'
      ? { startGoldBonus: 12000, bonusLives: 500 }
      : profile === 'rich'
        ? { startGoldBonus: 7500 }
        : profile === 'restricted'
          ? { bannedTowers: ['cannon', 'archer'], abilitiesDisabled: true, maxLives: 1 }
          : {};
  const mods = withDifficulty(combineRunModifiers(extras), diff);
  return {
    name: [id, diff, profile].join('-'),
    id,
    profile,
    options: {
      seed,
      heroId: hero,
      heroLevel: hero === 'wren' ? 12 : 6,
      heroSkills: hero === 'wren' ? ['wren_vol_1', 'wren_vol_2', 'wren_vol_3'] : [],
      modifiers: profile === 'endless' ? mods : withCampaignTuning(mods, id),
      itemBelt: profile === 'items' ? { skyPurse: 1, galeBell: 1, emberPot: 1 } : {},
    },
  };
}
export function levelForCase(cfg) {
  const level = getLevelById(cfg.id);
  return cfg.profile === 'endless' ? level : campaignLevel(level, cfg.options.modifiers.marketDifficulty);
}
function fresh(cfg, record, level = levelForCase(cfg)) {
  const w = new SimWorld(level, new EventBus(), { ...cfg.options, recordCommands: record });
  if (cfg.profile === 'endless') check(w.startEndlessFromStart(), 'endless init');
  return w;
}
function decisions(w, t, send, profile) {
  const road = w.level.layout2d.paths[0];
  const point = road[Math.floor(road.length / 2)];
  const aim = { x: point.x, z: point.z };
  if (t === 0) {
    send({ k: 'build', plot: 0, type: 'archer' });
    send({ k: 'build', plot: 1, type: 'cannon' });
    if (profile === 'rich' || profile === 'stress') {
      const id = w.towers[0].id;
      send({ k: 'upgrade', id });
      send({ k: 'upgrade', id });
      send({ k: 'spec', id, spec: 'swallow' });
      send({ k: 'ability', id, ability: 'flock' });
      const roster = ['tesla', 'frost', 'barracks', 'mortar', 'ballista', 'beacon', 'sunlens', 'archer'];
      for (let i = 2; i < w.level.layout2d.plots.length; i++)
        send({ k: 'build', plot: i, type: roster[(i - 2) % roster.length] });
      for (const tower of w.towers.slice(1)) {
        send({ k: 'upgrade', id: tower.id });
        send({ k: 'upgrade', id: tower.id });
      }
    }
    send({ k: 'speed', s: 2 });
  }
  if (t % 180 === 30 && w.waveSystem.canStartNextWave()) send({ k: 'wave' });
  if (t % 360 === 80) {
    const plot = w.level.layout2d.plots.findIndex((_, i) => w.grid.getTowerIdAt(i, 0) === -1);
    if (plot >= 0)
      send({
        k: 'build',
        plot,
        type: ['barracks', 'archer', 'tesla', 'cannon', 'frost'][Math.floor(t / 360) % 5],
      });
  }
  if (t === 150 && w.towers[0]) send({ k: 'target', id: w.towers[0].id, mode: 'strongest' });
  if (t === 300) {
    const b = w.towers.find((k) => k.type === 'barracks');
    if (b) send({ k: 'rally', id: b.id, ...aim });
  }
  if (t % 480 === 190 && w.towers.length)
    send({ k: 'upgrade', id: w.towers[Math.floor(t / 480) % w.towers.length].id });
  if (t === 1200 && w.towers.length > 3) send({ k: 'sell', id: w.towers.at(-1).id });
  if (t % 1800 === 60 && w.hero) send({ k: 'heroMove', ...aim });
  if (t % 900 === 420 && w.hero) {
    send({ k: 'heroSkill', slot: 0, ...aim });
    send({ k: 'heroSkill', slot: 1, x: null, z: null });
  }
  if (t % 1800 === 450) {
    send({ k: 'meteor', ...aim });
    send({ k: 'overcharge' });
  }
  if (profile === 'items') {
    if (t === 90) send({ k: 'item', id: 'skyPurse' });
    if (t === 360) send({ k: 'item', id: 'galeBell' });
    if (t === 600) send({ k: 'item', id: 'emberPot', ...aim });
  }
}
function trace(w, states) {
  if (w.tick % 300 === 0 || w.outcome !== 'ongoing') states.push([w.tick, computeSimStateHash(w)]);
}
function record(cfg, level = levelForCase(cfg)) {
  const w = fresh(cfg, true, level),
    recorder = new RunRecorder(cfg.id),
    states = [];
  let handoff;
  const send = (c) => {
    if (c.k !== 'item') recorder.push(w.tick, c);
    const ok = applyRunCommand(w, c);
    if (ok && c.k === 'item') recorder.push(w.tick, c);
  };
  while (w.outcome === 'ongoing' && w.tick < limit) {
    if (w.tick === 777) handoff = captureRescue(w, 'audit');
    if (w.tick % 10 === 0) decisions(w, w.tick, send, cfg.profile);
    w.fixedTick(dt);
    trace(w, states);
  }
  check(w.outcome !== 'ongoing', 'timeout ' + cfg.name);
  const log = {
    cfg,
    ui: recorder.finish(w, w.tick),
    sim: JSON.parse(serializeSimReplay(w.exportReplay())),
    states,
    rng: w.heroSystem.rng.getState(),
  };
  check(
    handoff && log.ui.end.stateHash === log.sim.summary.stateHash && same(log.ui.inputs, log.sim.commands),
    'recording mismatch ' + cfg.name,
  );
  const final = battleState(w);
  w.dispose();
  return { log, final, handoff };
}
export function generate() {
  return noRandom(() => {
    check(dt === 1 / 60 && LEVELS_2D.length === 55, 'unexpected build');
    const cases = LEVELS_2D.map((l, i) => recipe(l.id, i, 'normal', 'wren', 'campaign'));
    special.forEach(([id, d, h, p = 'extra'], i) => cases.push(recipe(id, i + 100, d, h, p)));
    LEVELS_2D.forEach((l, i) => cases.push(recipe(l.id, i + 200, 'normal', 'wren', 'stress')));
    return cases.map(cfg => record(cfg));
  });
}

// Test-only, synchronous fixture. Restore the old definitions while recording
// historical inputs, including non-Normal modes, then put live stats back.
export function archivedTowers(run) {
  const rates = { archer: [1.65, 1.95, 2.32], cannon: [0.72, 0.82, 0.95],
    tesla: [0.95, 1.06, 1.18], mortar: [0.38, 0.43, 0.5] };
  const branches = { farwatch: 1.6, swallow: 2.55, bellfoundry: 0.82 };
  const special = ['archer', 'cannon'].flatMap(type => specializationsFor(type))
    .filter(s => branches[s.id]).map(s => [s, s.changes.fireRate]);
  const live = Object.entries(rates).map(([type]) => [type, TOWER_DEFS[type]]);
  try {
    for (const [s] of special) s.changes.fireRate = branches[s.id];
    for (const [type, def] of live) {
      TOWER_DEFS[type] = { ...def, tiers: def.tiers.map((tier, i) => ({
        ...tier, fireRate: rates[type][i],
        ...(type === 'mortar' ? { damage: [82, 116, 160][i], splashRadius: [2.75, 3.1, 3.5][i] } : {}),
      })) };
    }
    return run();
  } finally {
    for (const [s, rate] of special) s.changes.fireRate = rate;
    for (const [type, def] of live) TOWER_DEFS[type] = def;
  }
}

// The archived audit recipes have no Workshop ranks. Keep their recordings
// reproducible without altering the live rules passed to any of the engines.
export function beforeBalancePass(cases) {
  return archivedTowers(() => noRandom(() => cases.map((entry) => {
    const { cfg } = entry.log;
    const current = cfg.options.modifiers;
    // Both historical corpora used the former Hard cooldown and respawn penalties.
    if (current.marketDifficulty === 'hard') {
      const modifiers = { ...current, abilityCooldownMul: 1.25, heroRespawnMul: 1.25 };
      return record({ ...cfg, options: { ...cfg.options, modifiers } });
    }
    if (current.marketDifficulty !== 'normal' || cfg.profile === 'endless') return record(cfg);
    const modifiers = { ...current, towerFireRateMul: {} };
    delete modifiers.formationHp;
    // Recreate canonical key order, including the original pressure when present.
    const original = VOYAGE_V1_PRESSURE[cfg.id];
    const archived = original ? combineRunModifiers(modifiers, original) : modifiers;
    return record({ ...cfg, options: { ...cfg.options, modifiers: archived } }, getLevelById(cfg.id));
  })));
}

// Retain the original input fingerprint as well as the current one. Earlier
// victories change when the UI recorder stops, so replay the six old rulesets
// rather than stripping a modifier from already truncated command streams.
export function beforeChapterFourTuning(cases) {
  return archivedTowers(() => noRandom(() => cases.map((entry) => {
    const { cfg } = entry.log;
    if (!['i30', 'i35', 'i36'].includes(cfg.id)) return entry;
    const modifiers = { ...cfg.options.modifiers };
    delete modifiers.formationHp;
    return record({ ...cfg, options: { ...cfg.options, modifiers } }, getLevelById(cfg.id));
  })));
}

// UI recordings contain rejected clicks and speed changes. In every engine,
// compare the accepted inputs as well as the actual unrounded terminal state.
function replay({ log, handoff }, mode) {
  const { cfg, sim } = log;
  const rescue = mode === 'rescue';
  const w = rescue ? restoreRescue(levelForCase(cfg), cfg.options, 'audit', handoff) : fresh(cfg, true);
  const states = [];
  const start = w.tick;
  const inputs = sim.commands.filter((e) => e.tick >= start);
  if (mode === 'ui') {
    const cursor = new ReplayCursor(log.ui);
    const stepper = new FixedTimestepStepper();
    stepper.simActive = true;
    const times = [1 / 144, 0, 0.15, 1 / 30, 1 / 60, 0.012, 1 / 90, 0.041];
    let frame = 0;
    while (w.outcome === 'ongoing' && w.tick < limit && frame < limit * 4) {
      stepper.speed = [1, 3, 2, 4][frame % 4];
      stepper.step(
        times[frame % times.length],
        (delta) => {
          check(delta === dt, 'variable simulation step');
          cursor.applyDue(w, w.tick);
          w.fixedTick(delta);
          trace(w, states);
        },
        () => w.outcome === 'ongoing' && w.tick < limit,
      );
      frame++;
    }
    check(cursor.applied === log.ui.commands.length, 'unused UI input ' + cfg.name);
  } else {
    let n = w.getRecordedCommands().length;
    while (w.outcome === 'ongoing' && w.tick < limit) {
      while (n < inputs.length && inputs[n].tick === w.tick) {
        check(w.applyCommand(inputs[n++].command), 'rejected command ' + cfg.name + ' ' + w.tick);
      }
      w.fixedTick(dt);
      trace(w, states);
    }
    check(n === inputs.length, 'unused input ' + cfg.name);
  }
  const actual = w.exportReplay();
  const expected = log.states.filter(([tick]) => tick > start);
  const mismatch = expected.findIndex((s, i) => !same(s, states[i]));
  const result = {
    name: cfg.name,
    sameInputs: same(
      actual.commands,
      inputs.map((e, seq) => ({ ...e, seq })),
    ),
    sameSummary: same(actual.summary, sim.summary),
    sameTrace: same(states, expected),
    firstMismatch: mismatch === -1 ? null : expected[mismatch][0],
    hash: actual.summary.stateHash,
    final: battleState(w),
  };
  w.dispose();
  return result;
}

export function recheck(batch, mode) {
  return noRandom(() => batch.map((entry) => replay(entry, mode)));
}

// Supplement the frozen 120 cases, which contain no win on the last life.
export function lastLife() {
  const cfg = recipe('i54', 105, 'normal', 'wren', 'rich');
  cfg.options.modifiers = { ...cfg.options.modifiers, maxLives: 1 };
  return noRandom(() => record(cfg));
}

export function rangeBoundary() {
  const w = fresh(recipe('l1c', 0, 'normal', null, 'edge'), false);
  const enemy = w.enemyPool.acquire();
  enemy.hp = 1;
  const hits = [];
  // Predecessor of 1.0, exactly 1.0, successor of 1.0 in binary64.
  for (const x of [1 - Number.EPSILON / 2, 1, 1 + Number.EPSILON]) {
    w.spatialHash.clear();
    enemy.x = x;
    w.spatialHash.insertEnemy(enemy);
    w.spatialHash.queryBuf.set([0, 0, 1, 0]);
    hits.push(w.spatialHash.pickTargetFromBuf('first', w.enemyPool.items, true) === enemy);
  }
  w.dispose();
  return hits;
}
