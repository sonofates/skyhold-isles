import { Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { COIN_MAX, COIN_MAX_LOW, COIN_MIN, COIN_POOL, CoinFlight, coinCount, FLIGHT_SEC, flightAt, STAGGER_SEC } from '../../src/render2d/fx/coinFlight.ts';

const DT = 1 / 60;

function run(f: CoinFlight, sec: number): void {
  for (let t = 0; t < sec; t += DT) f.update(DT);
}

describe('bonus coins to the gold counter (fx/coinFlight.ts)', () => {
  it('sends 3–7 coins by the payout, at most 3 on the low tier, none for nothing', () => {
    expect(coinCount(0, 'high')).toBe(0);
    expect(coinCount(-5, 'high')).toBe(0);
    expect(coinCount(Number.NaN, 'high')).toBe(0);
    expect(coinCount(5, 'high')).toBe(COIN_MIN);
    expect(coinCount(30, 'medium')).toBe(COIN_MIN + 2);
    expect(coinCount(10_000, 'high')).toBe(COIN_MAX);
    expect(coinCount(10_000, 'low')).toBe(COIN_MAX_LOW);
    for (let g = 1; g < 400; g += 7) {
      expect(coinCount(g + 12, 'high')).toBeGreaterThanOrEqual(coinCount(g, 'high'));
    }
  });

  it('flies from the horn into the counter on an arc above both', () => {
    const p0 = flightAt(0, 0, 100, 500, 40, 600, 60);
    expect(p0.x).toBeCloseTo(100);
    expect(p0.y).toBeCloseTo(500);
    const p1 = flightAt(1, 0, 100, 500, 40, 600, 60);
    expect(p1.x).toBeCloseTo(40);
    expect(p1.y).toBeCloseTo(600);
    expect(p1.alpha).toBe(0);
    let top = Infinity;
    for (let k = 0; k <= 1; k += 0.05) top = Math.min(top, flightAt(k, 0, 100, 500, 40, 600, 60).y);
    expect(top).toBeLessThan(500);
    // Clamped outside 0..1.
    expect(flightAt(-1, 0, 100, 500, 40, 600, 60).y).toBeCloseTo(500);
    expect(flightAt(2, 0, 100, 500, 40, 600, 60).x).toBeCloseTo(40);
  });

  it('fans the coins out to alternate sides mid-flight', () => {
    const a = flightAt(0.3, 1, 300, 300, 300, 600, 60).x;
    const b = flightAt(0.3, 2, 300, 300, 300, 600, 60).x;
    const c = flightAt(0.3, 0, 300, 300, 300, 600, 60).x;
    expect(a).toBeLessThan(c);
    expect(b).toBeGreaterThan(c);
  });

  it('lands every coin once, staggered, and bumps per landing in order', () => {
    const f = new CoinFlight(Texture.WHITE);
    const order: number[] = [];
    f.onLand = (i) => order.push(i);
    f.setSize(24);
    f.setTarget(40, 600);
    const n = f.launch(30, 100, 500);
    expect(n).toBe(coinCount(30, 'high'));
    expect(f.active).toBe(n);
    run(f, FLIGHT_SEC * 0.5);
    expect(order.length).toBe(0);
    run(f, FLIGHT_SEC + STAGGER_SEC * n + 0.1);
    expect(f.active).toBe(0);
    expect(f.landed).toBe(n);
    expect(order).toEqual([...Array(n).keys()]);
  });

  it('waits in the air while paused (dt 0) and the pool caps overlapping payouts', () => {
    const f = new CoinFlight(Texture.WHITE);
    let landed = 0;
    f.onLand = () => landed++;
    f.setTarget(0, 0);
    let sent = 0;
    for (let i = 0; i < 5; i++) sent += f.launch(500, 100, 100);
    expect(sent).toBe(COIN_POOL);
    for (let i = 0; i < 300; i++) f.update(0);
    expect(landed).toBe(0);
    run(f, 3);
    expect(landed).toBe(COIN_POOL);
    // Free again.
    expect(f.launch(500, 100, 100)).toBe(COIN_MAX);
  });

  it('low tier sends fewer; clear() drops coins without landings', () => {
    const f = new CoinFlight(Texture.WHITE);
    f.setTier('low');
    let landed = 0;
    f.onLand = () => landed++;
    expect(f.launch(500, 0, 0)).toBe(COIN_MAX_LOW);
    run(f, 0.2);
    f.clear();
    run(f, 2);
    expect(landed).toBe(0);
    expect(f.active).toBe(0);
    expect(f.root.children.every((c) => !c.visible)).toBe(true);
  });
});
