import { describe, expect, it } from 'vitest';
import { EventBus, type GameEventMap } from '../../src/core/eventBus.ts';
import type { EnemyType } from '../../src/core/types.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { CAMPAIGN_ORDER } from '../../src/data/chapters.ts';
import type { LevelDef } from '../../src/data/levels/types.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { parseLevel2D, type Level2DJson } from '../../src/data/levels2d/loader.ts';
import {
  ALL_TOWER_TYPES,
  defaultTargetingFor,
  effectiveFireRate,
  specializationsFor,
  sunBeamFullHeatSec,
  sunBeamRamp,
  TOWER_DEFS,
  TOWER_TYPES,
  towerStats,
} from '../../src/data/towers.ts';
import { TOWER_UNLOCK_ISLAND, towerIntroducedOn, towerUnlockChapter, towerUnlockedOn } from '../../src/data/towerUnlock.ts';
import type { EnemyEntity, TowerEntity } from '../../src/sim/entities.ts';
import { computeSimStateHash, parseSimReplay, serializeSimReplay, SimReplayPlayer, SimWorld } from '../../src/sim/world.ts';

const DT = BALANCE.fixedDt;

/** One straight road (world x -8 → 8 at z 0); plot 0 sits 1.6 below the road at x = 0. */
const ROAD_JSON: Level2DJson = {
  id: 'lensroad',
  image: 'lensroad',
  imageSize: [1000, 500],
  safeArea: [0, 0, 1000, 500],
  entrances: [{ id: 'A', x: 100, y: 250 }],
  goal: [900, 250],
  paths: [
    [
      [100, 250],
      [900, 250],
    ],
  ],
  plots: [
    [500, 330],
    [500, 40],
    [700, 330],
  ],
  flightPath: [
    [100, 250],
    [900, 250],
  ],
};

function roadLevel(id = 'lensroad'): LevelDef {
  return {
    ...LEVEL_L1C,
    id,
    startingGold: 5000,
    layout2d: parseLevel2D(ROAD_JSON),
    waves: [{ clearBonus: 0, groups: [{ enemyType: 'grunt', count: 1, spawnInterval: 1, startDelay: 0 }] }],
  };
}

type Log = { [K in keyof GameEventMap]?: GameEventMap[K][] };

function setup(record = false): { world: SimWorld; log: Log; level: LevelDef } {
  const events = new EventBus();
  const log: Log = {};
  for (const k of ['sunFlare', 'towerFired'] as const) {
    events.on(k, (p) => {
      (log[k] ??= [] as never).push(p as never);
    });
  }
  const level = roadLevel();
  const world = new SimWorld(level, events, { recordCommands: record });
  return { world, log, level };
}

/** A foe parked at world x (speed 0), padded so it survives the test unless `hp` is given. */
function parkAt(world: SimWorld, type: EnemyType, x: number, hp = 1e6): EnemyEntity {
  const e = world.enemySystem.spawnEnemy(type, 1, false, 0)!;
  e.hp = hp;
  e.maxHp = Math.max(e.maxHp, hp);
  e.speed = 0;
  const v = { x: 0, y: 0, z: 0 };
  const dist = x + 8;
  world.enemySystem.getPath(e.flying, 0).sample(dist, v);
  e.dist = dist;
  e.x = e.prevX = v.x;
  e.y = e.prevY = v.y;
  e.z = e.prevZ = v.z;
  return e;
}

function lens(world: SimWorld, tier: 1 | 2 | 3 = 1, plot = 0): TowerEntity {
  const t = world.placeTowerOnPlot(plot, 'sunlens');
  if (!t) throw new Error('sun lens not built');
  for (let k = 1; k < tier; k++) expect(world.upgradeTower(t.id)).toBe(true);
  return t;
}

function tick(world: SimWorld, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) world.fixedTick(DT);
}

describe('sun lens data', () => {
  it('is a 2D-only attack tower that hits flyers, with rising ramps per tier', () => {
    const def = TOWER_DEFS.sunlens;
    expect(def.role).toBe('attack');
    expect(def.hitsFlyers).toBe(true);
    expect(def.only2d).toBe(true);
    expect(TOWER_TYPES).not.toContain('sunlens');
    const [t1, t2, t3] = def.tiers;
    for (const [a, b] of [
      [t1, t2],
      [t2, t3],
    ] as const) {
      expect(b.damage).toBeGreaterThan(a.damage);
      expect(b.range).toBeGreaterThan(a.range);
      expect(b.beamRampMax!).toBeGreaterThan(a.beamRampMax!);
    }
    expect(t3.beamSearing).toBe(true);
  });

  it('ramps linearly to its cap and reports the time to full heat', () => {
    const t1 = TOWER_DEFS.sunlens.tiers[0];
    expect(sunBeamRamp(t1, 0)).toBe(0);
    expect(sunBeamRamp(t1, 1)).toBeCloseTo(0.8, 9);
    expect(sunBeamRamp(t1, 2.5)).toBe(2);
    expect(sunBeamRamp(t1, 60)).toBe(2);
    expect(sunBeamFullHeatSec(t1)).toBe(2.5);
    expect(sunBeamRamp(TOWER_DEFS.ballista.tiers[0], 10)).toBe(0);
    expect(sunBeamFullHeatSec(TOWER_DEFS.ballista.tiers[0])).toBe(Infinity);
  });

  it('has the Prism Split and Solar Flare branches', () => {
    const [prism, flare] = specializationsFor('sunlens');
    expect(prism.id).toBe('prism');
    expect(prism.changes.beamTargets).toBe(3);
    expect(prism.changes.beamRampMax).toBeLessThan(TOWER_DEFS.sunlens.tiers[2].beamRampMax!);
    expect(flare.id).toBe('flare');
    expect(flare.changes.flareDamage).toBeGreaterThan(0);
  });
});

describe('sun lens unlock', () => {
  it('opens on i46 and every island after it, never before', () => {
    expect(TOWER_UNLOCK_ISLAND.sunlens).toBe('i46');
    // The shipping order: everything through the chapter-five finale stays locked.
    const ch5End = CAMPAIGN_ORDER.indexOf('i45');
    CAMPAIGN_ORDER.forEach((id, i) => {
      if (i <= ch5End) expect(towerUnlockedOn('sunlens', id), id).toBe(false);
    });
    // With chapter six in the order, i46 on opens.
    const withCh6 = [...CAMPAIGN_ORDER.filter((id) => !/^i(4[6-9]|5\d)$/.test(id)), 'i46', 'i47', 'i48', 'i49', 'i50', 'i51', 'i52', 'i53', 'i54'];
    withCh6.forEach((id, i) => expect(towerUnlockedOn('sunlens', id, withCh6), id).toBe(i >= withCh6.indexOf('i46')));
    // Chapter-six slots that are not registered yet compare by number.
    expect(towerUnlockedOn('sunlens', 'i46', [])).toBe(true);
    expect(towerUnlockedOn('sunlens', 'i54', [])).toBe(true);
    expect(towerUnlockedOn('sunlens', 'i45', [])).toBe(false);
    expect(towerUnlockedOn('archer', 'l1c')).toBe(true);
    // Debug and test levels outside the campaign allow every tower.
    expect(towerUnlockedOn('sunlens', 'lensroad')).toBe(true);
    expect(towerIntroducedOn('sunlens', 'i46')).toBe(true);
    expect(towerIntroducedOn('sunlens', 'i47')).toBe(false);
    // The codex note: chapter six (its entry may not be registered yet), nothing for starting towers.
    expect(towerUnlockChapter('sunlens')).toBe(6);
    expect(towerUnlockChapter('ballista')).toBeNull();
  });

  it('the world refuses a Sun Lens on an earlier island', () => {
    const world = new SimWorld(roadLevel('i45'), new EventBus());
    world.gold = 5000;
    expect(world.isTowerLocked('sunlens')).toBe(true);
    expect(world.placeTowerOnPlot(0, 'sunlens')).toBeNull();
    expect(world.placeTowerOnPlot(0, 'archer')).not.toBeNull();
    world.dispose();
    const later = new SimWorld(roadLevel('i46'), new EventBus());
    later.gold = 5000;
    expect(later.isTowerLocked('sunlens')).toBe(false);
    expect(later.placeTowerOnPlot(0, 'sunlens')).not.toBeNull();
    later.dispose();
  });
});

describe('sun lens beam', () => {
  it('heats up while it holds one foe: later pulses deal more than early ones', () => {
    const { world } = setup();
    const t = lens(world);
    const foe = parkAt(world, 'grunt', 0);
    tick(world, 0.5);
    const early = t.totalDamageDealt;
    expect(early).toBeGreaterThan(0);
    tick(world, 4);
    const before = t.totalDamageDealt;
    tick(world, 2.4);
    // Full heat: 14 × 3 = 42 per pulse, 6 pulses in 144 ticks (2.5 a second; grunt armor 0).
    expect(t.totalDamageDealt - before).toBe(252);
    expect(t.beam!.uids[0]).toBe(foe.uid);
    expect(t.beam!.times[0]).toBeGreaterThan(5);
    world.dispose();
  });

  it('pulses on the whole-tick reload clock (effectiveFireRate), Beacon haste included', () => {
    for (const haste of [false, true]) {
      const { world } = setup();
      const t = lens(world, 2);
      if (haste) {
        // Plot 2 is 4 units off: a tier-III beacon (aura 4.6) covers the lens.
        const b = world.placeTowerOnPlot(2, 'beacon')!;
        expect(world.upgradeTower(b.id) && world.upgradeTower(b.id)).toBe(true);
      }
      parkAt(world, 'grunt', 0);
      const at: number[] = [];
      let last = t.shotCount;
      for (let i = 0; i < 600; i++) {
        world.fixedTick(DT);
        if (t.shotCount !== last) at.push(i);
        last = t.shotCount;
      }
      const gaps = at.slice(2).map((v, i) => v - at[i + 1]);
      const rate = TOWER_DEFS.sunlens.tiers[1].fireRate;
      const want = effectiveFireRate(rate, 1 + (haste ? t.auraRate : 0));
      if (haste) expect(t.auraRate).toBeGreaterThan(0);
      for (const g of gaps) expect(1 / (g * DT)).toBeCloseTo(want, 9);
      world.dispose();
    }
  });

  it('keeps its foe even when a closer one comes in, and resets the heat when the foe is lost', () => {
    const { world, log } = setup();
    const t = lens(world);
    t.targetingMode = 'closest';
    const far = parkAt(world, 'grunt', 3.5, 160);
    tick(world, 1);
    expect(t.beam!.uids[0]).toBe(far.uid);
    const near = parkAt(world, 'grunt', 0);
    tick(world, 0.5);
    expect(t.beam!.uids[0]).toBe(far.uid);
    // The far grunt (160 HP) dies; the beam moves to the near one and starts cold.
    let n = 0;
    while (far.active && far.hp > 0 && n++ < 600) world.fixedTick(DT);
    expect(far.active && far.hp > 0).toBe(false);
    world.fixedTick(DT);
    expect(t.beam!.uids[0]).toBe(near.uid);
    expect(t.beam!.times[0]).toBeLessThan(0.05);
    expect((log.towerFired ?? []).filter((e) => e.towerId === t.id).length).toBe(2);
    world.dispose();
  });

  it('a new targeting order or a stun drops the beam', () => {
    const { world } = setup();
    const t = lens(world);
    parkAt(world, 'grunt', 0);
    tick(world, 2);
    expect(t.beam!.times[0]).toBeGreaterThan(1.5);
    expect(world.setTowerTargeting(t.id, 'first')).toBe(true);
    expect(t.beam!.times[0]).toBe(0);
    tick(world, 2);
    t.stunTimer = 1;
    tick(world, 0.5);
    expect(t.beam!.uids[0]).toBe(0);
    expect(t.beam!.times[0]).toBe(0);
    tick(world, 1);
    expect(t.beam!.uids[0]).not.toBe(0);
    expect(t.beam!.times[0]).toBeLessThan(1);
    world.dispose();
  });

  it('hits flyers, skips burrowed foes and loses a foe that leaves its (veiled) reach', () => {
    const { world } = setup();
    const t = lens(world);
    const kite = parkAt(world, 'flyer', 0);
    tick(world, 0.5);
    expect(t.beam!.uids[0]).toBe(kite.uid);
    kite.active = false;
    const mole = parkAt(world, 'burrower', 1);
    mole.burrowed = true;
    tick(world, 0.5);
    expect(t.beam!.uids[0]).toBe(0);
    mole.burrowed = false;
    tick(world, 0.5);
    expect(t.beam!.uids[0]).toBe(mole.uid);
    // A range cut that leaves the foe outside reach breaks the beam.
    mole.active = false;
    const edge = parkAt(world, 'grunt', 4.4);
    tick(world, 0.5);
    expect(t.beam!.uids[0]).toBe(edge.uid);
    t.veilTimer = 5;
    tick(world, 0.2);
    expect(t.beam!.uids[0]).toBe(0);
    world.dispose();
  });

  it('chips armor with its pierce, and the T3 beam ignores all armor at full heat', () => {
    const { world } = setup();
    const t = lens(world, 3);
    const golem = parkAt(world, 'golem', 0);
    const armor = golem.armor;
    expect(armor).toBeGreaterThan(8);
    tick(world, 0.25);
    const cold = t.totalDamageDealt;
    // A cold pulse: 22 + pierce 8 against the armor.
    expect(cold).toBeGreaterThanOrEqual(1);
    tick(world, 5);
    const before = t.totalDamageDealt;
    tick(world, 2.4);
    // Full heat 22 × 3.8 = 83.6 → 84 per pulse, armor ignored: 6 pulses.
    expect(t.totalDamageDealt - before).toBe(504);
    world.dispose();
  });

  it('beats a ballista on a parked boss-sized foe and loses to a tesla on a swarm', () => {
    const dmg = (type: 'sunlens' | 'ballista' | 'tesla', swarm: boolean): number => {
      const { world } = setup();
      const t = world.placeTowerOnPlot(0, type)!;
      world.upgradeTower(t.id);
      world.upgradeTower(t.id);
      if (swarm) {
        for (let i = 0; i < 12; i++) parkAt(world, 'grunt', -3 + i * 0.5, 150);
      } else {
        parkAt(world, 'golem', 0);
      }
      tick(world, swarm ? 5 : 12);
      const out = t.totalDamageDealt;
      world.dispose();
      return out;
    };
    expect(dmg('sunlens', false)).toBeGreaterThan(dmg('ballista', false) * 1.2);
    expect(dmg('sunlens', true)).toBeLessThan(dmg('tesla', true));
  });
});

describe('sun lens tier IV', () => {
  function specialized(id: 'prism' | 'flare') {
    const s = setup(true);
    const t = lens(s.world, 3);
    expect(s.world.specializeTower(t.id, id)).toBe(true);
    return { ...s, t };
  }

  it('Prism Split holds three foes, nearest to the first', () => {
    const { world, t } = specialized('prism');
    const a = parkAt(world, 'grunt', 0);
    const b = parkAt(world, 'grunt', 1);
    const c = parkAt(world, 'grunt', -1);
    parkAt(world, 'grunt', 4);
    t.targetingMode = 'closest';
    tick(world, 1);
    const held = new Set(t.beam!.uids);
    expect(held).toEqual(new Set([a.uid, b.uid, c.uid]));
    tick(world, 5);
    // Each beam caps at ×2.6: 22 × 2.6 = 57.2 → 57 per pulse, three beams, 6 pulses.
    const before = t.totalDamageDealt;
    tick(world, 2.4);
    expect(t.totalDamageDealt - before).toBe(1026);
    world.dispose();
  });

  it('Solar Flare bursts around its target at full heat, on a cooldown', () => {
    const { world, log, t } = specialized('flare');
    parkAt(world, 'golem', 0);
    const side = parkAt(world, 'grunt', 1, 5000);
    parkAt(world, 'grunt', 3.9, 5000);
    t.targetingMode = 'strongest';
    tick(world, 2.5);
    expect(log.sunFlare ?? []).toHaveLength(0);
    tick(world, 7.5);
    const flares = log.sunFlare ?? [];
    // Full heat after 3.6 / 1.2 = 3 s, then one flare every 2 s.
    expect(flares.length).toBeGreaterThanOrEqual(3);
    expect(flares.length).toBeLessThanOrEqual(4);
    expect(flares[0].hits).toBe(1);
    expect(side.hp).toBeLessThan(5000);
    world.dispose();
  });

  it('replays to the same hash with beams, prisms and flares', () => {
    for (const id of ['prism', 'flare'] as const) {
      const { world, level, t } = specialized(id);
      for (const a of specializationsFor('sunlens').find((b) => b.id === id)!.abilities) {
        expect(world.buyTowerAbility(t.id, a.id)).toBe(true);
      }
      expect(towerStats(t).tier).toBe(4);
      world.startNextWave();
      tick(world, 20);
      const log = parseSimReplay(serializeSimReplay(world.exportReplay()))!;
      const player = new SimReplayPlayer(level, log);
      expect(player.runToEnd()).toMatchObject({ matchesHash: true, matchesOutcome: true });
      expect(player.world.getTowerById(t.id)?.beam).toBeDefined();
      player.dispose();
      world.dispose();
    }
  });

  it('is built aiming at the strongest foe; other modes are recorded and replay exactly', () => {
    expect(defaultTargetingFor('sunlens')).toBe('strongest');
    for (const type of ALL_TOWER_TYPES) if (type !== 'sunlens') expect(defaultTargetingFor(type)).toBe('first');
    const { world, level } = setup(true);
    const a = world.placeTowerOnPlot(0, 'sunlens')!;
    const b = world.placeTowerOnPlot(1, 'sunlens', 'first')!;
    const c = world.placeTowerOnPlot(2, 'ballista')!;
    expect([a.targetingMode, b.targetingMode, c.targetingMode]).toEqual(['strongest', 'first', 'first']);
    // Only a mode that differs from the tower's default is written down (older logs stay byte-equal).
    const cmds = world.exportReplay().commands.map((r) => r.command);
    expect(cmds.filter((k) => k.kind === 'placeTowerOnPlot').map((k) => ('targetingMode' in k ? k.targetingMode : undefined)))
      .toEqual([undefined, 'first', undefined]);
    world.startNextWave();
    tick(world, 8);
    const log = parseSimReplay(serializeSimReplay(world.exportReplay()))!;
    const player = new SimReplayPlayer(level, log);
    expect(player.runToEnd()).toMatchObject({ matchesHash: true, matchesOutcome: true });
    expect(player.world.getTowerById(b.id)?.targetingMode).toBe('first');
    expect(player.world.getTowerById(a.id)?.targetingMode).toBe('strongest');
    player.dispose();
    world.dispose();

    // A foe in front with little HP and a big one behind: the default lens burns the big one.
    const two = setup();
    const lensA = two.world.placeTowerOnPlot(0, 'sunlens')!;
    const lensB = two.world.placeTowerOnPlot(1, 'sunlens', 'first')!;
    const small = parkAt(two.world, 'grunt', 1, 300);
    const big = parkAt(two.world, 'grunt', -1, 5000);
    tick(two.world, 0.5);
    expect(lensA.beam!.uids[0]).toBe(big.uid);
    expect(lensB.beam!.uids[0]).toBe(small.uid);
    two.world.dispose();
  });

  it('a world without a Sun Lens never grows beam state (older hashes unchanged)', () => {
    const { world } = setup();
    const t = world.placeTowerOnPlot(0, 'ballista')!;
    parkAt(world, 'grunt', 0);
    tick(world, 2);
    expect(t.beam).toBeUndefined();
    expect(typeof computeSimStateHash(world)).toBe('string');
    world.dispose();
  });
});
