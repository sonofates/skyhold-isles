import { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { EMBER_CAP, mixColour, PLUME_CAP, plumeAlpha, SMOKE_PALE, SmokePlume } from '../../src/render2d/fx/smokePlume.ts';

describe('smoke plume', () => {
  it('fades in, holds, thins out', () => {
    expect(plumeAlpha(0)).toBe(0);
    expect(plumeAlpha(0.075)).toBeCloseTo(0.5);
    expect(plumeAlpha(0.3)).toBe(1);
    expect(plumeAlpha(0.725)).toBeCloseTo(0.5);
    expect(plumeAlpha(1)).toBe(0);
    expect(plumeAlpha(Number.NaN)).toBe(0);
  });

  it('mixes colours per channel and clamps', () => {
    expect(mixColour(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(mixColour(0x102030, 0x405060, 0)).toBe(0x102030);
    expect(mixColour(0x102030, 0x405060, 2)).toBe(0x405060);
    expect(mixColour(0xff0000, 0x0000ff, 1)).toBe(0x0000ff);
  });

  it('pools a fixed set of Graphics; a full pool reuses the oldest, nothing new is created', () => {
    const parent = new Container();
    const plume = new SmokePlume(parent);
    const children = plume.root.children.length;
    expect(children).toBe(PLUME_CAP.high + EMBER_CAP);
    for (let i = 0; i < 100; i++) plume.spawn(i % 5 === 0, 10, 10, 12, 5, -20, 2.5, 0x57504b);
    plume.update(0.016);
    expect(plume.root.children.length).toBe(children);
    expect(plume.alive).toBe(PLUME_CAP.high);
  });

  it('puffs rise, lift toward pale, and are gone after their life; paused holds still', () => {
    const plume = new SmokePlume(new Container());
    plume.spawn(false, 100, 200, 14, 6, -30, 2, 0x57504b);
    const g = plume.root.children[0];
    plume.update(0);
    expect(g.y).toBe(200);
    plume.update(1);
    expect(g.y).toBeLessThan(200);
    expect(g.x).toBeGreaterThan(100);
    expect(g.tint).not.toBe(0x57504b);
    expect(((g.tint >> 16) & 255) > 0x57).toBe(true);
    expect(((g.tint >> 16) & 255) <= ((SMOKE_PALE >> 16) & 255)).toBe(true);
    plume.update(1.1);
    expect(g.visible).toBe(false);
    expect(plume.alive).toBe(0);
  });

  it('low tier caps the puffs alive; clear hides all', () => {
    const plume = new SmokePlume(new Container());
    plume.setTier('low');
    for (let i = 0; i < 40; i++) plume.spawn(false, 0, 0, 10, 0, -20, 3, 0x888888);
    plume.update(0.01);
    expect(plume.alive).toBe(PLUME_CAP.low);
    expect(plume.root.children.filter((c) => c.visible).length).toBe(PLUME_CAP.low);
    plume.clear();
    expect(plume.root.children.some((c) => c.visible)).toBe(false);
  });
});
