/**
 * The sim reloads in whole 60 Hz ticks (docs/audit-logic.md #4, kept on purpose: the balance is tuned on
 * it). `effectiveFireRate` is what the UI shows, so it must give exactly the interval the sim fires at —
 * for every attack tower tier and branch, plain and under Overcharge.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import type { TowerType } from '../../src/core/types.ts';
import { ABILITY_DEFS } from '../../src/data/abilities.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import {
  ALL_TOWER_TYPES,
  effectiveFireRate,
  effectiveRateGainRange,
  getTowerTierStats,
  TOWER_DEFS,
} from '../../src/data/towers.ts';
import { SimWorld } from '../../src/sim/world.ts';

const DT = BALANCE.fixedDt;

/** Ticks between consecutive shots of a parked tower at a tier (optionally overcharged from the start). */
function shotIntervals(type: TowerType, tier: 1 | 2 | 3, overcharge: boolean): number[] {
  const events = new EventBus();
  const world = new SimWorld(LEVELS[0], events);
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
  if (overcharge) world.abilitySystem.castOvercharge(world.towers);
  const at: number[] = [];
  let tick = 0;
  events.on('towerFired', () => at.push(tick));
  const seconds = overcharge ? ABILITY_DEFS.overcharge.durationSec - 0.5 : 12;
  for (tick = 0; tick < seconds * 60; tick++) world.fixedTick(DT);
  return at.slice(1).map((t, i) => t - at[i]);
}

// Beam towers (Sun Lens) pulse without a towerFired per shot: tests/sim/sunlens.test.ts checks their timing.
const ATTACK = ALL_TOWER_TYPES.filter(type => TOWER_DEFS[type].role === 'attack' && !TOWER_DEFS[type].tiers[0].beamRampRate);

describe('effectiveFireRate matches the sim', () => {
  for (const type of ATTACK) {
    for (const tier of [1, 2, 3] as const) {
      it(`${type} tier ${tier}`, () => {
        const rate = getTowerTierStats(type, tier).fireRate;
        const plain = shotIntervals(type, tier, false);
        expect(plain.length).toBeGreaterThanOrEqual(2);
        for (const n of plain) expect(1 / (n * DT)).toBeCloseTo(effectiveFireRate(rate), 9);
        const boosted = shotIntervals(type, tier, true);
        expect(boosted.length).toBeGreaterThanOrEqual(2);
        const mul = ABILITY_DEFS.overcharge.fireRateMultiplier;
        for (const n of boosted) expect(1 / (n * DT)).toBeCloseTo(effectiveFireRate(rate, mul), 9);
        expect(effectiveFireRate(rate)).toBeLessThanOrEqual(rate + 1e-9);
      });
    }
  }

  it('reports the real Overcharge gain range', () => {
    const [lo, hi] = effectiveRateGainRange(ABILITY_DEFS.overcharge.fireRateMultiplier);
    expect(lo).toBeGreaterThan(0.3);
    expect(lo).toBeLessThanOrEqual(hi);
    expect(hi).toBeLessThan(0.75);
    // The 3D ability text is static: keep it on the real range.
    expect(ABILITY_DEFS.overcharge.shortDesc).toContain(`${Math.round(lo * 100)}–${Math.round(hi * 100)}%`);
  });
});
