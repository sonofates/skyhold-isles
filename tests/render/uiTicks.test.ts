import { describe, expect, it, vi } from 'vitest';
import { SoundManager } from '../../src/audio/soundManager.ts';
import { UiTickWatch } from '../../src/render2d/fx/uiTicks.ts';

describe('battle UI ticks (fx/uiTicks.ts)', () => {
  it('stays quiet on the first frame and reports pause, resume, speed and ring opens', () => {
    const w = new UiTickWatch();
    expect(w.observe(false, 1, -1, true)).toBeNull();
    expect(w.observe(false, 1, -1, true)).toBeNull();
    expect(w.observe(false, 2, -1, true)).toBe('speed');
    expect(w.observe(true, 2, -1, true)).toBe('pause');
    expect(w.observe(false, 2, -1, true)).toBe('resume');
    expect(w.observe(false, 2, 4, true)).toBe('open');
    expect(w.observe(false, 2, 4, true)).toBeNull();
    // Ring moved straight to another plot: another tick. Closing is silent.
    expect(w.observe(false, 2, 7, true)).toBe('open');
    expect(w.observe(false, 2, -1, true)).toBeNull();
    expect(w.count).toBe(5);
  });

  it('voices one tick per frame, pause first', () => {
    const w = new UiTickWatch();
    w.observe(false, 1, -1, true);
    expect(w.observe(true, 3, 2, true)).toBe('pause');
    expect(w.observe(true, 3, 2, true)).toBeNull();
  });

  it('records but never voices changes while not live, and forgets the old run on reset', () => {
    const w = new UiTickWatch();
    w.observe(false, 1, -1, true);
    expect(w.observe(true, 1, -1, false)).toBeNull();
    expect(w.observe(true, 1, -1, true)).toBeNull();
    w.reset();
    expect(w.observe(false, 3, 5, true)).toBeNull();
    expect(w.count).toBe(0);
  });

  it('the sound manager accepts every tick kind without an audio context', () => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const spy = vi.spyOn(sound, 'playUiTick');
    for (const k of ['pause', 'resume', 'speed', 'open'] as const) sound.playUiTick(k, 3);
    sound.playOrder();
    expect(spy).toHaveBeenCalledTimes(4);
    sound.dispose();
  });
});
