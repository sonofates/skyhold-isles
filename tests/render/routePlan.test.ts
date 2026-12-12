import { describe, expect, it } from 'vitest';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import type { WaveGroupDef } from '../../src/data/levels/types.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { getTowerTierStats } from '../../src/data/towers.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { CompiledPath } from '../../src/sim/path.ts';
import { attackReach } from '../../src/sim/targeting.ts';
import { airPlan, airSpans, buildReach, coversRoute, fillAirGaps, openingPlot, waveRoutes, type RouteMark, type Routes } from '../../src/render2d/routePlan.ts';

const walker: WaveGroupDef = { enemyType: 'grunt', count: 5, spawnInterval: 1, startDelay: 0 };
const second = { ...walker, lane: 1 };
const flyer: WaveGroupDef = { ...second, enemyType: 'flyer' };

// Both roads converge at x=10. The flight path overlaps their shared tail.
const road = (z: number) => CompiledPath.fromWorld([{ x: 0, z }, { x: 10, z: 0 }, { x: 20, z: 0 }], 0, false);
const routes: Routes = { groundPath: road(-6), extraGroundPaths: [road(6)], flightPath: road(0) };

describe('route preview', () => {
  it('uses the actual ground lane and sends flyers to the air route even with a lane hint', () => {
    const marks = waveRoutes([second, flyer], routes);
    const air = marks.filter(m => m.air);
    const ground = marks.filter(m => !m.air);
    expect(air.length).toBeGreaterThan(0);
    expect(air.every(m => m.z === 0)).toBe(true);
    expect(ground.some(m => m.z > 2)).toBe(true);
    expect(ground.every(m => m.z >= 0)).toBe(true);
    // Identical coordinates near the keep must not erase the airborne threat.
    expect(air[0].x).toBeCloseTo(ground[0].x);
  });

  it('draws each active lane once, then shares the marks after the merge', () => {
    const single = waveRoutes([walker], routes);
    expect(waveRoutes([walker, walker, { ...flyer, count: 0 }], routes)).toEqual(single);
    expect(waveRoutes([{ ...walker, count: 0 }], routes)).toEqual([]);
    const both = waveRoutes([walker, second], routes);
    expect(both.some(m => m.z < -2)).toBe(true);
    expect(both.some(m => m.z > 2)).toBe(true);
    const tail = single.filter(m => m.x > 10);
    expect(tail.length).toBeGreaterThan(1);
    expect(both.filter(m => m.x > 10)).toEqual(tail);
  });

  it('marks only the attack annulus including both boundaries', () => {
    const mark: RouteMark = { x: 0, z: 0, angle: 0, remaining: 4, air: false };
    const { range, minRange } = getTowerTierStats('mortar', 1);
    const mortar = (z: number) => coversRoute(mark, { x: 0, z }, 'mortar');
    expect(mortar(minRange - 0.01)).toBe(false);
    expect(mortar(minRange)).toBe(true);
    expect(mortar(range)).toBe(true);
    expect(mortar(range + 0.01)).toBe(false);
    const plot = { x: 2, z: 1 };
    expect(coversRoute(mark, plot, 'barracks')).toBe(false);
    expect(coversRoute(mark, plot, 'beacon')).toBe(false);
    expect(coversRoute(mark, plot, 'cannon')).toBe(true);
    expect(coversRoute({ ...mark, air: true }, plot, 'cannon')).toBe(false);
    expect(coversRoute({ ...mark, air: true }, plot, 'archer')).toBe(true);
  });

  it.each([
    ['i08', 12, 20, 'archer'], ['i08', 12, 23, 'tesla'], ['i09', 11, 15, 'ballista'],
  ] as const)('marks the short flight intersection on %s wave %i plot %i (%s)', (id, wave, plot, type) => {
    const level = LEVELS_2D.find(l => l.id === id)!;
    const world = new SimWorld(level, new EventBus());
    const p = level.layout2d!.plots[plot];
    const marks = waveRoutes(level.waves[wave - 1].groups, world);
    expect(marks.some(m => m.air && coversRoute(m, p, type))).toBe(false);
    const path = world.flightPath;
    const filled = fillAirGaps(marks, path, airSpans(path, p, type));
    expect(filled.some(m => m.air && coversRoute(m, p, type))).toBe(true);
    for (const ground of ['cannon', 'mortar', 'beacon', 'barracks'] as const) {
      expect(airSpans(path, p, ground, 100)).toEqual([]);
    }
  });

  it('clips a blind spot out of both halves of a segment', () => {
    expect(airSpans(road(0), { x: 10, z: 0 }, 'archer', 4, 1)).toEqual([
      { start: 6, end: 9 }, { start: 11, end: 14 },
    ]);
  });

  it('distinguishes existing and additional reach on the first flight wave, including a narrow extension', () => {
    const level = LEVELS_2D.find(l => l.id === 'l1c')!;
    const world = new SimWorld(level, new EventBus());
    const path = world.flightPath;
    const base = waveRoutes(level.waves[4].groups, world);
    const plots = level.layout2d!.plots;
    const spans = plots.map(p => airSpans(path, p, 'archer'));
    const held = spans.find(s => s.length)!;
    const future = spans.find(s => s.some(a => a.start > held[0].end || a.end < held[0].start))!;
    expect(future).toBeDefined();
    const plan = airPlan(base, path, held, future);
    expect(new Set(plan.filter(m => m.air).map(m => m.coverage))).toEqual(new Set(['gap', 'held', 'added']));
    expect(airPlan(base, path, held, held).some(m => m.coverage === 'added')).toBe(false);
    const tiny = airPlan(base, path, [{ start: 1, end: 4 }], [{ start: 3, end: 4.01 }]);
    expect(tiny.some(m => m.coverage === 'added')).toBe(true);
    expect(airPlan(base, path, [], []).filter(m => m.air).every(m => m.coverage === 'gap')).toBe(true);
  });

  it('recommends a real Meadow Crossing plot with Archer coverage on both roads', () => {
    const level = LEVELS_2D.find(l => l.id === 'l1c')!;
    const world = new SimWorld(level, new EventBus());
    const plots = level.layout2d!.plots;
    const site = plots[openingPlot(plots, world)];
    expect(site).toBeDefined();
    expect(world.extraGroundPaths).toHaveLength(1);
    for (const lane of [walker, second]) {
      const marks = waveRoutes([lane], world);
      expect(marks.some(m => coversRoute(m, site, 'archer')), String(lane.lane ?? 0)).toBe(true);
    }
  });

  it.each(['l1c', 'i01', 'i02', 'i03', 'i04', 'i05', 'i06', 'i07', 'i08', 'i09'])(
    'matches every assembled wave on %s, including mixed air and ground formations',
    id => {
      const level = LEVELS_2D.find(l => l.id === id)!;
      const world = new SimWorld(level, new EventBus());
      expect(level.waves.length).toBeGreaterThan(0);
      for (const [i, wave] of level.waves.entries()) {
        const label = `${id} wave ${i + 1}`;
        const marks = waveRoutes(wave.groups, world);
        const active = wave.groups.filter(g => g.count > 0);
        expect(marks.length, label).toBeGreaterThan(0);
        expect(marks.some(m => m.air), label).toBe(active.some(g => ENEMY_DEFS[g.enemyType].flying));
        expect(marks.some(m => !m.air), label).toBe(active.some(g => !ENEMY_DEFS[g.enemyType].flying));
        expect(marks.every(m => m.remaining > 0 && [m.x, m.z, m.angle, m.remaining].every(Number.isFinite)), label).toBe(true);
      }
    },
  );
});

it('matches i02 Tesla flight coverage with a live beacon, including stun and sale', () => {
  const level = LEVELS_2D.find(l => l.id === 'i02')!;
  const world = new SimWorld(level, new EventBus());
  world.gold = 5000;
  const p = level.layout2d!.plots[5];
  const base = getTowerTierStats('tesla', 1).range;
  const preview = () => buildReach(world.towers, p, 'tesla', base);
  expect(preview()).toBe(base);
  expect(airSpans(world.flightPath, p, 'tesla')).toEqual([]);
  const beacon = world.placeTowerOnPlot(6, 'beacon')!;
  world.upgradeTower(beacon.id);
  world.upgradeTower(beacon.id);
  const boosted = preview();
  expect(boosted).toBeCloseTo(5.17);
  beacon.stunTimer = 1;
  expect(preview()).toBe(base);
  beacon.stunTimer = 0;
  const tesla = world.placeTowerOnPlot(5, 'tesla')!;
  world.startNextWave();
  world.fixedTick(1 / 60);
  const actual = attackReach(tesla, base);
  expect(airSpans(world.flightPath, p, 'tesla', actual).length).toBeGreaterThan(0);
  expect(boosted).toBe(actual);
  world.sellTower(beacon.id);
  expect(preview()).toBe(base);
});
