import { describe, expect, it } from 'vitest';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { coveredPlotIndices, fullBleedFitItems, hardOverlaps, hardShapes } from '../../src/render2d/fullBleed.ts';
import { dockPieces, hudDock } from '../../src/render2d/hudDock.ts';
import { KIT_PLAQUE_SLOTS, NO_INSETS } from '../../src/render2d/uiLayout.ts';

function checkOpening(id: string, w: number, h: number, items: number) {
  const layout = LEVELS_2D.find((level) => level.id === id)!.layout2d!;
  const shapes = hardShapes(layout);
  const { fit, dock, pan } = fullBleedFitItems(w, h, layout, (itemMode) =>
    hudDock(w, h, NO_INSETS, {
      plaqueAspect: 1024 / 294, plaqueSlots: KIT_PLAQUE_SLOTS, bannerAspect: 512 / 152,
      hero: true, items, itemMode,
    }), shapes);
  const tag = `${id} ${w}×${h}, ${items} items`;
  const [iw, ih] = layout.imageSize;
  const pieces = Object.values(dockPieces(dock));
  const entries = [...layout.entrances, layout.goal].map((point) => ({
    x: point.x * layout.pxPerUnit + iw / 2, y: point.z * layout.pxPerUnit + ih / 2, r: shapes.roadR,
  }));
  expect(coveredPlotIndices(entries, fit, pieces), tag).toEqual([]);
  expect(coveredPlotIndices(shapes.plots, fit, pieces), tag).toEqual([]);
  for (const p of entries) {
    const x = fit.offsetX + p.x * fit.scale;
    const y = fit.offsetY + p.y * fit.scale;
    expect(Math.min(x, w - x, y, h - y), tag).toBeGreaterThanOrEqual(p.r * fit.scale - 1e-6);
  }
  expect(fit.offsetX, tag).toBeGreaterThanOrEqual(pan.minX);
  expect(fit.offsetX, tag).toBeLessThanOrEqual(pan.maxX);
  expect(fit.offsetY, tag).toBeGreaterThanOrEqual(pan.minY);
  expect(fit.offsetY, tag).toBeLessThanOrEqual(pan.maxY);
  expect(fit.bandLeft + fit.bandRight, tag).toBeLessThanOrEqual(w * 0.05);
  expect(fit.bandTop + fit.bandBottom, tag).toBeLessThanOrEqual(h * 0.15);
  return { shapes, fit, dock };
}

describe('opening chapter desktop framing', () => {
  it('keeps both tutorial entrances visible with the first-wave card and the item tray', () => {
    for (const [w, h] of [[1366, 768], [1440, 900], [1512, 982], [1920, 1080], [2000, 991]]) {
      checkOpening('l1c', w, h, 3);
    }
  });

  it('keeps the upper bends clear of the pause and speed controls on i03 and i09', () => {
    for (const id of ['i03', 'i09']) {
      const { shapes, fit, dock } = checkOpening(id, 1366, 768, 3);
      expect(hardOverlaps(shapes, fit, dock.buttons).filter((hit) => hit.kind === 'road'), id).toEqual([]);
    }
  });

  it('shows each spawn and goal on the initial 720p view, with no covered build circles', () => {
    for (const level of LEVELS_2D.slice(0, 10)) checkOpening(level.id, 1280, 720, 3);
  });
});
