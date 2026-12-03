import { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { STARS_PER_FOE, STUN_STAR_CAP, StunStars, starAlpha, starOffset, wantsStars } from '../../src/render2d/fx/stunStars.ts';

describe('stun stars', () => {
  it('only stunned, unfrozen, living, surfaced foes wear stars', () => {
    expect(wantsStars(1, 0, 10, false)).toBe(true);
    expect(wantsStars(0, 0, 10, false)).toBe(false);
    // Frost Lantern: the ice tint already says it.
    expect(wantsStars(1, 2, 10, false)).toBe(false);
    expect(wantsStars(1, 0, 0, false)).toBe(false);
    expect(wantsStars(1, 0, 10, true)).toBe(false);
  });

  it('fades over the last quarter second', () => {
    expect(starAlpha(2)).toBe(1);
    expect(starAlpha(0.25)).toBe(1);
    expect(starAlpha(0.125)).toBeCloseTo(0.5);
    expect(starAlpha(0)).toBe(0);
    expect(starAlpha(Number.NaN)).toBe(0);
  });

  it('orbits a flat ring; calm stands still', () => {
    for (let i = 0; i < STARS_PER_FOE; i++) {
      const o = starOffset(i, 0.37, 1, false);
      expect(Math.hypot(o.x, o.y / 0.38)).toBeCloseTo(1);
    }
    const a = { ...starOffset(0, 0, 0, true) };
    const b = { ...starOffset(0, 9.1, 0, true) };
    expect(b).toEqual(a);
    const c = { ...starOffset(0, 0, 0, false) };
    const d = { ...starOffset(0, 0.2, 0, false) };
    expect(d.x).not.toBeCloseTo(c.x);
  });

  it('caps stunned foes per tier and hides what it did not place', () => {
    expect(STUN_STAR_CAP.low).toBeLessThan(STUN_STAR_CAP.med);
    expect(STUN_STAR_CAP.med).toBeLessThan(STUN_STAR_CAP.high);
    const parent = new Container();
    const stars = new StunStars(parent);
    expect(parent.children.length).toBe(STUN_STAR_CAP.high * STARS_PER_FOE);
    stars.setTier('low');
    stars.begin(0.016);
    let placed = 0;
    for (let i = 0; i < 50 && !stars.full; i++, placed++) stars.place(i * 10, 0, 10, 4, 1, i, false);
    stars.end();
    expect(placed).toBe(STUN_STAR_CAP.low);
    expect(stars.shown).toBe(STUN_STAR_CAP.low);
    expect(parent.children.filter((c) => c.visible).length).toBe(STUN_STAR_CAP.low * STARS_PER_FOE);
    // Next frame: one foe left stunned.
    stars.begin(0.016);
    stars.place(0, 0, 10, 4, 1, 0, true);
    stars.end();
    expect(parent.children.filter((c) => c.visible).length).toBe(STARS_PER_FOE);
    stars.clear();
    expect(parent.children.some((c) => c.visible)).toBe(false);
  });
});
