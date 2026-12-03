import { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { BURN_FLAME_CAP, BurnFlames, FLAMES_PER_FOE, flameStrength, flicker } from '../../src/render2d/fx/burnFlames.ts';

describe('burn flames', () => {
  it('full strength until the last 0.3 s, then shrinking to nothing', () => {
    expect(flameStrength(2)).toBe(1);
    expect(flameStrength(0.3)).toBe(1);
    expect(flameStrength(0.15)).toBeCloseTo(0.5);
    expect(flameStrength(0)).toBe(0);
    expect(flameStrength(-1)).toBe(0);
    expect(flameStrength(Number.NaN)).toBe(0);
  });

  it('flickers within a small band; calm stands still', () => {
    for (let k = 0; k < 50; k++) {
      const f = flicker(k % 2, k * 0.031, 0.7, false);
      expect(f.sy).toBeGreaterThan(0.75);
      expect(f.sy).toBeLessThan(1.25);
      expect(f.sx).toBeGreaterThan(0.88);
      expect(f.sx).toBeLessThan(1.12);
    }
    const c = { ...flicker(0, 3.3, 1, true) };
    expect(c).toEqual({ sx: 1, sy: 1 });
  });

  it('caps burning foes per tier and hides what it did not place', () => {
    expect(BURN_FLAME_CAP.low).toBeLessThan(BURN_FLAME_CAP.high);
    const parent = new Container();
    const flames = new BurnFlames(parent);
    expect(parent.children.length).toBe(BURN_FLAME_CAP.high * FLAMES_PER_FOE);
    flames.setTier('med');
    flames.begin(0.016);
    let placed = 0;
    for (let i = 0; i < 40 && !flames.full; i++, placed++) flames.place(i * 10, 0, 10, 14, 1, i, false);
    flames.end();
    expect(placed).toBe(BURN_FLAME_CAP.med);
    expect(flames.shown).toBe(BURN_FLAME_CAP.med);
    expect(parent.children.filter((c) => c.visible).length).toBe(BURN_FLAME_CAP.med * FLAMES_PER_FOE);
    // A fading burn draws smaller tongues.
    flames.begin(0.016);
    flames.place(0, 0, 10, 20, 0.5, 0, true);
    flames.end();
    const shown = parent.children.filter((c) => c.visible);
    expect(shown.length).toBe(FLAMES_PER_FOE);
    expect(shown[0].scale.y).toBeCloseTo(10);
    flames.clear();
    expect(parent.children.some((c) => c.visible)).toBe(false);
  });
});
