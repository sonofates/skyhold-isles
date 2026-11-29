/**
 * Audit repros (progression / meta). Each `it.fails` asserts the CORRECT behaviour, so it passes
 * while the bug is present and turns red once fixed (then flip it to a plain `it`).
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { starsAwarded } from '../../src/data/difficulty.ts';
import { endlessTier, endlessWavesCleared } from '../../src/data/endlessMutators.ts';
import { HERO_XP_RULES } from '../../src/data/heroes.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { combineRunModifiers } from '../../src/data/runModifiers.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';
import { endlessRecordText } from '../../src/render2d/ui/modeBits.ts';
import { composeRunModifiers2D, dailyForToday } from '../../src/render2d/ui/modes2d.ts';
import { applyRunResult2D } from '../../src/render2d/ui/progress2d.ts';
import { SimWorld } from '../../src/sim/world.ts';

const N = LEVELS_2D.length;

describe('audit: Easy win hero XP', () => {
  // world.ts onAllClearedWinFn / debugForceWin -> heroSystem.onVictory(computeStars()) uses the
  // uncapped performance stars, while the save, the end board and the crystals use
  // starsAwarded(stars, 'easy') = 1. An Easy 3-star win pays the 3-star hero bonus.
  it.fails('the victory XP bonus on Easy follows the awarded (capped) stars', () => {
    const level = LEVELS_2D[1];
    const w = new SimWorld(level, new EventBus(), composeRunModifiers2D({}, [], 'easy'), {
      heroId: 'bran',
      heroLevel: 1,
      heroSkills: [],
    });
    w.debugForceWin();
    expect(w.computeStars()).toBe(3);
    const awarded = starsAwarded(w.computeStars(), 'easy');
    expect(awarded).toBe(1);
    // Only the victory grant happened (no kills, no waves cleared).
    expect(w.heroSystem.runXp).toBe(HERO_XP_RULES.winBase + awarded * HERO_XP_RULES.perStar);
  });
});

describe('audit: Endless left between waves', () => {
  // battle2d.ts recordEndlessQuit passes waveReached = currentWaveOneBased, which between waves is
  // the wave just CLEARED; records mean "the wave the run fell on" (cleared = best - 1 - story).
  // Clearing wave story+3 and leaving at the build pause therefore records one endless wave less.
  it.fails('quitting after clearing story+3 waves earns the Bronze medal the board promised', () => {
    const level = LEVELS_2D[0];
    const story = level.waves.length;
    const w = new SimWorld(level, new EventBus(), combineRunModifiers({ maxLives: 10_000 }));
    w.startEndlessFromStart();
    const target = story + 3;
    for (let t = 0; t < 60 * 60 * 60; t++) {
      const st = w.waveSystem.state;
      if (st === 'betweenWaves' && w.waveSystem.currentWaveOneBased >= target) break;
      if (st === 'betweenWaves' || st === 'preFirstWave') w.startNextWave();
      w.fixedTick(1 / 60);
    }
    expect(w.outcome).toBe('ongoing');
    expect(w.waveSystem.state).toBe('betweenWaves');
    expect(w.waveSystem.currentWaveOneBased).toBe(target);
    // The briefing told the player what Bronze needs:
    expect(endlessRecordText(0, story).next).toContain(String(target));

    const p = createDefaultProgress(N);
    const res = applyRunResult2D(p, {
      levelId: level.id,
      won: false,
      stars: 0,
      livesRemaining: w.lives,
      waveReached: w.waveSystem.currentWaveOneBased, // exactly what recordEndlessQuit sends
      runConfig: { endless: true, challenges: [], daily: null },
    });
    expect(res.endless?.reachedEndless).toBe(true);
    // Three endless waves (story+1 .. story+3) were cleared.
    expect(endlessWavesCleared(p.bestEndlessWaves[0], story)).toBe(3);
    expect(endlessTier(p.bestEndlessWaves[0], story)).toBe(1);
  });
});

describe('audit: Daily Squall island within one UTC day', () => {
  // modes2d.ts dailyForToday hashes the day over the CURRENT list of cleared islands
  // (validIslands[hash % length]); clearing one more island during the day moves today's Daily
  // to another island (a free re-roll; an open ?level=<old>&daily=1 link then plays a plain run).
  it.fails('today\'s Daily stays on the same island after the player clears another one', () => {
    const now = Date.UTC(2026, 10, 19, 12);
    const p = createDefaultProgress(N);
    for (let i = 0; i < 16; i++) {
      p.clears[i] = 1;
      p.bestStars[i] = 3;
    }
    p.unlockedLevelIndex = 16;
    const before = dailyForToday(now, p);
    expect(before).not.toBeNull();
    p.clears[16] = 1;
    p.bestStars[16] = 2;
    const after = dailyForToday(now + 60_000, p);
    expect(after?.day).toBe(before?.day);
    expect(after?.levelId).toBe(before?.levelId);
  });
});
