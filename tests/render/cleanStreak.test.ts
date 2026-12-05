import { describe, expect, it } from 'vitest';
import { CLEAN_STREAK_SHOW, CleanStreak } from '../../src/render2d/fx/cleanStreak.ts';
import { EN } from '../../src/i18n/en.ts';
import { TR } from '../../src/i18n/tr.ts';

describe('leak-free wave streak (fx/cleanStreak.ts)', () => {
  it('counts clean clears, breaks on any leak since the last clear, keeps the best', () => {
    const c = new CleanStreak();
    expect([c.clear(), c.clear(), c.clear()]).toEqual([1, 2, 3]);
    c.leak();
    c.leak();
    expect(c.clear()).toBe(0);
    expect(c.clear()).toBe(1);
    expect(c.best).toBe(3);
    c.reset();
    expect(c.streak).toBe(0);
    expect(c.best).toBe(0);
  });

  it('shows from the third clean wave; the line is translated in both languages', () => {
    expect(CLEAN_STREAK_SHOW).toBe(3);
    expect(EN['feel.cleanStreak']).toContain('{n}');
    expect(TR['feel.cleanStreak']).toContain('{n}');
  });
});
