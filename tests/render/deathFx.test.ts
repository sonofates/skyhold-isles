import { RenderTexture, Texture } from 'pixi.js';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { I19 } from '../../src/data/levels2d/i19.ts';
import type { EnemyArtRuntime, LoadedArt } from '../../src/render2d/assets2d.ts';
import { deathBlendAlphas, deathFxCount } from '../../src/render2d/deathFx.ts';
import { EnemyLayer } from '../../src/render2d/enemyLayer.ts';
import { FxLayer, setFxPrefs, type FxKind } from '../../src/render2d/fxLayer.ts';
import { WorldLayers } from '../../src/render2d/layers.ts';
import { DEFAULT_DEATH_BLEND, ManifestError, parseManifest, type DeathFx } from '../../src/render2d/manifest.ts';
import { MapView } from '../../src/render2d/mapView.ts';
import type { ProcTextures } from '../../src/render2d/procTextures.ts';
import type { ObjectPool } from '../../src/core/pool.ts';
import { createEnemyEntity, type EnemyEntity } from '../../src/sim/entities.ts';

/**
 * Death-clip extras (docs/handoff-omni-deaths.md): manifest `deathFx` (the healer's lantern flare,
 * the carrier's puncture smoke and the runner's landing dust, cut from the clips because they keyed
 * pink, restored as particles) and `deathBlend` (walk frame → death frame 0 crossfade).
 */
const ROOT = resolve(import.meta.dirname, '../..');
const RAW = JSON.parse(readFileSync(resolve(ROOT, 'public/art2d/manifest.json'), 'utf8')) as {
  enemies: Record<string, Record<string, unknown>>;
};
const M = parseManifest(RAW);

function withEnemy(key: string, patch: Record<string, unknown>): unknown {
  const raw = structuredClone(RAW);
  Object.assign(raw.enemies[key], patch);
  return raw;
}

describe('manifest deathFx / deathBlend', () => {
  it('restores the three cut moments on the arts that lost them', () => {
    const kinds = (art: string) => (M.enemies[art].deathFx ?? []).map((f) => f.kind);
    expect(kinds('healer')).toContain('glow');
    expect(kinds('carrier')).toContain('puff');
    expect(kinds('runner')).toContain('dust');
    for (const f of M.enemies.healer.deathFx!) expect(f.tint & 0x00ff00).toBeGreaterThan(0xc000); // green light
    expect(M.enemies.burrower.deathBlend).toBeGreaterThanOrEqual(0.12);
    expect(M.enemies.burrower.deathBlend).toBeLessThanOrEqual(0.18);
    expect(DEFAULT_DEATH_BLEND).toBeGreaterThan(0);
  });

  it('fires every burst while its clip is still on screen, in clip order', () => {
    for (const [key, art] of Object.entries(M.enemies)) {
      if (!art.deathFx) continue;
      expect(art.death, key).toBeTruthy();
      const clip = JSON.parse(readFileSync(resolve(ROOT, 'public/art2d', art.death!), 'utf8')) as { count: number; fps: number };
      const len = clip.count / clip.fps;
      const ats = art.deathFx.map((f) => f.at);
      expect([...ats].sort((a, b) => a - b), key).toEqual(ats);
      for (const f of art.deathFx) {
        expect(f.at, key).toBeLessThan(len);
        expect(f.at + f.life, key).toBeLessThanOrEqual(len + 0.2 + 0.6);
      }
    }
  });

  it('times the bursts on the frames where the clip cut them', () => {
    // healer: lit lantern on frames 0-2 (src 0/6/12), dark from frame 3 (src 38, 0.25 s)
    const flare = M.enemies.healer.deathFx!.filter((f) => f.kind === 'glow');
    expect(Math.min(...flare.map((f) => f.at))).toBeLessThan(0.25);
    expect(Math.max(...flare.map((f) => f.at + f.life))).toBeGreaterThan(0.4); // fades after the lantern goes dark
    // carrier: the cut jumps from the hover (frame 1, src 4) to the deflating balloon (frame 2, src 44)
    expect(M.enemies.carrier.deathFx![0].at).toBeLessThan(2 / 12);
    // runner: the chest hits the ground on frame 11 (src 48)
    const dust = M.enemies.runner.deathFx!.find((f) => f.kind === 'dust')!;
    expect(dust.at).toBeGreaterThanOrEqual(11 / 12 - 0.01);
    expect(dust.at).toBeLessThan(12 / 12);
  });

  it('rejects malformed entries', () => {
    const ok = { at: 0.1, kind: 'glow', dx: 0, dy: -0.5, tint: '#7dff6a', n: 1, size: 0.1, life: 0.3 };
    expect(() => parseManifest(withEnemy('healer', { deathFx: [ok] }))).not.toThrow();
    expect(parseManifest(withEnemy('healer', { deathFx: [ok] })).enemies.healer.deathFx![0].tint).toBe(0x7dff6a);
    for (const bad of [
      { ...ok, kind: 'spark' },
      { ...ok, at: -1 },
      { ...ok, n: 1.5 },
      { ...ok, n: 0 },
      { ...ok, tint: 'green' },
      { ...ok, size: 0 },
      { ...ok, dx: Number.NaN },
    ]) {
      expect(() => parseManifest(withEnemy('healer', { deathFx: [bad] }))).toThrow(ManifestError);
    }
    expect(() => parseManifest(withEnemy('healer', { deathFx: ok }))).toThrow(ManifestError);
    expect(() => parseManifest(withEnemy('healer', { deathBlend: -0.1 }))).toThrow(ManifestError);
    expect(() => parseManifest(withEnemy('healer', { deathBlend: '0.1' }))).toThrow(ManifestError);
    expect(parseManifest(withEnemy('healer', { deathBlend: 0 })).enemies.healer.deathBlend).toBe(0);
  });
});

describe('deathFx rules', () => {
  const glow: Pick<DeathFx, 'kind' | 'n'> = { kind: 'glow', n: 2 };
  const puff: Pick<DeathFx, 'kind' | 'n'> = { kind: 'puff', n: 4 };
  it('drops every burst on the Low tier', () => {
    expect(deathFxCount(glow, 'low', 0.25, false)).toBe(0);
    expect(deathFxCount(puff, 'low', 0.25, false)).toBe(0);
  });
  it('scales with the FX density, never below one particle', () => {
    expect(deathFxCount(puff, 'high', 1, false)).toBe(4);
    expect(deathFxCount(puff, 'high', 1.35, false)).toBe(4);
    expect(deathFxCount(puff, 'med', 0.55, false)).toBe(2);
    expect(deathFxCount({ kind: 'dust', n: 1 }, 'med', 0.3, false)).toBe(1);
  });
  it('skips the light flare and halves smoke / dust with Reduced motion', () => {
    expect(deathFxCount(glow, 'high', 1, true)).toBe(0);
    expect(deathFxCount(puff, 'high', 1, true)).toBe(2);
    expect(deathFxCount({ kind: 'dust', n: 1 }, 'high', 1, true)).toBe(1);
  });
  it('crossfades: walk frame out, death frame in, no hole in the middle', () => {
    expect(deathBlendAlphas(0, 0.15)).toEqual({ death: 0, ghost: 1 });
    expect(deathBlendAlphas(0.15, 0.15)).toEqual({ death: 1, ghost: 0 });
    expect(deathBlendAlphas(1, 0.15)).toEqual({ death: 1, ghost: 0 });
    expect(deathBlendAlphas(0.5, 0)).toEqual({ death: 1, ghost: 0 });
    for (let t = 0; t <= 0.15; t += 0.01) {
      const { death, ghost } = deathBlendAlphas(t, 0.15);
      // coverage where both overlap (death drawn over the walk frame)
      expect(death + ghost * (1 - death)).toBeGreaterThanOrEqual(0.74);
    }
  });
});

describe('EnemyLayer death clip extras', () => {
  afterEach(() => setFxPrefs({ density: 1, reduceFlashes: false }));

  const KINDS: FxKind[] = ['puff', 'ring', 'coin', 'spark', 'glow', 'flash', 'wring', 'crater', 'shard', 'orb'];

  function scene(key: string, flying: boolean, tier: 'high' | 'med' | 'low' = 'high') {
    const spec = M.enemies[key];
    const frame = RenderTexture.create({ width: 300, height: 320 });
    const walk = RenderTexture.create({ width: 200, height: 240 });
    const art = {
      key, spec, mode: 'cheap', base: walk, frames: [walk], frameAnchors: [], back: null, backAnchor: [0.5, 0.95], mound: null,
      sheet: null, attack: null, death: { frames: Array.from({ length: 18 }, () => frame), fps: 12, anchor: [0.5, 0.9] },
      tintMul: 0xffffff, scaleMul: 1, fallbackOf: null, frontFile: '',
    } as unknown as EnemyArtRuntime;
    const map = new MapView(Texture.WHITE, I19.layout2d);
    const layers = new WorldLayers(map.world);
    const fx = new FxLayer(map, layers.groundFx, layers.fx, Object.fromEntries(KINDS.map((k) => [k, Texture.WHITE])) as Record<FxKind, Texture>);
    fx.setQuality(tier);
    const loaded = { manifest: M, enemies: { [key]: art } } as unknown as LoadedArt;
    const layer = new EnemyLayer(loaded, map, layers, { shadow: Texture.WHITE } as ProcTextures, fx);
    const enemy: EnemyEntity = { ...createEnemyEntity(0), uid: 7, active: true, flying, x: 3, prevX: 3, z: -2, prevZ: -2, y: flying ? 2 : 0, prevY: flying ? 2 : 0, hp: 10, maxHp: 10 };
    layer.drawWalker(0, enemy, 1, 1 / 60, key);
    const empty = { getActiveCount: () => 0 } as unknown as ObjectPool<EnemyEntity>;
    const parent = flying ? layers.air : layers.actors;
    const before = new Set(parent.children);
    layer.playDeath(enemy.uid);
    const added = parent.children.filter((c) => !before.has(c));
    // advance like game2d.frame: the enemy layer on sim time, the FX layer on FX time + sim time
    const step = (simDt: number, fxDt = simDt) => {
      layer.syncPool(empty, 1, simDt);
      fx.update(fxDt, simDt);
    };
    return { layer, fx, step, added, frameH: 320, frameW: 300 };
  }

  function live(fx: FxLayer) {
    return (fx as unknown as { particles: { active: boolean; kind: FxKind; x: number; y: number; t: number; simClock: boolean }[] }).particles.filter((p) => p.active);
  }

  it('crossfades from the walk frame into death frame 0', () => {
    const { step, added, layer } = scene('burrower', false);
    expect(layer.deathBlends).toBe(1);
    const ghost = added.find((c) => (c as { texture?: Texture }).texture?.width === 200)!;
    const body = added.find((c) => (c as { texture?: Texture }).texture?.width === 300)!;
    expect(ghost.visible && body.visible).toBe(true);
    expect(ghost.alpha).toBe(1);
    expect(body.alpha).toBe(0);
    expect(ghost.zIndex).toBeLessThan(body.zIndex);
    step(0.09);
    expect(ghost.alpha).toBeGreaterThan(0);
    expect(ghost.alpha).toBeLessThan(1);
    expect(body.alpha).toBeGreaterThan(ghost.alpha);
    step(0); // paused: the crossfade holds
    const held = ghost.alpha;
    step(0, 0.25);
    expect(ghost.alpha).toBe(held);
    step(0.1);
    expect(ghost.visible).toBe(false);
    expect(body.alpha).toBe(1);
  });

  it('fires the healer flare at its time, on the lantern, and none on Low quality', () => {
    const { step, fx, layer, added } = scene('healer', false);
    const body = added.find((c) => (c as { texture?: Texture }).texture?.width === 300)!;
    const first = M.enemies.healer.deathFx![0];
    step(first.at - 0.02);
    expect(live(fx).filter((p) => p.kind === 'glow')).toHaveLength(0);
    step(0.03);
    const glows = live(fx).filter((p) => p.kind === 'glow');
    expect(glows.length).toBeGreaterThan(0);
    expect(glows.every((p) => p.simClock)).toBe(true);
    const g = glows[0];
    expect(g.x).toBeCloseTo(body.x + first.dx * 300 * body.scale.x, 0);
    expect(g.y).toBeCloseTo(body.y + first.dy * 320 * Math.abs(body.scale.y), 0);
    expect(g.y).toBeLessThan(body.y); // up on the figure, not at the feet
    step(1);
    expect(layer.deathFxBursts).toBe(M.enemies.healer.deathFx!.length);

    const low = scene('healer', false, 'low');
    low.step(1);
    expect(low.layer.deathFxBursts).toBe(0);
    expect(live(low.fx)).toHaveLength(0);
  });

  it('skips the flare with Reduced motion', () => {
    setFxPrefs({ density: 1, reduceFlashes: true });
    const { step, fx, layer } = scene('healer', false);
    step(1);
    expect(layer.deathFxBursts).toBe(0);
    expect(live(fx)).toHaveLength(0);
  });

  it('carries the carrier smoke down with the falling clip, and freezes it while paused', () => {
    const { step, fx, added } = scene('carrier', true);
    const body = added.find((c) => (c as { texture?: Texture }).texture?.width === 300)!;
    step(M.enemies.carrier.deathFx![0].at + 0.005);
    const smoke = live(fx).filter((p) => p.kind === 'puff');
    expect(smoke.length).toBeGreaterThan(0);
    const p = smoke[0];
    const y0 = p.y;
    const by0 = body.y;
    const t0 = p.t;
    // paused: no sim time; the FX layer still ticks other FX at a quarter speed, not these
    step(0, 0.25);
    expect(p.t).toBe(t0);
    expect(p.y).toBe(y0);
    step(0.1);
    const sink = body.y - by0;
    expect(sink).toBeGreaterThan(0); // the flyer's clip descends to its shadow
    // own drift is upward (smoke rises); the descent is added on top
    const ownRise = p.y - y0 - sink;
    expect(ownRise).toBeLessThan(0.5);
    expect(p.y - y0).toBeGreaterThan(sink - 0.1 * 320);
  });

  it('puts the runner dust on the ground line when he lands', () => {
    const { step, fx, added } = scene('runner', false);
    const body = added.find((c) => (c as { texture?: Texture }).texture?.width === 300)!;
    const dust = M.enemies.runner.deathFx!.find((f) => f.kind === 'dust')!;
    step(dust.at - 0.01);
    expect(live(fx).filter((p) => p.kind === 'puff')).toHaveLength(0);
    step(0.02);
    const puffs = live(fx).filter((p) => p.kind === 'puff');
    expect(puffs.length).toBe(dust.n);
    for (const p of puffs) expect(Math.abs(p.y - body.y)).toBeLessThan(0.06 * 320);
  });
});
