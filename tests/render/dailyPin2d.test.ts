/**
 * The Daily Squall island is pinned for its UTC day: clearing more islands that day does not move it,
 * a smaller save (reset, another profile) drops the pin, and the pin survives a reload via storage.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultProgress } from '../../src/platform/storage.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { clearDailyPins2D, DAILY_PIN_2D_KEY, dailyForToday } from '../../src/render2d/ui/modes2d.ts';

const N = LEVELS_2D.length;
const disk = new Map<string, string>();

beforeEach(() => {
  disk.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => disk.set(k, v),
    removeItem: (k: string) => disk.delete(k),
  });
  clearDailyPins2D();
});
afterEach(() => {
  clearDailyPins2D();
  vi.unstubAllGlobals();
});

function cleared(n: number) {
  const p = createDefaultProgress(N);
  for (let i = 0; i < n; i++) p.clears[i] = 1;
  p.unlockedLevelIndex = n;
  return p;
}

describe('Daily Squall pin', () => {
  it('holds over every later clear of the day, across many days', () => {
    let moved = 0;
    for (let day = 20_400; day < 20_460; day++) {
      const ms = day * 86_400_000 + 3_600_000;
      const p = cleared(5);
      const first = dailyForToday(ms, p)!;
      for (let i = 5; i < 20; i++) {
        p.clears[i] = 1;
        const now = dailyForToday(ms + i * 60_000, p)!;
        expect(now.levelId).toBe(first.levelId);
        expect(now.challenges).toEqual(first.challenges);
      }
      clearDailyPins2D();
      if (dailyForToday(ms, p)!.levelId !== first.levelId) moved++;
    }
    // Without the pin the larger cleared list would have re-rolled most of these days.
    expect(moved).toBeGreaterThan(20);
  });

  it('a save with fewer clears (reset) does not keep the old pin', () => {
    const ms = Date.UTC(2026, 10, 19, 12);
    const big = cleared(20);
    const pinned = dailyForToday(ms, big)!;
    const small = cleared(1);
    expect(dailyForToday(ms, small)!.levelId).toBe(LEVELS_2D[0].id);
    expect(pinned.levelIndex).toBeGreaterThanOrEqual(0);
  });

  it('pins the corrected date after two days with the device clock ahead', () => {
    const day = 20_400;
    const dayMs = 86_400_000;
    const p = cleared(5);
    dailyForToday((day + 365) * dayMs, p);
    dailyForToday((day + 366) * dayMs, p);
    const first = dailyForToday(day * dayMs, p)!;
    const saved = JSON.parse(disk.get(DAILY_PIN_2D_KEY)!) as { day: number }[];
    expect(saved.map(pin => pin.day)).toContain(day);
    for (let i = 5; i < 20; i++) {
      p.clears[i] = 1;
      const now = dailyForToday(day * dayMs + i * 60_000, p)!;
      expect(now.levelId).toBe(first.levelId);
      expect(now.challenges).toEqual(first.challenges);
    }
  });

  it('keeps today pinned when resolving yesterday for a run crossing UTC midnight', () => {
    const day = 20_400;
    const dayMs = 86_400_000;
    const p = cleared(5);
    dailyForToday((day + 365) * dayMs, p); // stale pin left by an earlier clock correction
    const today = dailyForToday(day * dayMs, p)!;
    const yesterday = dailyForToday((day - 1) * dayMs, p)!;
    const saved = JSON.parse(disk.get(DAILY_PIN_2D_KEY)!) as { day: number }[];
    expect(saved.map(pin => pin.day).sort((a, b) => a - b)).toEqual([day - 1, day]);
    for (let i = 5; i < 20; i++) p.clears[i] = 1;
    expect(dailyForToday(day * dayMs, p)!.levelId).toBe(today.levelId);
    expect(dailyForToday((day - 1) * dayMs, p)!.levelId).toBe(yesterday.levelId);
    // Tomorrow's first visit must retain today, even though yesterday was pinned most recently.
    dailyForToday((day + 1) * dayMs, p);
    const rolled = JSON.parse(disk.get(DAILY_PIN_2D_KEY)!) as { day: number }[];
    expect(rolled.map(pin => pin.day).sort((a, b) => a - b)).toEqual([day, day + 1]);
    expect(dailyForToday(day * dayMs, p)!.levelId).toBe(today.levelId);
  });

  it('the pin is stored per browser and read back after a reload', () => {
    const ms = Date.UTC(2026, 10, 19, 12);
    const p = cleared(8);
    const first = dailyForToday(ms, p)!;
    expect(disk.get(DAILY_PIN_2D_KEY)).toContain(first.levelId);
    // Simulate a fresh page: drop the in-memory copy but keep storage.
    const stored = disk.get(DAILY_PIN_2D_KEY)!;
    clearDailyPins2D();
    disk.set(DAILY_PIN_2D_KEY, stored);
    for (let i = 8; i < 30; i++) p.clears[i] = 1;
    // Reading the stored pin needs a module that has not cached an empty list: re-import.
    vi.resetModules();
    return import('../../src/render2d/ui/modes2d.ts').then((m) => {
      expect(m.dailyForToday(ms, p)!.levelId).toBe(first.levelId);
    });
  });
});
