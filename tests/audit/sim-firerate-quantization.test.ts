/**
 * Regression tests for the shipped fixed-step cadence.
 *
 * CombatSystem.update reloads with `tower.cooldownTimer = 1 / stats.fireRate` (src/sim/combatSystem.ts)
 * after the tick that brought it to 0, so the part of the tick that was left over is dropped and
 * every shot interval is rounded UP to whole 60 Hz ticks. Worse, repeated float subtraction of
 * 1/60 leaves a ~1e-16 remainder on exact multiples, so e.g. a 0.5/s mortar reloads in 121 ticks
 * instead of 120. Net: the effective rate can be below the nominal configuration, especially with Overcharge /
 * Beacon (higher effective rates lose more), and Workshop +1/+2 % fire-rate ranks act non-linearly.
 */
import { describe, expect, it } from 'vitest';
import { setupFor } from '../../src/challenge/setup.ts';
import { launch, voyageModifiers } from '../../src/data/expedition.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { withCampaignTuning, withDifficulty } from '../../src/data/difficulty.ts';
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
  it.each([['mortar', 3, 225], ['archer', 1, 32]] as const)(
    '%s tier %i fires at the displayed effective rate (%i ticks per shot)',
    (type, tier, ticks) => {
      const hz = effectiveFireRate(getTowerTierStats(type, tier).fireRate);
      expect(hz).toBeCloseTo(60 / ticks, 12);
      const observed = shotsPerMinute(type, tier);
      expect(observed).toBe(type === 'archer' ? 112 : 16);
      for (const locale of ['tr', 'en'] as const) {
        setLocale(locale);
        const rate = observed + (locale === 'tr' ? '/dk' : '/min');
        expect(tierLine(type, tier)).toContain(rate);
        expect(statRows(type, tier)[2].label).toBe(rate);
      }
      setLocale('en');
    },
  );

  it('shows the shared cadence for purchases, upgrades and the codex', () => {
    const mods = withCampaignTuning(NEUTRAL_RUN_MODIFIERS, 'l1c');
    for (const type of ['archer', 'tesla', 'cannon', 'mortar', 'ballista'] as const) {
      for (const tier of [1, 2, 3] as const) {
        const rate = shotsPerMinute(type, tier, mods);
        const multiplier = mods.towerFireRateMul[type] ?? 1;
        const label = statRows(type, tier, multiplier)[2].label;
        expect(label).toContain(String(rate));
        expect(tierLine(type, tier, multiplier)).toContain(label);
      }
    }
  });

  it('uses one tower clock for all difficulty settings, demo and Long Voyage', () => {
    const voyage = launch(undefined, 'test', () => true)!;
    const rules = [
      ...(['normal', 'easy', 'hard'] as const).map(d =>
        withCampaignTuning(withDifficulty(NEUTRAL_RUN_MODIFIERS, d), 'i03')),
      setupFor('i03', 123).modifiers, voyageModifiers(voyage.last, 'i03'),
    ];
    for (const mods of rules) {
      expect(mods.towerFireRateMul).toEqual({});
      expect(shotsPerMinute('archer', 1, mods)).toBe(112);
      expect(shotsPerMinute('mortar', 1, mods)).toBe(12);
    }
  });

  it('measures whole reloads for the previous 0.5 and 1.65 Hz timing examples', () => {
    expect(Math.floor(60 * effectiveFireRate(0.5))).toBe(29);
    expect(Math.floor(60 * effectiveFireRate(1.65))).toBe(97);
  });
});
