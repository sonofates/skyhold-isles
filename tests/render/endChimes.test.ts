import { describe, expect, it, vi } from 'vitest';
import { SoundManager } from '../../src/audio/soundManager.ts';
import { END_LEVEL_UP, EndChimes } from '../../src/render2d/fx/endChimes.ts';

describe('end-board bells (fx/endChimes.ts)', () => {
  it('rings each star once, in order, then the level-up once', () => {
    const c = new EndChimes();
    const seq = [
      [0, false], [1, false], [1, false], [2, false], [3, false], [3, false], [3, true], [3, true],
    ] as const;
    expect(seq.map(([s, l]) => c.observe(s, l))).toEqual([-1, 0, -1, 1, 2, -1, END_LEVEL_UP, -1]);
    expect(c.count).toBe(4);
  });

  it('spreads stars that landed in the same frame over the next frames, level-up after them', () => {
    const c = new EndChimes();
    expect([c.observe(3, true), c.observe(3, true), c.observe(3, true), c.observe(3, true), c.observe(3, true)])
      .toEqual([0, 1, 2, END_LEVEL_UP, -1]);
  });

  it('re-arms when the board closes (a retry shows it again)', () => {
    const c = new EndChimes();
    c.observe(1, false);
    expect(c.observe(0, false)).toBe(-1);
    expect(c.observe(1, false)).toBe(0);
  });

  it('the level-up fanfare plays without an audio context', () => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const spy = vi.spyOn(sound, 'playHeroLevelUp');
    sound.playHeroLevelUp();
    expect(spy).toHaveBeenCalledOnce();
    sound.dispose();
  });
});
