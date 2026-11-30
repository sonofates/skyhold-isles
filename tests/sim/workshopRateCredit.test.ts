/**
 * U15 (docs/audit-logic.md): the Workshop fire-rate ranks (Fletcher's Kit, Powder Works, Storm Lore,
 * ×1.01 / ×1.02) give their stated gain. Towers still reload on whole 60 Hz ticks (#4); the Workshop share
 * is a per-tower tick credit that makes every 1 / (mul − 1)-th reload tick count twice.
 *
 * - Without Workshop ranks the timing is bit-identical to the quantized reload (shot table below).
 * - With a rank, the average shots per second rise by the rank's percentage (and match effectiveFireRate).
 * - The credit is deterministic: two runs give the same shots and the same state hash.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import type { TowerType } from '../../src/core/types.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import { NEUTRAL_RUN_MODIFIERS, type RunModifiers } from '../../src/data/runModifiers.ts';
import { ALL_TOWER_TYPES, effectiveFireRate, getTowerTierStats, TOWER_DEFS } from '../../src/data/towers.ts';
import { workshopModifiers } from '../../src/data/workshop.ts';
import { computeSimStateHash } from '../../src/sim/replay.ts';
import { SimWorld } from '../../src/sim/world.ts';

const DT = BALANCE.fixedDt;
const ATTACK = ALL_TOWER_TYPES.filter((type) => TOWER_DEFS[type].role === 'attack');
const FAMILY: Partial<Record<TowerType, string>> = {
  archer: 'fletcher', ballista: 'fletcher', cannon: 'powder', mortar: 'powder', frost: 'storm', tesla: 'storm',
};

/** A parked tower firing at an unkillable dummy for `seconds`: the tick of every shot. */
function shots(type: TowerType, tier: 1 | 2 | 3, mods: RunModifiers, seconds: number): { at: number[]; world: SimWorld } {
  const events = new EventBus();
  const world = new SimWorld(LEVELS[0], events, mods);
  world.gold = 10_000;
  const tower = world.placeTower(4, 3, type)!;
  while (tower.tier < tier) world.upgradeTower(tower.id);
  const dummy = world.enemySystem.spawnEnemy('grunt')!;
  dummy.speed = 0;
  dummy.maxHp = dummy.hp = 1e12;
  world.fixedTick(DT);
  const st = getTowerTierStats(type, tier);
  tower.x = dummy.x + (st.minRange + st.range) / 2;
  tower.z = dummy.z;
  const at: number[] = [];
  let tick = 0;
  events.on('towerFired', () => at.push(tick));
  for (tick = 0; tick < seconds * 60; tick++) world.fixedTick(DT);
  return { at, world };
}

/** [shots, sum of shot ticks] over 30 s with no Workshop, recorded on the quantized reload before U15. */
const NO_WORKSHOP: Record<string, readonly [number, number]> = {
  archer1: [49, 43904], archer2: [58, 51707], archer3: [69, 61548],
  cannon1: [22, 19580], cannon2: [25, 22400], cannon3: [28, 24416],
  frost1: [33, 29304], frost2: [37, 32930], frost3: [43, 38270],
  tesla1: [28, 24416], tesla2: [32, 28528], tesla3: [36, 32418],
  mortar1: [12, 10524], mortar2: [13, 11024], mortar3: [15, 12825],
  ballista1: [16, 14048], ballista2: [17, 14824], ballista3: [19, 16739],
};

describe('Workshop fire-rate credit (U15)', () => {
  it('leaves the no-Workshop timing unchanged for every attack tier', () => {
    for (const type of ATTACK) {
      for (const tier of [1, 2, 3] as const) {
        const { at } = shots(type, tier, NEUTRAL_RUN_MODIFIERS, 30);
        const sum = at.reduce((a, b) => a + b, 0);
        expect([at.length, sum], `${type}${tier}`).toEqual(NO_WORKSHOP[`${type}${tier}`]);
      }
    }
  });

  for (const rank of [1, 2] as const) {
    it(`rank ${rank} raises the average shots per second by ${rank}%`, () => {
      const mul = 1 + rank / 100;
      for (const type of ATTACK) {
        const mods = workshopModifiers({ [FAMILY[type]!]: rank });
        expect(mods.towerFireRateMul[type]).toBeCloseTo(mul, 12);
        for (const tier of [1, 2, 3] as const) {
          const base = shots(type, tier, NEUTRAL_RUN_MODIFIERS, 120).at;
          const boosted = shots(type, tier, mods, 120).at;
          const span = (a: number[]) => (a[a.length - 1] - a[0]) / (a.length - 1);
          const gain = span(base) / span(boosted) - 1;
          // Within 0.25 percentage points over two minutes (whole ticks make it step around the mean).
          expect(Math.abs(gain - rank / 100), `${type}${tier} gain ${gain}`).toBeLessThan(0.0025);
          // The shown rate is the same average.
          const shown = effectiveFireRate(getTowerTierStats(type, tier).fireRate, 1, mul);
          expect(Math.abs(1 / (span(boosted) * DT) / shown - 1), `${type}${tier} shown`).toBeLessThan(0.003);
        }
      }
    });
  }

  it('is deterministic (same shots, same state hash)', () => {
    const mods = workshopModifiers({ fletcher: 2, powder: 1, storm: 2 });
    for (const type of ['archer', 'mortar', 'tesla'] as const) {
      const a = shots(type, 2, mods, 20);
      const b = shots(type, 2, mods, 20);
      expect(a.at).toEqual(b.at);
      expect(computeSimStateHash(a.world)).toBe(computeSimStateHash(b.world));
      expect(a.world.towers[0].rateCredit ?? 0).toBeGreaterThan(0);
    }
  });
});
