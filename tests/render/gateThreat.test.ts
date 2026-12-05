import { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { GATE_QUIET_SEC, gateMouth, GateRing, GateWatch, threatTarget } from '../../src/render2d/fx/gateThreat.ts';

const DT = 1 / 60;

function run(w: GateWatch, sec: number, near: number, active = true, calm = false): number {
  let bells = 0;
  for (let t = 0; t < sec; t += DT) if (w.observe(DT, near, active, calm)) bells++;
  return bells;
}

describe('gate under threat', () => {
  it('one foe at the gate reads clearly, a crowd a little more, capped', () => {
    expect(threatTarget(0)).toBe(0);
    expect(threatTarget(1)).toBeCloseTo(0.7);
    expect(threatTarget(3)).toBeCloseTo(0.9);
    expect(threatTarget(40)).toBe(1);
    expect(threatTarget(Number.NaN)).toBe(0);
  });

  it('eases up fast, fades out slower, and pulses', () => {
    const w = new GateWatch();
    run(w, 0.5, 1);
    expect(w.level).toBeCloseTo(0.7);
    const scales = new Set<number>();
    for (let i = 0; i < 40; i++) {
      w.observe(DT, 1, true, false);
      scales.add(Math.round(w.look(false).scale * 100));
    }
    expect(scales.size).toBeGreaterThan(5);
    run(w, 0.1, 0);
    expect(w.level).toBeGreaterThan(0.4);
    run(w, 1, 0);
    expect(w.level).toBe(0);
    expect(w.look(false).alpha).toBe(0);
  });

  it('rings the bell when a threat starts after a quiet spell, not on every new foe', () => {
    const w = new GateWatch();
    // The first threat of a run rings.
    expect(run(w, 1, 1)).toBe(1);
    // Gone and back within the quiet window: no bell.
    run(w, 2, 0);
    expect(run(w, 1, 2)).toBe(0);
    // A long quiet spell: rings again.
    run(w, GATE_QUIET_SEC + 0.5, 0);
    expect(run(w, 1, 1)).toBe(1);
    expect(w.bells).toBe(2);
  });

  it('paused holds still and builds no quiet time; inactive shows nothing and never rings', () => {
    const w = new GateWatch();
    run(w, 1, 1);
    run(w, 3, 0);
    for (let i = 0; i < 1000; i++) w.observe(0, 0, true, false);
    expect(run(w, 0.5, 1)).toBe(0);
    const off = new GateWatch();
    expect(run(off, 2, 5, false)).toBe(0);
    expect(off.level).toBe(0);
  });

  it('reduced motion: steady ring, no pulse', () => {
    const w = new GateWatch();
    run(w, 1, 1, true, true);
    const a = w.look(true);
    expect(a.scale).toBe(1);
    const alpha = a.alpha;
    run(w, 0.3, 1, true, true);
    expect(w.look(true).alpha).toBeCloseTo(alpha);
    expect(w.phase).toBe(0);
  });

  it('the ring sits on the road outside the arch (along the gate facing)', () => {
    expect(gateMouth(100, 100, 'W', 30).x).toBeLessThan(100);
    expect(gateMouth(100, 100, 'E', 30).x).toBeGreaterThan(100);
    expect(gateMouth(100, 100, 'S', 30).y).toBeGreaterThan(100);
    expect(gateMouth(100, 100, 'N', 30).y).toBeLessThan(100);
    const c = gateMouth(100, 100, null, 30);
    expect([c.x, c.y]).toEqual([100, 100]);
  });

  it('the ring hides at ~0 alpha and is one pooled Graphics', () => {
    const parent = new Container();
    const ring = new GateRing(parent);
    expect(parent.children.length).toBe(1);
    ring.set(10, 20, 30, 1, 0.5);
    expect(ring.g.visible).toBe(true);
    expect(ring.g.x).toBe(10);
    ring.set(10, 20, 30, 1, 0);
    expect(ring.g.visible).toBe(false);
    expect(parent.children.length).toBe(1);
  });
});
