/**
 * Audit (numbers shown vs sim numbers). Each `it.fails` body asserts the CORRECT behaviour and
 * fails today; when the bug is fixed the test turns red, so flip it to `it`.
 * The plain `it` cases pin the paths that were checked and match.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { runModifiersFor } from '../../src/data/challenges.ts';
import { startingGoldForDifficulty, withDifficulty } from '../../src/data/difficulty.ts';
import { ELITE_MODIFIERS, ENEMY_DEFS } from '../../src/data/enemies.ts';
import { HERO_DEFS, resolveHeroStats } from '../../src/data/heroes.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { NEUTRAL_RUN_MODIFIERS } from '../../src/data/runModifiers.ts';
import { ALL_TOWER_TYPES, getTowerTierStats, specializationsFor, TOWER_DEFS } from '../../src/data/towers.ts';
import { workshopModifiers } from '../../src/data/workshop.ts';
import { briefingStartGold2D } from '../../src/render2d/ui/modes2d.ts';
import { foeFacts } from '../../src/render2d/ui/enemyCard2d.ts';
import { tierLine } from '../../src/render2d/ui/codexSheet.ts';
import { branchStats } from '../../src/render2d/ui/specInfo.ts';
import { computeSellRefund, SimWorld } from '../../src/sim/world.ts';

describe('foe card (enemyCard2d.ts foeFacts) vs the gold the sim pays', () => {
  it('an Empowered foe card shows the bounty its kill actually pays', () => {
    const w = new SimWorld(LEVEL_L1C, new EventBus());
    const e = w.enemySystem.spawnEnemy('grunt', 1, true)!;
    expect(e.reward).toBe(Math.round(ENEMY_DEFS.grunt.reward * ELITE_MODIFIERS.rewardMul));
    // Card: def.reward (4). Sim: e.reward (6; ×1.3 more on Hard), credited by world.ts on enemyKilled.
    expect(foeFacts(e).bounty).toBe(e.reward);
  });

  it('a splitter child (runner) card shows the 1 gold it pays, not the runner table bounty', () => {
    // spawnSplitChild: initEnemyAt('runner', ..., reward 1, ...).
    const child = { type: 'runner' as const, flying: false, elite: false, armor: 0, speed: 3, reward: 1 };
    expect(foeFacts(child).bounty).toBe(child.reward);
  });
});

describe('briefing starting gold (briefing.ts paint) vs SimWorld starting gold', () => {
  const simGold = (workshop: Record<string, number>, challenges: Parameters<typeof runModifiersFor>[1], d: 'easy' | 'normal' | 'hard'): number =>
    new SimWorld(LEVEL_L1C, new EventBus(), withDifficulty(runModifiersFor(workshopModifiers(workshop), challenges), d)).gold;

  it('matches with no Workshop ranks and no challenges', () => {
    for (const d of ['easy', 'normal', 'hard'] as const) expect(startingGoldForDifficulty(LEVEL_L1C.startingGold, d)).toBe(simGold({}, [], d));
  });

  // briefing.ts now shows briefingStartGold2D(purse, workshop, challenges, difficulty).
  it('includes the Sky Treasury Workshop bonus (+20 at rank 2)', () => {
    expect(briefingStartGold2D(LEVEL_L1C.startingGold, { treasury: 2 }, [], 'normal')).toBe(simGold({ treasury: 2 }, [], 'normal'));
    expect(simGold({ treasury: 2 }, [], 'normal')).toBe(220);
  });

  it('includes the Thin Purse challenge (-30% starting gold)', () => {
    expect(briefingStartGold2D(LEVEL_L1C.startingGold, {}, ['thinPurse'], 'normal')).toBe(simGold({}, ['thinPurse'], 'normal'));
    expect(simGold({}, ['thinPurse'], 'normal')).toBe(140);
  });

  it('matches the sim for every difficulty with Workshop ranks and a challenge', () => {
    for (const d of ['easy', 'normal', 'hard'] as const) {
      const ch = d === 'easy' ? [] : (['thinPurse'] as const);
      expect(briefingStartGold2D(LEVEL_L1C.startingGold, { treasury: 3 }, ch, d)).toBe(simGold({ treasury: 3 }, ch, d));
    }
  });
});

describe('codex Tesla tier line (codexSheet.ts tierLine) vs the sim chain', () => {
  it('"N jumps" counts jumps between foes (sim: chainCount foes hit = chainCount - 1 jumps)', () => {
    // combatSystem.fireChainLightning: the loop hits `chainCount` foes in total (first target included),
    // and the other texts call each foe-to-foe hop a "jump" (Live Wire: "loses 6% damage per jump").
    const s = getTowerTierStats('tesla', 1);
    expect(s.chainCount).toBe(3);
    expect(tierLine('tesla', 1)).toContain(`${s.chainCount - 1} jumps`);
  });
});

describe('hero skill text vs resolveHeroStats', () => {
  it('Bran "Sweeping Oak" (bran_iron_3): the text states the resolved cleave', () => {
    const node = HERO_DEFS.bran.skillTree.find((n) => n.id === 'bran_iron_3')!;
    // Base cleave 0.24 + cleaveBonus 0.4 = 0.64: the text was fixed to say 64% (balance unchanged).
    const cleave = resolveHeroStats('bran', 1, ['bran_iron_3']).cleave;
    expect(cleave).toBeCloseTo(0.64, 5);
    expect(node.description).toContain(`${Math.round(cleave * 100)}%`);
    expect(node.description).toContain(`${Math.round(resolveHeroStats('bran', 1, []).cleave * 100)}%`);
  });
});

describe('checked and matching', () => {
  it('ring build / upgrade / spec / ability prices are the sim prices; refund = computeSellRefund(totalInvested)', () => {
    for (const type of ALL_TOWER_TYPES) {
      // The Sun Lens joins on chapter six (towerUnlock.ts): an off-campaign copy of the map builds every tower.
      const w = new SimWorld({ ...LEVEL_L1C, id: 'numbers-ui' }, new EventBus());
      w.gold = 1e6;
      const t = w.placeTowerOnPlot(0, type)!;
      expect(t.totalInvested).toBe(getTowerTierStats(type, 1).upgradeCost);
      expect(w.upgradeTower(t.id) && w.upgradeTower(t.id)).toBe(true);
      const b = specializationsFor(type)[0];
      expect(w.specializeTower(t.id, b.id)).toBe(true);
      // Ring shows branchStats(type, b) before purchase; the sim resolves the same object.
      expect({ ...t.specialization!.stats }).toEqual(branchStats(type, b));
      const a = b.abilities[0];
      const before = w.gold;
      expect(w.buyTowerAbility(t.id, a.id)).toBe(true);
      expect(before - w.gold).toBe(a.cost);
      const shown = computeSellRefund(t.totalInvested);
      expect(w.sellTower(t.id)).toBe(shown);
      expect(shown).toBe(Math.round((getTowerTierStats(type, 1).upgradeCost + getTowerTierStats(type, 2).upgradeCost + getTowerTierStats(type, 3).upgradeCost + b.cost + a.cost) * BALANCE.sellRefundRatio));
    }
  });

  it('barracks tiers mirror soldier damage / rate into damage / fireRate (codex + pips read them)', () => {
    for (const s of TOWER_DEFS.barracks.tiers) {
      expect(s.damage).toBe(s.soldierDamage);
      expect(s.fireRate).toBe(s.soldierRate);
    }
  });

  it('neutral run gold equals the island purse', () => {
    expect(new SimWorld(LEVEL_L1C, new EventBus(), NEUTRAL_RUN_MODIFIERS).gold).toBe(LEVEL_L1C.startingGold);
  });
});
