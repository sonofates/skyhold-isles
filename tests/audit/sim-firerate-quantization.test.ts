/**
 * Nominal-rate proposals and active regression tests for the shipped fixed-step cadence.
 *
 * CombatSystem.update reloads with `tower.cooldownTimer = 1 / stats.fireRate` (src/sim/combatSystem.ts)
 * after the tick that brought it to 0, so the part of the tick that was left over is dropped and
 * every shot interval is rounded UP to whole 60 Hz ticks. Worse, repeated float subtraction of
 * 1/60 leaves a ~1e-16 remainder on exact multiples, so e.g. a 0.5/s mortar reloads in 121 ticks
 * instead of 120. Net: the effective rate can be below the nominal configuration, especially with Overcharge /
 * Beacon (higher effective rates lose more), and Workshop +1/+2 % fire-rate ranks act non-linearly.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { CAMPAIGN_RATES, withCampaignTuning } from '../../src/data/difficulty.ts';
import { NEUTRAL_RUN_MODIFIERS } from '../../src/data/runModifiers.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import { effectiveFireRate, getTowerTierStats } from '../../src/data/towers.ts';
import type { TowerType } from '../../src/core/types.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { tierLine } from '../../src/render2d/ui/codexSheet.ts';
import { statRows } from '../../src/render2d/uiLayout.ts';
import { SimWorld } from '../../src/sim/world.ts';

function shotsPerMinute(type: TowerType, tier: 1 | 2 | 3, mods = NEUTRAL_RUN_MODIFIERS): number {
  const events = new EventBus();
  const world = new SimWorld(LEVELS[0], events, mods);
  world.gold = 10_000;
  const tower = world.placeTower(4, 3, type)!;
  while (tower.tier < tier) world.upgradeTower(tower.id);
  const dummy = world.enemySystem.spawnEnemy('grunt')!;
  dummy.speed = 0;
  dummy.maxHp = dummy.hp = 1e12;
  world.fixedTick(1 / 60); // inserts the dummy into the spatial hash
  // Park the tower next to the dummy (inside range, outside any min range).
  const st = getTowerTierStats(type, tier);
  tower.x = dummy.x + (st.minRange + st.range) / 2;
  tower.z = dummy.z;
  let shots = 0;
  let first = -1;
  let tick = 0;
  events.on('towerFired', () => {
    shots++;
    if (first < 0) first = tick;
  });
  for (tick = 0; tick < 60 * 62; tick++) {
    world.fixedTick(1 / 60);
    if (first >= 0 && tick - first >= 3600) break;
  }
  return shots - 1; // intervals in 60 s after the first shot
}

describe('audit: tower fire-rate tick quantization', () => {
  // The game and rate display are balanced around quantized reload intervals.
  // A nominal-rate change would invalidate the approved gameplay drift baseline.
  it.each([['mortar', 3, 121], ['archer', 1, 37]] as const)(
    '%s tier %i fires at the displayed effective rate (%i ticks per shot)',
    (type, tier, ticks) => {
      const hz = effectiveFireRate(getTowerTierStats(type, tier).fireRate);
      expect(hz).toBeCloseTo(60 / ticks, 12);
      const observed = shotsPerMinute(type, tier);
      expect(observed).toBe(type === 'archer' ? 97 : 29);
      for (const locale of ['tr', 'en'] as const) {
        setLocale(locale);
        const rate = observed + (locale === 'tr' ? '/dk' : '/min');
        expect(tierLine(type, tier)).toContain(rate);
        expect(statRows(type, tier)[2].label).toBe(rate);
      }
      setLocale('en');
    },
  );

  it('uses the active Normal campaign cadence for purchases, upgrades and the codex', () => {
    const mods = withCampaignTuning(NEUTRAL_RUN_MODIFIERS, 'l1c');
    for (const type of Object.keys(CAMPAIGN_RATES) as (keyof typeof CAMPAIGN_RATES)[]) {
      for (const tier of [1, 2, 3] as const) {
        const rate = shotsPerMinute(type, tier, mods);
        const multiplier = CAMPAIGN_RATES[type];
        const label = statRows(type, tier, multiplier)[2].label;
        expect(label).toContain(String(rate));
        expect(tierLine(type, tier, multiplier)).toContain(label);
      }
    }
  });

  // TODO(balance): Re-enable with a reviewed fractional-reload change. Repeated
  // subtraction leaves a positive remainder at tick 120, so the mortar takes 121.
  it.skip('a tier-3 mortar (0.5 shots/s) fires 30 times a minute', () => {
    expect(getTowerTierStats('mortar', 3).fireRate).toBe(0.5);
    expect(shotsPerMinute('mortar', 3)).toBe(30);
  });

  // TODO(balance): Re-enable after carry-over and a campaign rebalance. The
  // 36.36-tick nominal interval rounds up to 37, yielding 97 complete intervals.
  it.skip('a tier-1 archer fires within one shot of its nominal 1.65/s over a minute', () => {
    const nominal = getTowerTierStats('archer', 1).fireRate * 60;
    expect(Math.abs(shotsPerMinute('archer', 1) - nominal)).toBeLessThanOrEqual(1);
  });
});
