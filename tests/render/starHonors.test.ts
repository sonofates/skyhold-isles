import { describe, expect, it } from 'vitest';
import type { ProgressData } from '../../src/core/types.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { starWallet } from '../../src/game/progression.ts';
import { bannerPlacement, keepPlacement, starHonors } from '../../src/render2d/starHonors.ts';

describe('lifetime star honours', () => {
  it.each([[0, 0], [34, 0], [35, 1], [59, 1], [60, 2], [89, 2], [90, 3], [165, 3]])('applies the thresholds at %i', (earned, n) => {
    expect(Object.values(starHonors(earned)).filter(Boolean)).toHaveLength(n);
  });

  it('includes past challenge and daily stars without charging or granting anything on refund', () => {
    const progress = {
      bestStars: Array(29).fill(3), challengeClears: [['ironTide']], daily: { total: 2 }, workshop: { treasury: 1 },
    } as unknown as ProgressData;
    const spent = starWallet(progress);
    const before = structuredClone(progress);
    expect(spent.earned).toBe(90);
    expect(spent.available).toBeLessThan(90);
    const earned = starHonors(spent.earned);
    expect(earned.seal).toBe(true);
    expect(progress).toEqual(before);
    progress.workshop = {};
    expect(starWallet(progress).available).toBe(90);
    expect(starHonors(starWallet(progress).earned)).toEqual(earned);
  });

  it('anchors each campaign decoration to the keep and skips unknown art', () => {
    expect(LEVELS_2D).toHaveLength(55);
    expect(keepPlacement('custom')).toBeNull();
    for (const level of LEVELS_2D) {
      const gate = level.layout2d!.gates!.find(g => g.role === 'goal')!;
      const [x, y, w, h] = gate.front!.rect;
      const pos = keepPlacement(level.id, gate)!;
      expect(pos.x).toBeGreaterThan(x);
      expect(pos.x).toBeLessThan(x + w);
      expect(pos.y).toBeGreaterThan(y);
      expect(pos.y).toBeLessThan(y + h);
      expect(pos.depth).toBeGreaterThan(gate.front!.baseY);
      const layout = level.layout2d!;
      for (const roof of [false, true]) {
        const flag = bannerPlacement(layout, pos, roof);
        expect(flag, level.id).not.toBeNull();
        if (!flag) continue;
        const r = layout.plotRadius * layout.pxPerUnit;
        const left = flag.x - flag.size * (flag.flip ? 0.68 : 0.1);
        const top = flag.y - 0.94 * flag.size;
        for (const plot of layout.plots) {
          const px = plot.x * layout.pxPerUnit + layout.imageSize[0] / 2;
          const py = plot.z * layout.pxPerUnit + layout.imageSize[1] / 2;
          const dx = Math.max(0, left - px, px - left - 0.78 * flag.size);
          const dy = Math.max(0, top - py, py - flag.y);
          expect(Math.hypot(dx, dy), level.id).toBeGreaterThan(r);
        }
      }
    }
  });
});
