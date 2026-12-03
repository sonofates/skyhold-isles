import { describe, expect, it } from 'vitest';
import { BOSS_TRACK_MAX } from '../../src/render2d/fx/bossBar.ts';
import { BossSteps, STEP_BUSY_LOAD, STEP_JUMP, STEP_SLOTS, stepLength, stepPuffs, walksWithFootfalls } from '../../src/render2d/fx/bossSteps.ts';

/** Walk `uid` from `from` to `to` road units in frames of `per` units; collect the footfalls. */
function walk(s: BossSteps, uid: number, from: number, to: number, per: number, radius = 0.9): number[] {
  const out: number[] = [];
  for (let d = from; d <= to + 1e-9; d += per) {
    s.begin();
    const f = s.advance(uid, d, radius);
    s.end();
    if (f !== 0) out.push(f);
  }
  return out;
}

describe('boss footfalls (fx/bossSteps)', () => {
  it('paces one footfall per stride of road walked, alternating feet', () => {
    const s = new BossSteps();
    const len = stepLength(0.9);
    // 0.95 u/s at 60 fps over 10 s of road.
    const feet = walk(s, 7, 0, 9.5, 0.95 / 60);
    expect(feet.length).toBe(Math.floor(9.5 / len));
    for (let i = 0; i < feet.length; i++) expect(feet[i]).toBe(i % 2 === 0 ? 1 : 2);
    expect(s.steps).toBe(feet.length);
  });

  it('a big boss steps every ~0.5–0.8 s at its walking speed (radius 0.75–0.95, speed 0.9–1.15)', () => {
    for (const [radius, speed] of [[0.95, 0.9], [0.75, 1.05], [0.78, 1.15], [0.86, 1.0]] as const) {
      const sec = stepLength(radius) / speed;
      expect(sec).toBeGreaterThan(0.45);
      expect(sec).toBeLessThan(0.8);
    }
  });

  it('takes no steps while it stands still (held, stunned, frozen, paused)', () => {
    const s = new BossSteps();
    walk(s, 3, 0, 1, 0.02);
    const before = s.steps;
    for (let i = 0; i < 600; i++) {
      s.begin();
      expect(s.advance(3, 1, 0.9)).toBe(0);
      s.end();
    }
    expect(s.steps).toBe(before);
  });

  it('the first sight and a jump along the road re-sync without a step', () => {
    const s = new BossSteps();
    s.begin();
    expect(s.advance(1, 40, 0.9)).toBe(0);
    s.end();
    s.begin();
    expect(s.advance(1, 40 + STEP_JUMP + 0.1, 0.9)).toBe(0);
    s.end();
    expect(s.steps).toBe(0);
  });

  it('a long 3x frame stamps at most one footfall', () => {
    const s = new BossSteps();
    s.begin();
    s.advance(2, 0, 0.5);
    s.end();
    s.begin();
    expect(s.advance(2, stepLength(0.5) * 2.4, 0.5)).toBe(1);
    s.end();
    // The carry-over is capped at half a stride: the next step needs at least half a stride more.
    s.begin();
    expect(s.advance(2, stepLength(0.5) * 2.4 + 0.01, 0.5)).toBe(0);
    s.end();
  });

  it('frees a slot when its boss leaves; more bosses than slots are simply not paced', () => {
    expect(STEP_SLOTS).toBe(BOSS_TRACK_MAX);
    const s = new BossSteps();
    s.begin();
    for (let u = 0; u < STEP_SLOTS + 2; u++) s.advance(100 + u, 0, 0.9);
    s.end();
    expect(s.tracked).toBe(STEP_SLOTS);
    s.begin();
    s.advance(100, 0.1, 0.9);
    s.end();
    expect(s.tracked).toBe(1);
    s.reset();
    expect(s.tracked).toBe(0);
    expect(s.steps).toBe(0);
  });

  it('walks on foot: ground bosses only, not burrowed, not the ones with their own trail', () => {
    expect(walksWithFootfalls('eclipse_sovereign', false, false)).toBe(true);
    expect(walksWithFootfalls('tempest', false, false)).toBe(true);
    expect(walksWithFootfalls('boss', true, false)).toBe(false);
    expect(walksWithFootfalls('boss', false, true)).toBe(false);
    expect(walksWithFootfalls('glacier_warden', false, false)).toBe(false);
    expect(walksWithFootfalls('dune_wyrm', false, false)).toBe(false);
  });

  it('dust per footfall: none on low, one with reduced motion or a busy field, two otherwise', () => {
    expect(stepPuffs('low', false, 0)).toBe(0);
    expect(stepPuffs('low', true, 1)).toBe(0);
    expect(stepPuffs('high', false, 0)).toBe(2);
    expect(stepPuffs('med', false, STEP_BUSY_LOAD - 0.01)).toBe(2);
    expect(stepPuffs('med', false, STEP_BUSY_LOAD)).toBe(1);
    expect(stepPuffs('high', true, 0)).toBe(1);
  });
});
