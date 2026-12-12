import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { androidArt } from '../../scripts/androidArt.ts';
import { maxMapScale, pickMapVariant } from '../../src/render2d/mapVariant.ts';

const source = JSON.parse(readFileSync('public/art2d/manifest.json', 'utf8')) as Parameters<typeof androidArt>[0];

describe('Android art copy', () => {
  it('keeps every touch map and its gate fronts and leaves the source intact', () => {
    const { manifest, omit } = androidArt(source);
    expect(omit.length).toBeGreaterThan(0);
    for (const group of ['maps', 'overlays'] as const) {
      for (const [key, file] of Object.entries(source[group])) {
        if (key.endsWith('@3x')) {
          expect(omit).toContain(file);
          expect(manifest[group][key]).toBeUndefined();
          const master = key.slice(0, -3);
          expect(manifest[group][master]).toBeTruthy();
          if (group === 'maps') {
            const limit = maxMapScale(false, 16384, [1200, 900]);
            for (const need of [0.5, 1, 1.5, 2, 3, 4]) {
              expect(pickMapVariant(manifest.maps, master, need, limit)).toBe(pickMapVariant(source.maps, master, need, limit));
            }
          }
        } else expect(manifest[group][key]).toBe(file);
      }
    }
    expect(androidArt(manifest).omit).toEqual([]);
  });

  it('refuses to drop a bake without a master', () => {
    expect(() => androidArt({ maps: { 'map-test@3x': 'map-test@3x.webp' }, overlays: {} })).toThrow();
  });
});
