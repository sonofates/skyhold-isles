import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeededRng } from '../../src/core/rng.ts';
import { applyDailyWin, normalizeDailyRecord, sanitizeDailyRecord, type DailyRecord } from '../../src/data/daily.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { starWallet } from '../../src/game/progression.ts';
import { setPlatformAdapter } from '../../src/platform/platform.ts';
import { mergeDaily, mergeProgress } from '../../src/platform/saveCode.ts';
import { createDefaultProgress, loadProgress } from '../../src/platform/storage.ts';
import { loadProgress2D, PROGRESS_2D_KEY } from '../../src/render2d/ui/progress2d.ts';

afterEach(() => {
  setPlatformAdapter(null);
  vi.unstubAllGlobals();
});

describe('daily stars merged across devices', () => {
  const first: DailyRecord = { lastDay: 100, streak: 3, bestStreak: 3, total: 3 };
  const next: DailyRecord = { lastDay: 103, streak: 3, bestStreak: 3, total: 3 };

  it('keeps every star proved by a consecutive streak spanning two devices', () => {
    const a = createDefaultProgress(1);
    const b = createDefaultProgress(1);
    a.daily = first;
    b.daily = next;
    const merged = mergeProgress(a, b, 1);
    expect(merged.daily).toEqual({ lastDay: 103, streak: 6, bestStreak: 6, total: 6 });
    expect(starWallet(merged).earned).toBe(6);
    expect(mergeProgress(merged, a, 1).daily).toEqual(merged.daily);
    expect(mergeProgress(merged, b, 1).daily).toEqual(merged.daily);
  });

  it('counts an overlapping day once', () => {
    const overlap = { ...next, lastDay: 102 };
    expect(mergeDaily(first, overlap)).toEqual({ lastDay: 102, streak: 5, bestStreak: 5, total: 5 });
  });

  it.each([
    { lastDay: 103, streak: 6, bestStreak: 6, total: 3 },
    { lastDay: 110, streak: 1, bestStreak: 6, total: 3 },
    { lastDay: 103, streak: 6, bestStreak: 3, total: 3 },
  ])('repairs an already persisted undercount on plain local load: %j', (daily) => {
    const progress = { version: 3, unlockedLevelIndex: 0, daily };
    const entries = new Map([
      ['skyhold_isles_progress_v1', JSON.stringify(progress)],
      [PROGRESS_2D_KEY, JSON.stringify({ ids: LEVELS_2D.map(level => level.id), progress })],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => entries.set(key, value),
    });
    const expected = { ...daily, bestStreak: 6, total: 6 };
    expect(sanitizeDailyRecord(daily)).toEqual(expected);
    expect(sanitizeDailyRecord(expected)).toEqual(expected);
    expect(loadProgress(1).daily).toEqual(expected);
    expect(loadProgress2D().daily).toEqual(expected);
    expect(starWallet(loadProgress2D()).earned).toBe(6);
  });

  it('repairs in-memory undercounts once without paying a duplicate daily win', () => {
    const record = { lastDay: 103, streak: 6, bestStreak: 6, total: 3 };
    expect(normalizeDailyRecord(record, 103)).toBe(record);
    expect(record.total).toBe(6);
    expect(applyDailyWin(record, 103, 103).counted).toBe(false);
    expect(record.total).toBe(6);
    expect(applyDailyWin(record, 104, 104).counted).toBe(true);
    expect(record.total).toBe(7);

    const directWin = { lastDay: 103, streak: 6, bestStreak: 6, total: 3 };
    expect(applyDailyWin(directWin, 104, 104).counted).toBe(true);
    expect(directWin.total).toBe(7);
  });

  it('also preserves the joined daily stars when repairing a truncated primary save from its cloud mirror', () => {
    const primary = JSON.stringify({ version: 3, unlockedLevelIndex: 0, daily: first }).slice(0, -1);
    const mirror = JSON.stringify({ version: 3, unlockedLevelIndex: 0, daily: next });
    const entries = new Map([
      ['skyhold_isles_progress_v1', primary],
      ['skyhold_isles_cloud_progress', mirror],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => entries.set(key, value),
    });
    const recovered = loadProgress(1);
    expect(recovered.daily).toEqual({ lastDay: 103, streak: 6, bestStreak: 6, total: 6 });
    expect(starWallet(recovered).earned).toBe(6);
  });

  it('keeps seeded valid records commutative and idempotent with enough stars for their streak', () => {
    const rng = new SeededRng(0xda11_5a7e);
    const record = (): DailyRecord => {
      const streak = rng.int(1, 60);
      const bestStreak = rng.int(streak, 100);
      return {
        lastDay: rng.int(20_000, 20_100),
        streak,
        bestStreak,
        total: rng.int(bestStreak, 140),
      };
    };
    for (let i = 0; i < 256; i++) {
      const a = record();
      const b = record();
      const merged = mergeDaily(a, b);
      expect(merged).toEqual(mergeDaily(b, a));
      expect(mergeDaily(merged, merged)).toEqual(merged);
      expect(mergeDaily(merged, a)).toEqual(merged);
      expect(mergeDaily(merged, b)).toEqual(merged);
      expect(merged.total).toBeGreaterThanOrEqual(merged.streak);
      expect(merged.total).toBeGreaterThanOrEqual(merged.bestStreak);
      expect(merged.total).toBeGreaterThanOrEqual(Math.max(a.total, b.total));
    }
  });
});
