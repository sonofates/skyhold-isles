/**
 * U15 (docs/audit-logic.md): towers reload on whole 60 Hz ticks (#4, kept: the campaign is tuned on it),
 * so a Workshop fire-rate rank (×1.01 / ×1.02) gives each tower tier between 0 % and ~3 % more shots.
 * Giving the full percentage instead (a tick credit, 3f8c7e57) moved 35 Normal islands, so the rank
 * text states each family's real range. The text is static (EN workshop.ts, TR dataTr.ts): this keeps it
 * on the sim timing, and keeps `effectiveFireRate(rate, 1, workshopMul)` (shown rates) on the sim.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import type { TowerType } from '../../src/core/types.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import { effectiveFireRate, effectiveRateGainRange, getTowerTierStats } from '../../src/data/towers.ts';
import { WORKSHOP_UPGRADES, workshopModifiers } from '../../src/data/workshop.ts';
import { upgradeRankText } from '../../src/i18n/data.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { SimWorld } from '../../src/sim/world.ts';

const DT = BALANCE.fixedDt;
const RATE_UPGRADES = WORKSHOP_UPGRADES.filter((u) => u.branch === 'towers');

describe('Workshop fire-rate rank text (U15)', () => {
  it('covers the three fire-rate families', () => {
    expect(RATE_UPGRADES.map((u) => u.id)).toEqual(['fletcher', 'powder', 'storm']);
  });

  for (const def of RATE_UPGRADES) {
    it(`${def.id}: EN and TR state the real gain range of each rank`, () => {
      for (let rank = 1; rank <= def.costs.length; rank++) {
        const types = def.towers!;
        const mul = Object.values(workshopModifiers({ [def.id]: rank }).towerFireRateMul)[0]!;
        const [lo, hi] = effectiveRateGainRange(mul, types).map((g) => Math.round(g * 100));
        expect(upgradeRankText(def, rank)).toBe(lo === hi ? `+${lo}% fire rate` : `+${lo}–${hi}% fire rate`);
        setLocale('tr');
        try {
          expect(upgradeRankText(def, rank)).toBe(lo === hi ? `+%${lo} atış hızı` : `+%${lo}–%${hi} atış hızı`);
        } finally {
          setLocale('en');
        }
      }
    });
  }
});

/** Ticks between shots of a parked tower under the given Workshop ranks. */
function intervals(type: TowerType, tier: 1 | 2 | 3, ranks: Record<string, number>): number[] {
  const events = new EventBus();
  const world = new SimWorld(LEVELS[0], events, workshopModifiers(ranks));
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
  for (tick = 0; tick < 16 * 60; tick++) world.fixedTick(DT);
  return at.slice(1).map((t, i) => t - at[i]);
}

describe('shown rates with a Workshop rank match the sim', () => {
  for (const def of RATE_UPGRADES) {
    for (const rank of [1, 2]) {
      it(`${def.id} rank ${rank}`, () => {
        const mul = Object.values(workshopModifiers({ [def.id]: rank }).towerFireRateMul)[0]!;
        for (const type of def.towers!) {
          for (const tier of [1, 2, 3] as const) {
            const gaps = intervals(type, tier, { [def.id]: rank });
            expect(gaps.length).toBeGreaterThanOrEqual(2);
            const shown = effectiveFireRate(getTowerTierStats(type, tier).fireRate, 1, mul);
            for (const n of gaps) expect(1 / (n * DT)).toBeCloseTo(shown, 9);
          }
        }
      });
    }
  }
});
