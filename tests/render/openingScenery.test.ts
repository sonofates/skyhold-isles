import { describe, expect, it } from 'vitest';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { isOpeningIsland, OPENING_SCENERY } from '../../src/render2d/openingScenery.ts';

describe('opening scenery', () => {
  it('dresses only Meadow Crossing and the nine islands of chapter one', () => {
    expect(LEVELS_2D.filter(l => isOpeningIsland(l.id))).toEqual(LEVELS_2D.slice(0, 10));
  });

  it.each(LEVELS_2D.slice(0, 10))('keeps prop feet and centres off build pads and roads on $id', level => {
    const layout = level.layout2d!;
    const [w, h] = layout.imageSize;
    const u = layout.pxPerUnit;
    const props = OPENING_SCENERY[level.id];
    expect(props.length).toBeGreaterThan(0);
    for (const [name, x, y, height] of props) {
      const label = `${name} at ${x},${y}`;
      for (const sample of [y, y - Math.abs(height) / 2]) {
        const px = x - w / 2;
        const py = sample - h / 2;
        // The painted rings are elliptical in map space.
        const pad = Math.min(...layout.plots.map(p => Math.hypot(px - u * p.x, (py - u * p.z) * 1.28)));
        expect(pad, label).toBeGreaterThanOrEqual(layout.plotRadius * u);
        let road = Infinity;
        for (const path of layout.paths) {
          for (let i = 1; i < path.length; i++) {
            const a = path[i - 1];
            const dx = (path[i].x - a.x) * u, dy = (path[i].z - a.z) * u;
            const rx = px - a.x * u, ry = py - a.z * u;
            const t = Math.max(0, Math.min(1, (dx * rx + dy * ry) / (dx * dx + dy * dy || 1)));
            road = Math.min(road, Math.hypot(rx - dx * t, ry - dy * t));
          }
        }
        expect(road, label).toBeGreaterThanOrEqual(32);
      }
    }
  });
});
