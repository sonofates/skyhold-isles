/**
 * Numbers the 2D UI shows for bonuses match what the sim applies:
 * - spec "Bonus vs chilled": the sim hits for × (1 + brittle × the foe's slow), so the card shows the
 *   most it can reach (at the slow cap), not the raw brittle coefficient;
 * - the early-call gold pop shows the credited bonus (`SimWorld.scaleWaveBonus`, waveBonusMul).
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { combineRunModifiers } from '../../src/data/runModifiers.ts';
import { getTowerTierStats, specializationsFor } from '../../src/data/towers.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { branchChanges } from '../../src/render2d/ui/specInfo.ts';
import { SimWorld } from '../../src/sim/world.ts';

describe('spec card: Bonus vs chilled', () => {
  it('shows the max damage multiplier (1 + brittle × slow cap)', () => {
    setLocale('en');
    const rime = specializationsFor('frost').find((b) => b.id === 'rimeglass')!;
    const line = branchChanges('frost', rime).find((c) => c.key === 'brittle')!;
    const from = 1 + (getTowerTierStats('frost', 3).brittle ?? 0) * BALANCE.maxSlowRatio;
    const to = 1 + (rime.changes.brittle ?? 0) * BALANCE.maxSlowRatio;
    expect(line.from).toBe(`×${Math.round(from * 100) / 100}`);
    expect(line.to).toBe(`×${Math.round(to * 100) / 100}`);
    expect(line.from).not.toBe('×1'); // tier III brittle 1.0 used to read "×1"
  });
});

describe('early-call gold pop', () => {
  it('the credited early bonus equals scaleWaveBonus of the event bonus', () => {
    const events = new EventBus();
    const w = new SimWorld(LEVEL_L1C, events, combineRunModifiers({ waveBonusMul: 2 }));
    let shown = -1;
    events.on('waveStarted', (e) => {
      if (e.earlyBonus > 0) shown = w.scaleWaveBonus(e.earlyBonus);
    });
    w.startNextWave();
    for (let i = 0; i < 60 * 120 && w.waveSystem.state !== 'betweenWaves'; i++) w.fixedTick(1 / 60);
    expect(w.waveSystem.state).toBe('betweenWaves');
    const before = w.gold;
    w.startNextWave(); // called early: the countdown is still running
    expect(shown).toBeGreaterThan(0);
    expect(w.gold - before).toBe(shown);
  });
});
