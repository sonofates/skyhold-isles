import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setImmediate as flushLoads } from 'node:timers/promises';
import { Assets, Texture, TextureSource } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import type { TowerType } from '../../src/core/types.ts';
import { ALL_TOWER_TYPES, getTowerTierStats, specializationsFor } from '../../src/data/towers.ts';
import { SimWorld } from '../../src/sim/world.ts';
import type { LoadedArt, TowerArtRuntime } from '../../src/render2d/assets2d.ts';
import type { FxLayer } from '../../src/render2d/fxLayer.ts';
import { WorldLayers } from '../../src/render2d/layers.ts';
import { ManifestError, parseManifest, parseSheetJson } from '../../src/render2d/manifest.ts';
import { MapView } from '../../src/render2d/mapView.ts';
import { plotGeometry } from '../../src/render2d/plotLayer.ts';
import type { ProcTextures } from '../../src/render2d/procTextures.ts';
import { TowerLayer } from '../../src/render2d/towerLayer.ts';
import { attackFrame, attackPlan, CATCH_UP, idleFrame, onShot, PREROLL_GRACE, prerollStart, projectileReveal, shotEta, shouldPreroll } from '../../src/render2d/towerAnim.ts';
import { drawnRing, fitOnRing, measureRing, plotRing, plotSpriteRect, ringMuzzle, type RingSpec } from '../../src/render2d/towerFit.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const RAW = JSON.parse(readFileSync(resolve(ROOT, 'public/art2d/manifest.json'), 'utf8')) as Record<string, unknown>;
const M = parseManifest(RAW);

it('opens the barracks gate once for a new squad and again for the recruit from a tier upgrade', () => {
  const events = new EventBus();
  const world = new SimWorld(LEVEL_L1C, events);
  const map = new MapView(Texture.WHITE, LEVEL_L1C.layout2d!);
  const ring = { ringWidthPx: 1, ringCenterXPx: 0.5, ringBottomPx: 1 };
  const gate = { frames: [Texture.WHITE, Texture.EMPTY], ring, fps: 12, release: null, frameW: 1, frameH: 1 };
  const barracks: TowerArtRuntime = {
    spec: M.towers.barracks!, tint: 0xffffff, fallbackOf: null, tierFiles: [],
    tiers: [Texture.WHITE, Texture.WHITE], rings: [ring, ring], attack: [gate, gate], idle: [],
  };
  const layer = new TowerLayer({ towers: { barracks } } as LoadedArt, map, new WorldLayers(map.world),
    { shadow: Texture.WHITE } as ProcTextures, null, plotGeometry(map.layout, null));
  layer.bind(events);
  world.gold = 1000;
  const tower = world.placeTowerOnPlot(9, 'barracks')!;
  const frameAfter = (dt: number) => {
    layer.sync(world.towers, dt);
    return layer.ringReport(world.towers)[0].attackFrame;
  };
  expect(frameAfter(1 / 60)).toBe(0);
  expect(frameAfter(1 / 12)).toBe(1);
  expect(layer.attacksPlayed).toBe(1);
  expect(world.upgradeTower(tower.id)).toBe(true);
  expect(frameAfter(1 / 60)).toBe(0);
  expect(layer.attacksPlayed).toBe(2);
  expect(frameAfter(0.25)).toBe(-1);
  map.root.destroy({ children: true });
});

it('shares branch retries and releases each shot from the sheet visible when it fired', async () => {
  const events = new EventBus();
  const world = new SimWorld(LEVEL_L1C, events);
  world.gold = 5000;
  const towers = [8, 9].map(plot => {
    const tower = world.placeTowerOnPlot(plot, 'frost')!;
    world.upgradeTower(tower.id);
    world.upgradeTower(tower.id);
    expect(world.specializeTower(tower.id, 'rimeglass')).toBe(true);
    return tower;
  });
  const map = new MapView(Texture.WHITE, LEVEL_L1C.layout2d!);
  const ring = { ringWidthPx: 1, ringCenterXPx: 0.5, ringBottomPx: 1 };
  const familySheet = { frames: [Texture.WHITE, Texture.EMPTY], ring, fps: 8, release: 1, frameW: 1, frameH: 1 };
  const frost: TowerArtRuntime = {
    spec: { ...M.towers.frost!, muzzlePx: [null, null, [0.5, 0.5]] },
    tint: 0xffffff, fallbackOf: null, tierFiles: [],
    tiers: Array(3).fill(Texture.WHITE), rings: [ring, ring, ring], attack: [null, null, familySheet], idle: [],
  };
  const fx = { spawn: vi.fn(), burst: vi.fn() };
  const layer = new TowerLayer({ towers: { frost }, baseUrl: '/art2d/' } as LoadedArt, map, new WorldLayers(map.world),
    { shadow: Texture.WHITE } as ProcTextures, fx as unknown as FxLayer, plotGeometry(map.layout, null));
  layer.bind(events);
  const sync = (dt: number, simDt = 0) => layer.sync(towers, dt, simDt);
  const [first] = towers;
  const fire = () => events.emit('towerFired', { towerId: first.id, type: 'frost', tier: 4, x: first.x, y: 1, z: first.z, yaw: 0 });
  const file = 'specializations/rimeglass-attack.json';
  const descriptor = JSON.parse(readFileSync(resolve(ROOT, 'public/art2d', file), 'utf8'));
  const strip = new Texture({ source: new TextureSource({
    width: descriptor.frameW * descriptor.cols,
    height: descriptor.frameH * Math.ceil(descriptor.count / descriptor.cols),
  }) });
  const catalog = { towerSpecializations: { rimeglass: { attack: file } } };
  let finishDownload!: (texture: Texture) => void;
  const delayedSheet = new Promise<Texture>(resolveLoad => { finishDownload = resolveLoad; });
  const load = vi.spyOn(Assets, 'load')
    .mockRejectedValueOnce(new Error('manifest unavailable'))
    .mockResolvedValueOnce(catalog).mockRejectedValueOnce(new Error('descriptor unavailable'))
    .mockResolvedValueOnce(catalog).mockResolvedValueOnce(descriptor).mockReturnValueOnce(delayedSheet);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    sync(0);
    await flushLoads();
    sync(0.75);
    expect(load).toHaveBeenCalledTimes(1);
    sync(0.25);
    await flushLoads();
    sync(1.75);
    expect(load).toHaveBeenCalledTimes(3);
    sync(0.25);
    await flushLoads();
    sync(90);
    expect(load).toHaveBeenCalledTimes(6);
    expect(layer.ringReport(towers).map(r => r.specialization)).toEqual([null, null]);

    fire();
    const familyMuzzle = layer.muzzlePointOf(first.id)!;
    expect(layer.shotDelayOf(first.id)).toBe(1 / 8);
    finishDownload(strip);
    await flushLoads();
    sync(0);
    expect(layer.ringReport(towers).map(r => r.specialization)).toEqual([null, 'rimeglass']);
    expect(fx.spawn).not.toHaveBeenCalled();
    sync(1 / 8, 1 / 8);
    expect(fx.spawn.mock.calls[0].slice(0, 3)).toEqual(['orb', familyMuzzle.x, familyMuzzle.y]);

    sync(0);
    expect(layer.ringReport(towers).map(r => r.specialization)).toEqual(['rimeglass', 'rimeglass']);
    const branchMuzzle = layer.muzzlePointOf(first.id)!;
    expect(branchMuzzle).not.toEqual(familyMuzzle);
    fx.spawn.mockClear();
    fire();
    expect(layer.shotDelayOf(first.id)).toBe(descriptor.release / descriptor.fps);
    sync(0.25, 0.25);
    expect(fx.spawn.mock.calls[0].slice(0, 3)).toEqual(['orb', branchMuzzle.x, branchMuzzle.y]);
    expect(layer.ringReport(towers)[0].attackFrame).toBe(descriptor.release);
    expect(load).toHaveBeenCalledTimes(6);
  } finally {
    load.mockRestore();
    warn.mockRestore();
    map.root.destroy({ children: true });
    strip.destroy(true);
  }
});

/** RGBA buffer with opaque filled ellipses / rects (alpha only matters). */
function canvas(w: number, h: number): { data: Uint8ClampedArray; ellipse: (cx: number, cy: number, rx: number, ry: number) => void; rect: (x0: number, y0: number, x1: number, y1: number) => void } {
  const data = new Uint8ClampedArray(w * h * 4);
  const set = (x: number, y: number): void => {
    if (x >= 0 && y >= 0 && x < w && y < h) data[(y * w + x) * 4 + 3] = 255;
  };
  return {
    data,
    ellipse: (cx, cy, rx, ry) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) set(x, y);
    },
    rect: (x0, y0, x1, y1) => {
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y);
    },
  };
}

describe('ring measurement (sprites whose top is wider than the ring)', () => {
  it('measures the ring, not the overall sprite width', () => {
    // 400 x 500: a 200 px ring at the bottom, a narrow body, and a 380 px wide crossbar on top
    // (ballista arms / mortar barrel / banner). Scaling by the sprite width would shrink it ~1.9x.
    const W = 400;
    const H = 500;
    const c = canvas(W, H);
    c.ellipse(210, 500 - 67, 100, 67); // ring: 200 wide, bottom at 500, centre x 210 (off-centre on purpose)
    c.rect(170, 120, 250, 440); // body
    c.rect(10, 120, 390, 150); // wide arms on top
    const ring = measureRing(c.data, W, H)!;
    expect(ring.ringWidthPx).toBeGreaterThanOrEqual(198);
    expect(ring.ringWidthPx).toBeLessThanOrEqual(201);
    expect(ring.ringBottomPx).toBe(500);
    expect(ring.ringCenterXPx).toBeCloseTo(210, 0);
    // Fitting it on a 96 px plot ring: the ring ends up 96 px wide, the arms overhang (as drawn).
    const fit = fitOnRing({ cx: 100, bottom: 200, width: 96 }, ring, W, H);
    expect(ring.ringWidthPx * fit.scale).toBeCloseTo(96, 6);
    expect(380 * fit.scale).toBeGreaterThan(96 * 1.8);
  });

  it('finds the full width of a tall (thick) ring the bottom 22 % alone would under-measure', () => {
    const W = 500;
    const H = 512;
    const c = canvas(W, H);
    c.ellipse(250, 512 - 160, 245, 160); // ring height 320 = 62 % of the sprite: equator above the bottom 22 %
    c.rect(200, 0, 300, 360);
    const ring = measureRing(c.data, W, H)!;
    expect(ring.ringWidthPx).toBeGreaterThanOrEqual(488);
  });

  it('returns null for an empty image', () => {
    expect(measureRing(new Uint8ClampedArray(16 * 16 * 4), 16, 16)).toBeNull();
  });
});

describe('fit rule: towers stand exactly on their plot', () => {
  const plot = M.plot!;
  const PLOT_TEX: [number, number] = [512, 343];

  it('each tier ships its attack art, with static Sun Lens sprites for procedural beams', () => {
    for (const [type, art] of Object.entries(M.towers)) {
      // Art still on its way (no tier file yet; the manifest fallback draws a tinted stand-in, e.g. the
      // Sun Lens until codex/ch6-isles paints it): nothing to check until its own files land.
      if (art!.fallback && !existsSync(resolve(ROOT, 'public/art2d', art!.tiers[0]))) continue;
      art!.attack.forEach((p, i) => {
        if (type === 'sunlens') {
          expect(p, `Sun Lens T${i + 1}: the beam is procedural`).toBeNull();
          expect(art!.turret[i]).toBeNull();
          expect(art!.tiers[i]).toBe(`tower-sunlens-t${i + 1}.webp`);
          expect(art!.ring[i]).not.toBeNull();
          expect(existsSync(resolve(ROOT, 'public/art2d', art!.tiers[i]))).toBe(true);
          return;
        }
        if (art!.turret[i]) {
          // Directional towers aim a turret instead of playing a baked attack video.
          expect(p, `${type} T${i + 1}: turret towers carry no attack sheet`).toBeNull();
          return;
        }
        expect(p, `${type} T${i + 1}`).not.toBeNull();
        const raw = JSON.parse(readFileSync(resolve(ROOT, 'public/art2d', p!), 'utf8')) as Record<string, unknown>;
        const sheet = parseSheetJson(raw, 'x.png');
        expect(sheet.ringW, `${p} ringW`).toBeGreaterThan(60);
        expect(sheet.release).toBe(3);
        expect(sheet.anchor![1]).toBeLessThanOrEqual(1);
        expect(existsSync(resolve(ROOT, 'public/art2d', p!.replace(/[^/]+$/, sheet.image)))).toBe(true);
      });
    }
  });

  it.each((['frost', 'tesla', 'mortar', 'beacon', 'barracks'] as const).flatMap(type => specializationsFor(type)))('$name has a registered attack sheet, release and portrait', ({ id }) => {
    const dir = resolve(ROOT, 'public/art2d');
    const entries = RAW.towerSpecializations as Record<string, { attack: string; portrait: string }>;
    const entry = entries[id];
    const path = resolve(dir, entry.attack);
    const raw = JSON.parse(readFileSync(path, 'utf8')) as { muzzlePx: [number, number] };
    const sheet = parseSheetJson(raw);
    expect(existsSync(resolve(dirname(path), sheet.image))).toBe(true);
    expect(existsSync(resolve(dir, entry.portrait))).toBe(true);
    expect(sheet.release).toBeGreaterThan(0);
    expect(sheet.release).toBeLessThan(sheet.frames.length - 1);
    const { w, h } = sheet.frames[sheet.release!];
    const [ax, ay] = sheet.anchor!;
    expect(sheet.ringW).toBeGreaterThan(0);
    expect(ax * w - sheet.ringW! / 2).toBeGreaterThanOrEqual(0);
    expect(ax * w + sheet.ringW! / 2).toBeLessThanOrEqual(w);
    expect(ay).toBeLessThanOrEqual(1);
    expect(raw.muzzlePx[0]).toBeGreaterThan(0);
    expect(raw.muzzlePx[0]).toBeLessThan(w);
    expect(raw.muzzlePx[1]).toBeGreaterThan(0);
    expect(raw.muzzlePx[1]).toBeLessThan(ay * h);
  });

  it('the manifest carries the plot sprite and its ring', () => {
    expect(plot.file).toBe('plot-base.webp');
    expect(plot.ring).not.toBeNull();
    expect(existsSync(resolve(ROOT, 'public/art2d', plot.file))).toBe(true);
  });

  it('plot sprite: 2 * plotRadiusPx wide, centred on the plot point, aspect kept', () => {
    const r = plotSpriteRect(500, 300, 48, ...PLOT_TEX);
    expect(r).toEqual({ x: 452, y: 300 - (96 * 343) / 512 / 2, w: 96, h: (96 * 343) / 512 });
    const ring = plotRing(r, ...PLOT_TEX, plot.ring);
    expect(ring.width).toBeCloseTo((96 * plot.ring!.ringWidthPx) / 512, 9);
    expect(ring.cx).toBeCloseTo(500, 6);
    expect(ring.bottom).toBeGreaterThan(300);
    expect(ring.bottom).toBeLessThanOrEqual(r.y + r.h);
  });

  it('every shipped ring-convention tier lands its ring on the plot ring (same width, same bottom-centre)', () => {
    const target = plotRing(plotSpriteRect(700, 400, 48, ...PLOT_TEX), ...PLOT_TEX, plot.ring);
    let checked = 0;
    for (const [type, art] of Object.entries(M.towers)) {
      art!.ring.forEach((ring, i) => {
        expect(ring, `${type} T${i + 1} has a ring measurement`).not.toBeNull();
        if (!ring || ring === 'auto') return;
        // Texture sizes do not change the fit (anchor is normalised, scale uses ring px).
        for (const [tw, th] of [[300, 512], [512, 512]] as const) {
          const fit = fitOnRing(target, ring, tw, th, art!.ringScale);
          const drawn = drawnRing(fit, ring);
          expect(Math.abs(drawn.cx - target.cx)).toBeLessThan(1e-9);
          expect(Math.abs(drawn.bottom - target.bottom)).toBeLessThan(1e-9);
          expect(Math.abs(drawn.width - target.width)).toBeLessThan(1e-9);
          // The anchor point (ring bottom-centre in texture px) maps onto the target.
          expect(fit.anchorX * tw).toBeCloseTo(ring.ringCenterXPx, 9);
          expect(fit.anchorY * th).toBeCloseTo(ring.ringBottomPx, 9);
        }
        checked++;
      });
    }
    expect(checked).toBe(Object.values(M.towers).reduce((total, art) => total + (art?.tiers.length ?? 0), 0));
  });

  it('per-tower ringScale tweaks the width only', () => {
    const ring: RingSpec = { ringWidthPx: 300, ringBottomPx: 500, ringCenterXPx: 150 };
    const a = fitOnRing({ cx: 10, bottom: 20, width: 90 }, ring, 300, 512, 1);
    const b = fitOnRing({ cx: 10, bottom: 20, width: 90 }, ring, 300, 512, 1.05);
    expect(b.scale / a.scale).toBeCloseTo(1.05, 9);
    expect([b.x, b.y, b.anchorX, b.anchorY]).toEqual([a.x, a.y, a.anchorX, a.anchorY]);
  });

  it('muzzle height grows with the drawn height and the muzzle fraction', () => {
    const ring: RingSpec = { ringWidthPx: 300, ringBottomPx: 500, ringCenterXPx: 150 };
    const fit = fitOnRing({ cx: 0, bottom: 31, width: 94 }, ring, 300, 512);
    const lo = ringMuzzle(fit, ring, 0, 0.5, 45);
    const hi = ringMuzzle(fit, ring, 0, 0.9, 45);
    expect(hi).toBeGreaterThan(lo);
    // 0.9 of a ~157 px tall tower, minus the 31 px the ring bottom sits below the plot centre.
    expect(hi).toBeCloseTo((500 * fit.scale * 0.9 - 31) / 45, 9);
  });
});

describe('manifest: rings, attack / idle sheets', () => {
  it('parses per-tier rings, attack and idle paths (string = every tier)', () => {
    const raw = JSON.parse(JSON.stringify(RAW)) as { towers: Record<string, Record<string, unknown>> };
    raw.towers.archer.attack = ['anim/tower-archer-t1-attack.json', null, 'anim/tower-archer-t3-attack.json'];
    raw.towers.archer.idle = 'anim/tower-archer-idle.json';
    raw.towers.cannon.ring = ['auto', null];
    delete raw.towers.frost.attack;
    const m = parseManifest(raw);
    expect(m.towers.archer?.attack).toEqual(['anim/tower-archer-t1-attack.json', null, 'anim/tower-archer-t3-attack.json']);
    expect(m.towers.archer?.idle).toEqual(Array(3).fill('anim/tower-archer-idle.json'));
    expect(m.towers.cannon?.ring).toEqual(['auto', null, null]);
    expect(m.towers.frost?.attack).toEqual([null, null, null]);
  });

  it('rejects a broken ring', () => {
    const raw = JSON.parse(JSON.stringify(RAW)) as { towers: Record<string, Record<string, unknown>> };
    raw.towers.archer.ring = [{ ringWidthPx: 0, ringBottomPx: 1, ringCenterXPx: 1 }];
    expect(() => parseManifest(raw)).toThrow(ManifestError);
  });

  it('parses tower sheet extras: release frame (clamped) and ring width', () => {
    const s = parseSheetJson({ frameW: 256, frameH: 320, count: 12, cols: 4, fps: 12, anchor: [128, 312], ringW: 180, release: 5, image: 'a.png' });
    expect(s.release).toBe(5);
    expect(s.ringW).toBe(180);
    expect(s.anchor![1]).toBeCloseTo(312 / 320, 9);
    expect(parseSheetJson({ frameW: 8, frameH: 8, count: 4, fps: 12, release: 99 }, 'b.png').release).toBe(3);
    expect(parseSheetJson({ frameW: 8, frameH: 8, count: 4, fps: 12 }, 'b.png').release).toBeNull();
  });
});

describe('attack animation timing (render-only)', () => {
  it('no release frame: plays from frame 0, shot shows at once', () => {
    const t = { count: 10, fps: 12, release: null };
    const p = attackPlan(t);
    expect(p).toEqual({ startFrame: 0, releaseDelay: 0, duration: 10 / 12 });
    expect(attackFrame(p, t, 0)).toBe(0);
    expect(attackFrame(p, t, 0.5)).toBe(6);
    expect(attackFrame(p, t, 10 / 12)).toBeNull();
    expect(projectileReveal(0, p.releaseDelay)).toBe(1);
  });

  it('an early release keeps the whole wind-up', () => {
    const t = { count: 12, fps: 12, release: 1 };
    const p = attackPlan(t);
    expect(p.startFrame).toBe(0);
    expect(p.releaseDelay).toBeCloseTo(1 / 12, 9);
  });

  it('plays from frame 0 by default (shipped sheets: release frame 3 at 12 fps = 0.25 s)', () => {
    const t = { count: 27, fps: 12, release: 3 };
    const p = attackPlan(t);
    expect(p.startFrame).toBe(0);
    expect(p.releaseDelay).toBeCloseTo(0.25, 9);
    expect(attackFrame(p, t, p.releaseDelay)).toBe(3);
    expect(attackFrame(p, t, p.duration - 1e-6)).toBe(26);
  });

  it('an optional lead cap clips the wind-up', () => {
    const t = { count: 16, fps: 12, release: 9 };
    const p = attackPlan(t, 0.15);
    expect(p.releaseDelay).toBeLessThanOrEqual(0.15 + 1e-9);
    expect(p.startFrame).toBe(9 - Math.floor(0.15 * 12));
    expect(attackFrame(p, t, p.releaseDelay)).toBe(9);
  });

  it('pre-roll: starts when the coming shot is within the release delay, once per shot', () => {
    const base = { hasTarget: true, releaseDelay: 0.25, armed: false };
    expect(shouldPreroll({ ...base, eta: 0.3 })).toBe(false);
    expect(shouldPreroll({ ...base, eta: 0.25 })).toBe(true);
    expect(shouldPreroll({ ...base, eta: 0.1, armed: true })).toBe(false);
    expect(shouldPreroll({ ...base, eta: 0.1, hasTarget: false })).toBe(false);
    expect(shouldPreroll({ ...base, eta: 0, releaseDelay: 0 })).toBe(false);
    // Cooldown drains at the observed rate (beacon buffs, global modifiers).
    expect(shotEta(0.5, 2)).toBeCloseTo(0.25, 9);
    expect(shotEta(0, 1)).toBe(0);
    expect(shotEta(0.5, 0)).toBe(Number.POSITIVE_INFINITY);
  });

  it('pre-roll start is never negative (a negative time would freeze the sheet until the shot)', () => {
    // First qualifying frame: eta just under the release delay, less than one frame of lead.
    expect(prerollStart(0.25, 0.24, 1 / 60)).toBe(0);
    expect(prerollStart(0.25, 0.1, 1 / 60)).toBeCloseTo(0.15 - 1 / 60, 9);
    expect(prerollStart(0.25, 0, 1 / 60)).toBeCloseTo(0.25 - 1 / 60, 9);
    // After the same-frame advance the release lands on the shot (or at most one frame early).
    const dt = 1 / 60;
    for (const eta of [0.249, 0.2, 0.12, 0.05, 0.001]) {
      const atShot = prerollStart(0.25, eta, dt) + dt + eta;
      expect(atShot).toBeGreaterThanOrEqual(0.25 - 1e-9);
      expect(atShot).toBeLessThanOrEqual(0.25 + dt + 1e-9);
    }
  });

  it('shot: a pre-rolled sheet keeps playing (release on the shot); otherwise it restarts from frame 0', () => {
    expect(onShot(true, 0.25, 0.25)).toEqual({ elapsed: 0.25, shotDelay: 0 });
    expect(onShot(true, 0.2, 0.25).shotDelay).toBeCloseTo(0.05, 9);
    expect(onShot(false, 0.6, 0.25)).toEqual({ elapsed: 0, shotDelay: 0.25 });
    // A stale pre-roll (shot never came) does not count.
    expect(onShot(true, 0.25 + PREROLL_GRACE + 0.01, 0.25)).toEqual({ elapsed: 0, shotDelay: 0.25 });
  });

  it('projectile: hidden until the release, then catches up with the sim', () => {
    expect(projectileReveal(0.05, 0.1)).toBe(-1);
    expect(projectileReveal(0.1, 0.1)).toBe(0);
    expect(projectileReveal(0.1 + CATCH_UP / 2, 0.1)).toBeCloseTo(0.5, 9);
    expect(projectileReveal(0.1 + CATCH_UP * 3, 0.1)).toBe(1);
  });

  it('idle loops', () => {
    expect(idleFrame(8, 10, 0)).toBe(0);
    expect(idleFrame(8, 10, 0.95)).toBe(1);
    expect(idleFrame(8, 10, 1.25)).toBe(4);
  });
});

describe('painted tower progression', () => {
  function fixture(type: TowerType) {
    const world = new SimWorld(LEVEL_L1C, new EventBus());
    world.gold = 5000;
    const template = world.placeTowerOnPlot(9, 'archer')!;
    const map = new MapView(Texture.WHITE, LEVEL_L1C.layout2d!);
    const layers = new WorldLayers(map.world);
    const plots = plotGeometry(map.layout, null);
    const spec = M.towers[type]!;
    const tierFiles = [spec.tiers[0], spec.tiers[0], spec.tiers[0]];
    const body = new Texture({ source: new TextureSource({ width: 512, height: 512 }) });
    const runtime: TowerArtRuntime = {
      spec, tierFiles, tiers: [body, body, body], rings: spec.ring,
      tint: 0xffffff, fallbackOf: null, attack: [], idle: [],
    };
    const layer = new TowerLayer({ towers: { [type]: runtime }, baseUrl: '/art2d/' } as unknown as LoadedArt,
      map, layers, { shadow: Texture.WHITE } as ProcTextures, null, plots);
    const tower = { ...template, type, popAnimTimer: 0.16 };
    const draw = () => {
      layer.sync([tower], 0.1);
      return layer.ringReport([tower])[0];
    };
    return { draw, tower, layer, spec, tierFiles, plots, layers, runtime, body };
  }

  it.each(ALL_TOWER_TYPES)('keeps %s on its plot through a delayed tier and sale', type => {
    const { draw, tower, spec, tierFiles, layer, layers } = fixture(type);
    expect(draw().tier).toBe(1);
    tower.tier = 2;
    tierFiles[1] = spec.tiers[1];
    expect(draw().tier).toBe(2);
    tower.tier = 3;
    expect(draw().tier).toBe(2);
    tierFiles[2] = spec.tiers[2];
    const report = draw();
    expect(report.tier).toBe(3);
    expect(Math.abs(report.dx) + Math.abs(report.dy) + Math.abs(report.dw)).toBeLessThan(1e-6);
    const size = layers.actors.children.length;
    expect(draw()).toEqual(report);
    expect(layers.actors.children).toHaveLength(size);
    layer.sync([], 0.1);
    expect(layers.actors.children).toHaveLength(0);
    layer.reset();
  });

  it('keeps the pending release on the old sheet while the next tier becomes ready', () => {
    const { draw, tower, layer, spec, tierFiles, runtime, body } = fixture('frost');
    const events = new EventBus();
    layer.bind(events);
    const sheet = { frames: [body, body, body, body], ring: spec.ring[0]!, fps: 10, release: 2, frameW: 512, frameH: 512 };
    Object.assign(runtime, { attack: [sheet] });
    draw();
    events.emit('towerFired', { towerId: tower.id, type: 'frost', tier: 1, x: tower.x, y: 1, z: tower.z, yaw: 0 });
    tierFiles[1] = spec.tiers[1];
    tower.tier = 2;
    expect(draw().tier).toBe(1);
    draw();
    expect(draw().tier).toBe(2);
    layer.reset();
  });

  it.each(specializationsFor('sunlens'))('draws $id at the measured optical center after warmup', async ({ id }) => {
    const { draw, tower, spec, tierFiles, layer, plots } = fixture('sunlens');
    const entry = (RAW.towerSpecializations as Record<string, { portrait: string; ring: RingSpec; muzzlePx: number[] }>)[id];
    expect(existsSync(resolve(ROOT, 'public/art2d', entry.portrait))).toBe(true);
    const body = new Texture({ source: new TextureSource({ width: 310, height: 512 }) });
    const load = vi.spyOn(Assets, 'load').mockResolvedValueOnce(RAW).mockResolvedValueOnce(body);
    try {
      tower.tier = 3;
      tierFiles[2] = spec.tiers[2];
      tower.specialization = { id, abilities: [], stats: getTowerTierStats('sunlens', 3) };
      expect(draw().tier).toBe(3);
      await flushLoads();
      expect(draw()).toMatchObject({ tier: 4, specialization: id, dx: 0, dy: 0 });
      const plot = plots.rings[tower.col];
      const tip = layer.muzzlePointOf(tower.id)!;
      expect(tip.x).toBeCloseTo(plot.cx);
      expect(tip.y).toBeCloseTo(plot.bottom - (entry.ring.ringBottomPx - entry.muzzlePx[1]) * plot.width / entry.ring.ringWidthPx);
    } finally {
      load.mockRestore();
      layer.reset();
    }
  });
});
