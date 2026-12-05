import { describe, expect, it } from 'vitest';
import { CastleSmoke, castleVents, SMOKE_RATES, smokeStage, type SmokeEmit } from '../../src/render2d/fx/castleSmoke.ts';

function collect(): { emit: SmokeEmit; puffs: number[][]; embers: number[][] } {
  const puffs: number[][] = [];
  const embers: number[][] = [];
  return {
    puffs,
    embers,
    emit: (ember, x, y, size, vx, vy, life, tint) => (ember ? embers : puffs).push([x, y, size, vx, vy, life, tint]),
  };
}

const half = (): number => 0.5;
const VENTS = castleVents(500, 400, [440, 300, 150, 170], 'W');

describe('castle smoke', () => {
  it('whole castle never smokes; hurt at half, burning in the low band', () => {
    expect(smokeStage(20, 20)).toBe(0);
    expect(smokeStage(11, 20)).toBe(0);
    expect(smokeStage(10, 20)).toBe(1);
    expect(smokeStage(6, 20)).toBe(1);
    expect(smokeStage(5, 20)).toBe(2);
    expect(smokeStage(1, 20)).toBe(2);
    expect(smokeStage(0, 20)).toBe(0);
    // A one-life run starts whole: no smoke before a foe got in.
    expect(smokeStage(1, 1)).toBe(0);
    expect(smokeStage(3, 3)).toBe(0);
    expect(smokeStage(2, 3)).toBe(2);
    expect(smokeStage(Number.NaN, 20)).toBe(0);
  });

  it('vents sit on the painted gatehouse, roof away from the road mouth', () => {
    const [w0, w1] = castleVents(0, 0, [100, 200, 100, 100], 'W');
    const [e0, e1] = castleVents(0, 0, [100, 200, 100, 100], 'E');
    expect(w0.x).toBeGreaterThan(150);
    expect(e0.x).toBeLessThan(150);
    expect(w1.x).toBeLessThan(150);
    expect(e1.x).toBeGreaterThan(150);
    for (const f of ['W', 'E', 'S', 'N'] as const) {
      for (const v of castleVents(0, 0, [100, 200, 100, 100], f)) {
        expect(v.x).toBeGreaterThanOrEqual(100);
        expect(v.x).toBeLessThanOrEqual(200);
        expect(v.y).toBeGreaterThanOrEqual(200);
        expect(v.y).toBeLessThanOrEqual(300);
      }
    }
    // No front sprite: above the goal point.
    const [g0, g1] = castleVents(500, 400, null, null);
    expect(g0.y).toBeLessThan(400);
    expect(g1.y).toBeLessThan(400);
    expect(castleVents(500, 400, [1, 2, 0, 5], 'W')[0].y).toBeLessThan(400);
  });

  it('emits at the tier rate, only while hurt, and only the low band adds a plume and embers', () => {
    const s = new CastleSmoke();
    const c = collect();
    for (let i = 0; i < 600; i++) s.update(1 / 60, 0, VENTS, false, half, c.emit);
    expect(c.puffs.length + c.embers.length).toBe(0);
    for (let i = 0; i < 600; i++) s.update(1 / 60, 1, VENTS, false, half, c.emit);
    // 10 s at 1.6/s (+ the head start).
    expect(c.puffs.length).toBeGreaterThanOrEqual(16);
    expect(c.puffs.length).toBeLessThanOrEqual(17);
    expect(c.embers.length).toBe(0);
    expect(c.puffs.every((p) => p[0] === VENTS[0].x + 0)).toBe(true);
    const grey = c.puffs[0][6];
    c.puffs.length = 0;
    for (let i = 0; i < 600; i++) s.update(1 / 60, 2, VENTS, false, half, c.emit);
    const [main, side, ember] = SMOKE_RATES.high[1];
    expect(c.puffs.length).toBeGreaterThanOrEqual(Math.floor((main + side) * 10));
    expect(c.puffs.length).toBeLessThanOrEqual(Math.ceil((main + side) * 10) + 2);
    expect(c.embers.length).toBeGreaterThanOrEqual(Math.floor(ember * 10) - 1);
    expect(c.puffs.some((p) => p[0] === VENTS[1].x)).toBe(true);
    // Darker smoke while burning; every puff rises.
    expect(c.puffs[0][6]).toBeLessThan(grey);
    expect(c.puffs.every((p) => p[4] < 0)).toBe(true);
    expect(s.stage).toBe(2);
  });

  it('paused (dt 0) emits nothing; a long frame emits at most two per vent', () => {
    const s = new CastleSmoke();
    const c = collect();
    for (let i = 0; i < 100; i++) s.update(0, 2, VENTS, false, half, c.emit);
    expect(c.puffs.length + c.embers.length).toBe(0);
    s.update(5, 2, VENTS, false, half, c.emit);
    expect(c.puffs.length).toBeLessThanOrEqual(4);
    expect(c.embers.length).toBeLessThanOrEqual(2);
  });

  it('low tier keeps a thinner plume without embers; reduced motion drops embers and rises slower', () => {
    const low = new CastleSmoke();
    low.setTier('low');
    const c = collect();
    for (let i = 0; i < 600; i++) low.update(1 / 60, 2, VENTS, false, half, c.emit);
    expect(c.embers.length).toBe(0);
    expect(c.puffs.length).toBeGreaterThan(0);
    expect(c.puffs.length).toBeLessThan((SMOKE_RATES.high[1][0] + SMOKE_RATES.high[1][1]) * 10);

    const calm = new CastleSmoke();
    const d = collect();
    for (let i = 0; i < 600; i++) calm.update(1 / 60, 2, VENTS, true, half, d.emit);
    expect(d.embers.length).toBe(0);
    const fast = new CastleSmoke();
    const f = collect();
    fast.update(1, 2, VENTS, false, half, f.emit);
    expect(Math.abs(d.puffs[0][4])).toBeLessThan(Math.abs(f.puffs[0][4]));
  });

  it('a whole castle again (life back) stops the plume; reset clears counts', () => {
    const s = new CastleSmoke();
    const c = collect();
    for (let i = 0; i < 120; i++) s.update(1 / 60, 2, VENTS, false, half, c.emit);
    const n = c.puffs.length;
    for (let i = 0; i < 120; i++) s.update(1 / 60, 0, VENTS, false, half, c.emit);
    expect(c.puffs.length).toBe(n);
    s.reset();
    expect(s.emitted).toBe(0);
    expect(s.stage).toBe(0);
  });
});
