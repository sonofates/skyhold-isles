import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { CHAPTER6_ISLANDS } from '../../src/data/levels2d/chapter6.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import { getMapLifeConfig } from '../../src/render2d/mapLifeLayer.ts';
import { hardShapes } from '../../src/render2d/fullBleed.ts';
import { hudDock } from '../../src/render2d/hudDock.ts';
import { firstSpawnPointPx, phoneCameraFit } from '../../src/render2d/phoneCamera.ts';
import { KIT_PLAQUE_SLOTS, NO_INSETS } from '../../src/render2d/uiLayout.ts';
import manifest from '../../public/art2d/manifest.json';

describe('Sunspire island delivery', () => {
  it('uses different roads and a rising 18–22 wave campaign of registered foes', () => {
    expect(CHAPTER6_ISLANDS.map(l => l.id)).toEqual(['i46', 'i47', 'i48', 'i49', 'i50', 'i51', 'i52', 'i53', 'i54']);
    const roads = CHAPTER6_ISLANDS.map(l => JSON.stringify(l.layout2d.paths));
    expect(new Set(roads).size).toBe(roads.length);
    // The authored encounters gain their breathers, rushes, captains and air raids at registration.
    expect(CHAPTER6_ISLANDS.map(l => getLevelById(l.id)!.waves.length)).toEqual([18, 18, 19, 19, 20, 20, 21, 21, 22]);
    expect(CHAPTER6_ISLANDS.filter(l => l.layout2d.entrances.length === 3).length).toBeGreaterThanOrEqual(2);
    expect(CHAPTER6_ISLANDS.some(l => l.layout2d.paths.some(path =>
      new Set(path.map(p => `${p.x},${p.z}`)).size < path.length))).toBe(true);
    for (const l of CHAPTER6_ISLANDS) {
      expect(l.waves.some(w => w.groups.some(g => g.startDelay >= 11))).toBe(true);
      for (const wave of l.waves) for (const g of wave.groups) {
        expect(ENEMY_DEFS[g.enemyType]).toBeDefined();
        expect(g.lane).toBeLessThan(l.layout2d.paths.length);
      }
    }
  });

  it.each(CHAPTER6_ISLANDS)('$id has complete map resolutions and actor occlusion layers', level => {
    const maps: Record<string, string> = manifest.maps;
    const overlays: Record<string, string> = manifest.overlays;
    for (const scale of ['', '@1x', '@1.5x', '@3x']) {
      expect(existsSync('public/art2d/' + maps[level.layout2d.image + scale])).toBe(true);
    }
    expect(level.layout2d.gates).toHaveLength(level.layout2d.entrances.length + 1);
    for (const gate of level.layout2d.gates ?? []) for (const scale of ['', '@3x']) {
      expect(existsSync('public/art2d/' + overlays[gate.front!.art + scale])).toBe(true);
    }
  });

  it.each(CHAPTER6_ISLANDS)('$id keeps surface movement off every road segment and plot', level => {
    const config = getMapLifeConfig(level.id)!;
    expect(config).toBeDefined();
    for (const file of new Set([config.wind?.mask, config.water?.mask, config.heatHaze?.mask].filter((x): x is string => !!x))) {
      const stem = 'tests/fixtures/' + file.slice(5, -5) + '-mask';
      const hash = createHash('sha256').update(readFileSync('public/art2d/' + file)).digest('hex');
      expect(hash).toBe(JSON.parse(readFileSync(stem + '.json', 'utf8')).sha256);
      const raw = gunzipSync(readFileSync(stem + '.gray.gz'));
      const header = raw.indexOf(10);
      const [w, h] = raw.subarray(0, header).toString().split(' ').map(Number);
      const pixels = raw.subarray(header + 1);
      expect(pixels.some(v => v > 128)).toBe(true);
      const layout = level.layout2d;
      const sample = (x: number, z: number) => pixels[Math.round((426 + z * layout.pxPerUnit) * h / 852) * w + Math.round((923 + x * layout.pxPerUnit) * w / 1846)];
      for (const p of layout.plots) expect(sample(p.x, p.z)).toBe(0);
      for (const path of layout.paths) for (let n = 1; n < path.length; n++) {
        const a = path[n - 1], b = path[n];
        for (let t = 0; t <= 1; t += .05) expect(sample(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)).toBe(0);
      }
    }
  });

  it.each(CHAPTER6_ISLANDS)('$id fits both landscape phone sizes with a full item belt', level => {
    const layout = level.layout2d;
    const shapes = hardShapes(layout);
    const spawn = firstSpawnPointPx(layout, layout.paths[0]);
    for (const [w, h] of [[844, 390], [932, 430]]) for (const items of [0, 3]) {
      const { fit } = phoneCameraFit(w, h, layout, mode => hudDock(w, h, NO_INSETS, {
        plaqueAspect: 1024 / 294, plaqueSlots: KIT_PLAQUE_SLOTS, bannerAspect: 512 / 152,
        hero: true, items, itemMode: mode,
      }), shapes, spawn);
      expect(fit.clear, `${w}×${h}, ${items} items`).toBe(true);
    }
  });
});
