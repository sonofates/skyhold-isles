import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { utcDayNumber } from '../../src/data/daily.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';
import {
  clearDailyPins2D,
  DAILY_LINK_GRACE_MS,
  dailyForToday,
  dailyHref2D,
  resolveQueryRun2D,
} from '../../src/render2d/ui/modes2d.ts';
import { applyRunResult2D } from '../../src/render2d/ui/progress2d.ts';

const DAY_MS = 86_400_000;

beforeEach(clearDailyPins2D);
afterEach(clearDailyPins2D);

describe('dated Daily links', () => {
  function setup() {
    const progress = createDefaultProgress(LEVELS_2D.length);
    progress.clears[0] = 1;
    progress.bestStars[0] = 3;
    const shownAt = Date.UTC(2026, 10, 18, 23, 59);
    const shown = dailyForToday(shownAt, progress)!;
    const query = new URL(dailyHref2D(shown.levelId, '/2d.html', shown.day), 'https://game.test').searchParams;
    return { progress, shownAt, shown, query };
  }

  it('keeps the shown rules and reward day after midnight even when both days use the same island', () => {
    const { progress, shown, query } = setup();
    const nowMs = (shown.day + 1) * DAY_MS + 2 * 60_000;
    const today = dailyForToday(nowMs, progress)!;
    // With only the Prologue cleared the island cannot identify which day's sheet was opened.
    expect(today.levelId).toBe(shown.levelId);
    expect(today.challenges).not.toEqual(shown.challenges);
    const resolved = resolveQueryRun2D(query, progress, { nowMs });
    expect(resolved.runConfig).toEqual({ endless: false, challenges: shown.challenges, daily: shown.day });
    const outcome = {
      levelId: shown.levelId, won: true, stars: 3, livesRemaining: 20,
      waveReached: shown.level.waves.length, nowMs, runConfig: resolved.runConfig,
    };
    expect(applyRunResult2D(progress, outcome).daily?.counted).toBe(true);
    expect(progress.daily.lastDay).toBe(shown.day);
    expect(applyRunResult2D(progress, outcome).daily?.counted).toBe(false);
  });

  it('uses the explicitly selected current day inside the grace window', () => {
    const { progress, shown, query } = setup();
    const nowMs = shown.day * DAY_MS + 60_000;
    expect(resolveQueryRun2D(query, progress, { nowMs }).runConfig.daily).toBe(utcDayNumber(nowMs));
  });

  it('expires the dated link at the grace boundary even if today uses the same island', () => {
    const { progress, shown, query } = setup();
    const warnings: string[] = [];
    const resolved = resolveQueryRun2D(query, progress, {
      nowMs: (shown.day + 1) * DAY_MS + DAILY_LINK_GRACE_MS,
      warn: (msg) => warnings.push(msg),
    });
    expect(resolved.level?.id).toBe(shown.levelId);
    expect(resolved.runConfig).toEqual({ endless: false, challenges: [], daily: null });
    expect(warnings).toHaveLength(1);
  });

  it.each(['', 'NaN', 'Infinity', '1.5', '0', '999999999'])('does not grant a Daily for invalid or out-of-window day %j', (day) => {
    const { progress, shownAt, query } = setup();
    query.set('dailyDay', day);
    const resolved = resolveQueryRun2D(query, progress, { nowMs: shownAt, warn: () => undefined });
    expect(resolved.runConfig.daily).toBeNull();
    expect(resolved.runConfig.challenges).toEqual([]);
  });
});
