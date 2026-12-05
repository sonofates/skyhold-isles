import { describe, expect, it } from 'vitest';
import { LowLivesCue } from '../../src/render2d/fx/lowLivesCue.ts';
import { SoundManager } from '../../src/audio/soundManager.ts';
import type { GameSettings } from '../../src/core/types.ts';

describe('low-lives heartbeat trigger (fx/lowLivesCue.ts)', () => {
  it('fires once, on the frame lives drop into the low band (≤ 25 % of 20 = 5)', () => {
    const c = new LowLivesCue();
    const seq = [20, 20, 12, 7, 6, 5, 5, 4, 3, 3, 1];
    const fired = seq.map((l) => c.observe(l, 20, true));
    expect(fired.filter(Boolean)).toHaveLength(1);
    expect(fired[seq.indexOf(5)]).toBe(true);
    expect(c.fired).toBe(1);
  });

  it('not for a run that starts low, nor while inactive; again after leaving the band', () => {
    const c = new LowLivesCue();
    expect(c.observe(2, 20, true)).toBe(false);
    expect(c.observe(2, 20, true)).toBe(false);
    // A life back (out of the band? 2 → 6 > 5) and down again.
    c.observe(6, 20, true);
    expect(c.observe(4, 20, true)).toBe(true);
    // Inactive (end board) never fires.
    const d = new LowLivesCue();
    d.observe(20, 20, false);
    expect(d.observe(3, 20, false)).toBe(false);
    d.reset();
    expect(d.observe(3, 20, true)).toBe(false);
  });

  it('the cue is safe before audio is unlocked', () => {
    const sm = new SoundManager({ masterVolume: 0.65, muted: false, cameraShake: true, damageNumbers: true, quality: 'high' } as GameSettings);
    expect(() => sm.playLowLives()).not.toThrow();
  });
});
