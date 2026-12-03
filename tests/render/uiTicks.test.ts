import { describe, expect, it, vi } from 'vitest';
import { SoundManager } from '../../src/audio/soundManager.ts';
import { DENY_WIGGLE_S, denyWiggle, HERO_SELECT_KEY, UiTickWatch } from '../../src/render2d/fx/uiTicks.ts';
import { cueNope, cueReady, uiCues } from '../../src/render2d/fx/uiCue.ts';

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

  it('selecting the hero ticks like a ring opening; a ring opened from it ticks again', () => {
    const w = new UiTickWatch();
    w.observe(false, 1, -1, true);
    expect(w.observe(false, 1, HERO_SELECT_KEY, true)).toBe('open');
    expect(w.observe(false, 1, HERO_SELECT_KEY, true)).toBeNull();
    expect(w.observe(false, 1, 2, true)).toBe('open');
    expect(w.observe(false, 1, -1, true)).toBeNull();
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

  it('voices ring previews and refused taps from the ring counters; a refusal outranks speed', () => {
    const w = new UiTickWatch();
    w.observe(false, 1, 3, true, 5, 2);
    expect(w.observe(false, 1, 3, true, 6, 2)).toBe('select');
    expect(w.observe(false, 1, 3, true, 6, 3)).toBe('deny');
    expect(w.observe(false, 2, 3, true, 6, 4)).toBe('deny');
    expect(w.observe(false, 2, 3, true, 6, 4)).toBeNull();
  });

  it('turns the DOM UI "nope" and "ready-pop" counters into deny / ready ticks', () => {
    const w = new UiTickWatch();
    const base = uiCues.nope;
    const baseReady = uiCues.ready;
    const look = () => w.observe(false, 1, -1, true, 0, uiCues.nope, uiCues.ready);
    look();
    cueReady();
    expect(look()).toBe('ready');
    cueNope();
    cueReady();
    expect(look()).toBe('deny');
    expect(look()).toBeNull();
    expect(uiCues.nope - base).toBe(1);
    expect(uiCues.ready - baseReady).toBe(2);
  });

  it('the refused token shakes three damped swings within the window, never with Reduced motion', () => {
    expect(denyWiggle(-0.01, false)).toBe(0);
    expect(denyWiggle(DENY_WIGGLE_S, false)).toBe(0);
    expect(denyWiggle(0.05, true)).toBe(0);
    let peak = 0;
    let flips = 0;
    let prev = 0;
    for (let t = 0; t < DENY_WIGGLE_S; t += 1 / 240) {
      const v = denyWiggle(t, false);
      peak = Math.max(peak, Math.abs(v));
      if (prev !== 0 && Math.sign(v) !== Math.sign(prev) && v !== 0) flips++;
      prev = v;
    }
    expect(peak).toBeGreaterThan(0.08);
    expect(peak).toBeLessThanOrEqual(0.16);
    expect(flips).toBeGreaterThanOrEqual(4);
    expect(Math.abs(denyWiggle(DENY_WIGGLE_S * 0.9, false))).toBeLessThan(0.01);
  });

  it('the sound manager accepts every tick kind without an audio context', () => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const spy = vi.spyOn(sound, 'playUiTick');
    for (const k of ['pause', 'resume', 'speed', 'open', 'select', 'deny', 'ready'] as const) sound.playUiTick(k, 3);
    sound.playOrder();
    expect(spy).toHaveBeenCalledTimes(7);
    // The tier-IV gong (game2d specFlourish) and the shield tunk are safe without a context too.
    expect(() => {
      sound.playSpecUnlock();
      sound.playShieldAbsorb();
    }).not.toThrow();
    sound.dispose();
  });
});
