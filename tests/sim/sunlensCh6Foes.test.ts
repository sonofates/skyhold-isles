/**
 * The Sun Lens against the chapter-six foes (sky6-foes branch): Glasswing, Mirage Dancer and the Dune
 * Wyrm. Those foes live on another branch; until it is merged this file skips itself, after the merge
 * it checks the two features together.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import type { EnemyType } from '../../src/core/types.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import type { LevelDef } from '../../src/data/levels/types.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { parseLevel2D, type Level2DJson } from '../../src/data/levels2d/loader.ts';
import { sunBeamFullHeatSec, towerStats } from '../../src/data/towers.ts';
import type { EnemyEntity, TowerEntity } from '../../src/sim/entities.ts';
import { SimWorld } from '../../src/sim/world.ts';

const DT = BALANCE.fixedDt;
const HAS_CH6_FOES = ['mirage', 'mirage_double', 'glasswing', 'dune_wyrm', 'wyrm_coil'].every((k) => k in ENEMY_DEFS);
const foe = (k: string): EnemyType => k as EnemyType;

/** One straight road (world x -8 → 8 at z 0); plot 0 below it at x = 0, plot 1 at x = 3.2. */
const ROAD_JSON: Level2DJson = {
  id: 'lensdunes',
  image: 'lensdunes',
  imageSize: [1000, 500],
  safeArea: [0, 0, 1000, 500],
  entrances: [{ id: 'A', x: 100, y: 250 }],
  goal: [900, 250],
  paths: [[[100, 250], [900, 250]]],
  plots: [
    [500, 330],
    [700, 330],
  ],
  flightPath: [[100, 250], [900, 250]],
};

function setup(): { world: SimWorld; events: EventBus } {
  const level: LevelDef = {
    ...LEVEL_L1C,
    id: 'lensdunes',
    startingGold: 50_000,
    layout2d: parseLevel2D(ROAD_JSON),
    waves: [{ clearBonus: 0, groups: [{ enemyType: 'grunt', count: 1, spawnInterval: 1, startDelay: 0 }] }],
  };
  const events = new EventBus();
  return { world: new SimWorld(level, events), events };
}

/** Spawns `type` and parks it at world x (`dist = x + 8`), optionally with padded HP. */
function park(world: SimWorld, type: EnemyType, x: number, hp?: number): EnemyEntity {
  const e = world.enemySystem.spawnEnemy(type, 1, false, 0)!;
  if (hp !== undefined) e.hp = e.maxHp = hp;
  e.speed = 0;
  const v = { x: 0, y: 0, z: 0 };
  e.dist = x + 8;
  world.enemySystem.getPath(e.flying, 0).sample(e.dist, v);
  e.x = e.prevX = v.x;
  e.y = e.prevY = v.y;
  e.z = e.prevZ = v.z;
  return e;
}

function lens(world: SimWorld, plot: number, tier: 1 | 2 | 3, mode?: 'first'): TowerEntity {
  const t = world.placeTowerOnPlot(plot, 'sunlens', mode)!;
  expect(t).not.toBeNull();
  for (let k = 1; k < tier; k++) expect(world.upgradeTower(t.id)).toBe(true);
  return t;
}

function tick(world: SimWorld, seconds: number): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) world.fixedTick(DT);
}

function activeOf(world: SimWorld, type: EnemyType): EnemyEntity[] {
  const out: EnemyEntity[] = [];
  const pool = world.enemyPool;
  for (let i = 0; i < pool.getActiveCount(); i++) {
    const e = pool.items[pool.getActiveIndex(i)];
    if (e.active && e.hp > 0 && e.type === type) out.push(e);
  }
  return out;
}

describe.skipIf(!HAS_CH6_FOES)('sun lens vs chapter-six foes', () => {
  it('a Glasswing caps every pulse, so even a full-heat beam needs many pulses (and still kills it)', () => {
    const { world, events } = setup();
    let glances = 0;
    events.on(foe('glassGlance') as never, () => glances++);
    const t = lens(world, 0, 3);
    const g = park(world, foe('glasswing'), 0);
    const start = t.shotCount;
    let n = 0;
    while (g.active && g.hp > 0 && n++ < Math.round(20 / DT)) world.fixedTick(DT);
    expect(g.active && g.hp > 0).toBe(false);
    expect(t.kills).toBe(1);
    expect(t.shotCount - start).toBeGreaterThanOrEqual(10);
    expect(glances).toBeGreaterThan(0);
    world.dispose();
  });

  it('a Mirage steals a fresh beam on First, never on Strongest (the default); a held beam keeps its foe', () => {
    const { world } = setup();
    const dancer = park(world, foe('mirage'), 0, 100_000);
    // Let the dancer cast before any lens stands.
    tick(world, 2.7);
    const [mirage] = activeOf(world, foe('mirage_double'));
    expect(mirage).toBeDefined();
    const strong = lens(world, 0, 3);
    const first = lens(world, 1, 3, 'first');
    expect(strong.targetingMode).toBe('strongest');
    tick(world, 0.5);
    expect(strong.beam!.uids[0]).toBe(dancer.uid);
    expect(first.beam!.uids[0]).toBe(mirage.uid);
    // The mirage fades: the First beam starts cold on the dancer, the Strongest one kept heating.
    let n = 0;
    while (mirage.active && mirage.uid === first.beam!.uids[0] && n++ < Math.round(8 / DT)) world.fixedTick(DT);
    world.fixedTick(DT);
    expect(first.beam!.uids[0]).toBe(dancer.uid);
    expect(first.beam!.times[0]).toBeLessThan(0.1);
    expect(strong.beam!.uids[0]).toBe(dancer.uid);
    expect(strong.beam!.times[0]).toBeGreaterThan(sunBeamFullHeatSec(towerStats(strong)));
    // Later casts never pull a held beam away.
    tick(world, 8);
    expect(strong.beam!.uids[0]).toBe(dancer.uid);
    expect(first.beam!.uids[0]).toBe(dancer.uid);
    world.dispose();
  });

  it('holds the Dune Wyrm head through its coils and molt', () => {
    const { world } = setup();
    const t = lens(world, 0, 3);
    const head = park(world, foe('dune_wyrm'), 0);
    tick(world, 6);
    expect(t.beam!.uids[0]).toBe(head.uid);
    expect(t.beam!.times[0]).toBeGreaterThan(5.5);
    expect(head.hp).toBeLessThan(head.maxHp);
    // Push it past half health: it molts and summons dancers; the beam stays on the head.
    head.hp = Math.floor(head.maxHp * 0.5) - 1;
    tick(world, 1);
    expect(t.beam!.uids[0]).toBe(head.uid);
    expect(activeOf(world, foe('mirage')).length).toBeGreaterThan(0);
    // When the head falls, its coils crumble and the beam moves on (or idles) without errors.
    head.hp = 1;
    tick(world, 1);
    expect(head.active && head.hp > 0).toBe(false);
    tick(world, 0.5);
    expect(activeOf(world, foe('wyrm_coil'))).toHaveLength(0);
    expect(t.beam!.uids[0]).not.toBe(head.uid);
    world.dispose();
  });
});
