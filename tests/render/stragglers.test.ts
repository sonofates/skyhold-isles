import { describe, expect, it } from 'vitest';
import { PING_GROW, PING_PERIOD, pingAt, STRAGGLER_HOLD_SEC, STRAGGLER_MAX, STRAGGLER_MIN_PEAK, STRAGGLER_RING, StragglerWatch, waveDoneSpawning } from '../../src/render2d/fx/stragglers.ts';

const DT = 1 / 60;

function run(w: StragglerWatch, sec: number, done: boolean, alive: number, ongoing = true): boolean {
  let out = false;
  for (let t = 0; t < sec; t += DT) out = w.observe(DT, done, alive, ongoing);
  return out;
}

describe('straggler marks (fx/stragglers.ts)', () => {
  it('only after the wave has nothing left to send', () => {
    expect(waveDoneSpawning('clearing')).toBe(true);
    expect(waveDoneSpawning('allSpawned')).toBe(true);
    expect(waveDoneSpawning('spawning')).toBe(false);
    expect(waveDoneSpawning('betweenWaves')).toBe(false);
    expect(waveDoneSpawning('preFirstWave')).toBe(false);
  });

  it('shows the last one or two of a real wave after a short hold', () => {
    const w = new StragglerWatch();
    run(w, 2, false, 12);
    expect(w.peak).toBe(12);
    // Down to two, the wave done: not at once (a melting crowd must not blink marks) ...
    expect(run(w, STRAGGLER_HOLD_SEC * 0.5, true, 2)).toBe(false);
    // ... but once they linger.
    expect(run(w, STRAGGLER_HOLD_SEC, true, 2)).toBe(true);
    expect(run(w, 0.5, true, 1)).toBe(true);
  });

  it('never for more than the cap, an empty road, small waves, or a decided run', () => {
    const w = new StragglerWatch();
    run(w, 1, false, 20);
    expect(run(w, 3, true, STRAGGLER_MAX + 1)).toBe(false);
    expect(run(w, 3, true, 0)).toBe(false);
    expect(run(w, 3, true, 1, false)).toBe(false);
    const small = new StragglerWatch();
    run(small, 1, false, STRAGGLER_MIN_PEAK - 1);
    expect(run(small, 3, true, 1)).toBe(false);
  });

  it('a paused game does not advance the hold, and a new wave starts over', () => {
    const w = new StragglerWatch();
    run(w, 1, false, 10);
    for (let i = 0; i < 600; i++) w.observe(0, true, 1, true);
    expect(w.observe(0, true, 1, true)).toBe(false);
    expect(run(w, STRAGGLER_HOLD_SEC + 0.1, true, 1)).toBe(true);
    w.reset();
    expect(w.peak).toBe(0);
    expect(run(w, 3, true, 1)).toBe(false);
  });

  it('the ping grows from the ring and fades, then rests until the next one', () => {
    const a = pingAt(0.05);
    expect(a.scale).toBeGreaterThan(1);
    expect(a.alpha).toBeGreaterThan(0.7);
    const late = pingAt(0.8);
    expect(late.scale).toBeGreaterThan(2);
    expect(late.scale).toBeLessThanOrEqual(PING_GROW);
    expect(late.alpha).toBeLessThan(0.15);
    expect(pingAt(1.1).alpha).toBe(0);
    expect(pingAt(PING_PERIOD + 0.05).alpha).toBeGreaterThan(0.7);
    expect(pingAt(-0.2).alpha).toBe(0);
    expect(pingAt(Number.NaN).alpha).toBe(0);
  });

  it('the ring is not the elite gold (elite foes wear a gold foot ring)', async () => {
    const fs = await import('node:fs');
    const m = /const GOLD = (0x[0-9a-f]+)/i.exec(fs.readFileSync('src/render2d/enemySpecials.ts', 'utf8'));
    expect(m).not.toBeNull();
    const gold = Number(m![1]);
    const hueDist = (a: number, b: number) => Math.abs((a & 0xff) - (b & 0xff)) + Math.abs(((a >> 8) & 0xff) - ((b >> 8) & 0xff)) + Math.abs(((a >> 16) & 0xff) - ((b >> 16) & 0xff));
    expect(hueDist(STRAGGLER_RING, gold)).toBeGreaterThan(150);
  });

  it('a wave still marching out never marks, whatever is left on the road', () => {
    const w = new StragglerWatch();
    run(w, 1, false, 9);
    expect(run(w, 5, false, 1)).toBe(false);
  });
});
