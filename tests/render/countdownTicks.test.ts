import { describe, expect, it } from 'vitest';
import { COUNT_MIN_SEC, CountdownTicks } from '../../src/render2d/fx/countdownTicks.ts';

/** Run a countdown of `len` s down to 0 in frames of `dt`; collect the ticks. */
function run(c: CountdownTicks, len: number, dt: number, live = true, from = len): number[] {
  const out: number[] = [];
  for (let t = from; t > 0; t -= dt) {
    const n = c.observe(t, len, live);
    if (n) out.push(n);
  }
  c.observe(0, 0, live);
  return out;
}

describe('countdown ticks (fx/countdownTicks)', () => {
  it('ticks 3, 2, 1 at the end of the 12 s countdown, at any frame rate / speed', () => {
    for (const dt of [1 / 60, 1 / 30, 0.1, 0.3]) {
      const c = new CountdownTicks();
      expect(run(c, 12, dt)).toEqual([3, 2, 1]);
      expect(c.fired).toBe(3);
    }
  });

  it('every countdown of the island ticks again', () => {
    const c = new CountdownTicks();
    expect(run(c, 12, 1 / 60)).toEqual([3, 2, 1]);
    expect(run(c, 12, 1 / 60)).toEqual([3, 2, 1]);
    expect(c.fired).toBe(6);
  });

  it('the short auto-wave gap and anything under COUNT_MIN_SEC stay silent', () => {
    const c = new CountdownTicks();
    expect(run(c, 0.75, 1 / 60)).toEqual([]);
    expect(run(c, COUNT_MIN_SEC - 0.5, 1 / 60)).toEqual([]);
    expect(run(c, COUNT_MIN_SEC, 1 / 60)).toEqual([3, 2, 1]);
  });

  it('joining mid-count never ticks out of turn; a call-early cuts it off', () => {
    const c = new CountdownTicks();
    // First frame already at 1.6 s (the HUD shows "2"; a reload / scene start): no "2", but the
    // "1" follows it.
    expect(run(c, 12, 1 / 60, true, 1.6)).toEqual([1]);
    // Called early at 5 s: the countdown drops to 0, nothing ticks.
    const d = new CountdownTicks();
    for (let t = 12; t > 5; t -= 1 / 60) expect(d.observe(t, 12, true)).toBe(0);
    expect(d.observe(0, 0, true)).toBe(0);
    expect(d.fired).toBe(0);
  });

  it('silent while not live (paused / bench), and resets', () => {
    const c = new CountdownTicks();
    expect(run(c, 12, 1 / 60, false)).toEqual([]);
    run(c, 12, 1 / 60);
    c.reset();
    expect(c.fired).toBe(0);
  });
});
