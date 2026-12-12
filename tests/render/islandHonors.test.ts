import { describe, expect, it } from 'vitest';
import { CleanStreak } from '../../src/render2d/fx/cleanStreak.ts';
import { Container, Texture } from 'pixi.js';
import type { LoadedArt } from '../../src/render2d/assets2d.ts';
import type { ProcTextures } from '../../src/render2d/procTextures.ts';
import { HONORS, IslandHonors, honorProgress } from '../../src/render2d/islandHonors.ts';
import orchard from '../../src/data/levels2d/l1c.json';
import keep from '../../src/data/levels2d/i09.json';

describe('island honours', () => {
  it('needs three consecutive clears, persists after a later leak and resets on restart', () => {
    const streak = new CleanStreak();
    streak.clear();
    streak.clear();
    streak.leak();
    streak.clear();
    streak.clear();
    streak.clear();
    expect(honorProgress(streak.best, 1, false)).toBe(0);
    streak.clear();
    expect(honorProgress(streak.best, 0, true)).toBe(1);
    expect(honorProgress(streak.best, 0.2, false)).toBeLessThan(1);
    streak.leak();
    streak.clear();
    expect(honorProgress(streak.best, 1, false)).toBe(1);
    streak.reset();
    expect(honorProgress(streak.best, 1, true)).toBe(0);
  });

  it('keeps both rewards clear of plot centres', () => {
    expect(Object.keys(HONORS)).toEqual(['l1c', 'i09']);
    for (const map of [orchard, keep]) {
      for (const [art, x, y, size] of HONORS[map.id]) {
        for (const [px, py] of map.plots) {
          expect(Math.hypot(x + (art === 'pennant' ? 0.24 : 0) * size - px, y - size * (art === 'pennant' ? 0.46 : 0.29) - py)).toBeGreaterThan(size * 0.45);
        }
      }
    }
  });
});

describe.each(['i25', 'i26', 'i27'])('%s landmark', id => {
  function fixture() {
    const ground = new Container();
    const tex = { orb: Texture.WHITE, star: Texture.WHITE, beam: Texture.WHITE, wring: Texture.WHITE };
    const honors = new IslandHonors(ground, id, {} as LoadedArt, tex as ProcTextures);
    return { ground, honors, root: ground.children[0] as Container };
  }

  it('earns a single non-interactive decoration, pauses, holds through leaks and reuses it after restart', () => {
    const { ground, honors, root } = fixture();
    const streak = new CleanStreak();
    const wave = () => { streak.clear(); honors.update(streak.best, 0.1, false); };
    wave(); wave();
    streak.leak();
    wave(); wave(); wave();
    expect(root.children).toHaveLength(0);
    expect(root.visible).toBe(false);
    wave();
    expect(root.visible).toBe(true);
    expect(root.eventMode).toBe('none');
    expect(root.interactiveChildren).toBe(false);
    expect(honors.debug().count).toBeGreaterThan(0);
    expect(honors.debug().progress).toBeLessThan(1);
    const paused = honors.debug();
    honors.update(streak.best, 0, false);
    expect(honors.debug()).toEqual(paused);
    const children = [...root.children];
    honors.update(streak.best, 2, false);
    streak.leak();
    wave(); wave(); wave(); wave(); wave();
    expect(honors.debug().progress).toBe(1);
    honors.reset();
    expect(honors.debug()).toEqual({ count: 0, progress: 0 });
    honors.update(3, 0.1, false);
    expect(honors.debug()).toEqual(paused);
    expect(root.children).toHaveLength(children.length);
    children.forEach((child, i) => expect(root.children[i]).toBe(child));
    ground.destroy({ children: true });
  });

  it('skips to the same final pose on low quality and reduced motion, including a mid-animation toggle', () => {
    const { ground, honors, root } = fixture();
    const pose = () => root.children.flatMap(child => [child, ...child.children])
      .map(c => [c.visible, c.alpha, c.x, c.y, c.scale.x, c.scale.y]);
    honors.update(3, 2, false);
    const settled = pose();
    for (const calm of [true, false]) {
      honors.reset();
      honors.update(3, 0.35, false);
      expect(pose()).not.toEqual(settled);
      honors.update(3, 0, calm, !calm);
      expect(honors.debug().progress).toBe(1);
      expect(pose()).toEqual(settled);
    }
    ground.destroy({ children: true });
  });
});
