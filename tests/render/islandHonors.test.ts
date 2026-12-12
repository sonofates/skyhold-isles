import { describe, expect, it } from 'vitest';
import { CleanStreak } from '../../src/render2d/fx/cleanStreak.ts';
import { HONORS, honorProgress } from '../../src/render2d/islandHonors.ts';
import orchard from '../../src/data/levels2d/l1c.json';
import keep from '../../src/data/levels2d/i09.json';

describe('island honours', () => {
  it('needs three consecutive clears, persists after a later leak and resets on restart', () => {
    const streak = new CleanStreak();
    streak.clear();
    streak.clear();
    streak.leak();
    streak.clear();
    streak.clear();
    streak.clear();
    expect(honorProgress(streak.best, 1, false)).toBe(0);
    streak.clear();
    expect(honorProgress(streak.best, 0, true)).toBe(1);
    expect(honorProgress(streak.best, 0.2, false)).toBeLessThan(1);
    streak.leak();
    streak.clear();
    expect(honorProgress(streak.best, 1, false)).toBe(1);
    streak.reset();
    expect(honorProgress(streak.best, 1, true)).toBe(0);
  });

  it('keeps both rewards clear of plot centres', () => {
    expect(Object.keys(HONORS)).toEqual(['l1c', 'i09']);
    for (const map of [orchard, keep]) {
      for (const [art, x, y, size] of HONORS[map.id]) {
        for (const [px, py] of map.plots) {
          expect(Math.hypot(x + (art === 'pennant' ? 0.24 : 0) * size - px, y - size * (art === 'pennant' ? 0.46 : 0.29) - py)).toBeGreaterThan(size * 0.45);
        }
      }
    }
  });
});
