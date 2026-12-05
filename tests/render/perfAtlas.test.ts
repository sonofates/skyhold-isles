import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Assets, Container, Texture, type Application, type TextureSource } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { ObjectPool } from '../../src/core/pool.ts';
import type { Level2DLayout } from '../../src/data/levels/types.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { codexEnemyUrl } from '../../src/render2d/codex2d.ts';
import { deathBlendAlphas } from '../../src/render2d/deathFx.ts';
import { getDigitAtlas, PooledNumberLabel } from '../../src/render2d/digitAtlas.ts';
import { flyingOnlyEnemyArtKeys, runEnemyTypes, waveWindowEnemyTypes } from '../../src/render2d/enemyArtSet.ts';
import { FxLayer } from '../../src/render2d/fxLayer.ts';
import { WorldLayers } from '../../src/render2d/layers.ts';
import { parseManifest } from '../../src/render2d/manifest.ts';
import { MapView } from '../../src/render2d/mapView.ts';
import { MeleeDirector } from '../../src/render2d/meleeDirector.ts';
import { PlotLayer } from '../../src/render2d/plotLayer.ts';
import { createProcTextures } from '../../src/render2d/procTextures.ts';
import { ProjectileLayer } from '../../src/render2d/projectileLayer.ts';
import { SoldierLayer } from '../../src/render2d/soldierLayer.ts';
import { loadSpecPortrait, specPortrait } from '../../src/render2d/specArt.ts';
import { warmTextureSources } from '../../src/render2d/textureWarmup.ts';
import { TowerLayer } from '../../src/render2d/towerLayer.ts';
import { GoldPops2D } from '../../src/render2d/ui/goldPops2d.ts';
import type { EnemyEntity, ProjectileEntity, TowerEntity } from '../../src/sim/entities.ts';
import type { SoldierEntity, SoldierSystem } from '../../src/sim/soldierSystem.ts';

function fakeCanvas2D() {
  const noop = () => undefined;
  const ctx = {
    createRadialGradient: () => ({ addColorStop: noop }),
    createLinearGradient: () => ({ addColorStop: noop }),
    fillRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    ellipse: noop,
    bezierCurveTo: noop,
    quadraticCurveTo: noop,
    rect: noop,
    fill: noop,
    stroke: noop,
    setLineDash: noop,
    drawImage: noop,
    scale: noop,
    save: noop,
    restore: noop,
    strokeText: noop,
    fillText: noop,
    measureText: (s: string) => ({ width: s.length * 12 }),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
  };
  return {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ctx,
    }),
  };
}

describe('procedural texture atlas & painted digit atlas', () => {
  it('packs all 22 procedural textures into one shared atlas without overlapping tiles', () => {
    vi.stubGlobal('document', fakeCanvas2D());
    try {
      const tex = createProcTextures();
      const entries = Object.entries(tex).filter(([k]) => k !== 'white');
      expect(entries.length).toBe(22);
      const sources = new Set(entries.map(([, t]) => t.source));
      expect(sources.size).toBe(1);
      const atlasW = entries[0][1].source.width;
      const atlasH = entries[0][1].source.height;
      expect(atlasW).toBe(1024);
      expect(atlasH).toBe(384);

      const rects = entries.map(([k, t]) => ({ k, x: t.frame.x, y: t.frame.y, w: t.frame.width, h: t.frame.height }));
      for (const r of rects) {
        expect(r.x, `${r.k} left gutter`).toBeGreaterThanOrEqual(4);
        expect(r.y, `${r.k} top gutter`).toBeGreaterThanOrEqual(4);
        expect(r.x + r.w, `${r.k} right bound`).toBeLessThanOrEqual(atlasW - 4);
        expect(r.y + r.h, `${r.k} bottom bound`).toBeLessThanOrEqual(atlasH - 4);
      }
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i];
          const b = rects[j];
          const sep = a.x + a.w + 4 <= b.x || b.x + b.w + 4 <= a.x || a.y + a.h + 4 <= b.y || b.y + b.h + 4 <= a.y;
          expect(sep, `${a.k} overlaps ${b.k}`).toBe(true);
        }
      }
      expect(tex.shadow.width).toBe(128);
      expect(tex.shadow.height).toBe(128);
      expect(tex.rangeDisc.width).toBe(256);
      expect(tex.frost.width).toBe(256);
      expect(tex.arrow.width).toBe(64);
      expect(tex.arrow.height).toBe(12);
      expect(tex.bolt.width).toBe(96);
      expect(tex.bolt.height).toBe(16);
      expect(tex.white).toBe(Texture.WHITE);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('formats floating numbers into pooled digit sprites sharing one atlas source', () => {
    const atlas = getDigitAtlas();
    const label = new PooledNumberLabel(atlas);
    label.setNumber(245, true, 0xffd75a);
    const visible = label.root.children.filter((c) => c.visible);
    expect(visible.length).toBe(4); // "+245"
    label.setNumber(7, false, 0xfff4dc);
    expect(label.root.children.filter((c) => c.visible).length).toBe(1); // "7"
    label.setNumber(0, false, 0xfff4dc);
    expect(label.root.children.filter((c) => c.visible).length).toBe(1); // "0"

    const parent = new Container();
    const pops = new GoldPops2D(parent);
    pops.spawn(15, 100, 200);
    expect(pops.active).toBe(1);
    expect(pops.spawned).toBe(1);
    pops.update(0.2);
    expect(pops.active).toBe(1);
    pops.update(1.0);
    expect(pops.active).toBe(0);
  });

  it('disables pointer hit-testing on WorldLayers and keeps additive FX separated on high tier', () => {
    vi.stubGlobal('document', fakeCanvas2D());
    try {
      const root = new Container();
      const layers = new WorldLayers(root);
      for (const c of [layers.groundFx, layers.plots, layers.shadows, layers.shadowsAdd, layers.actors, layers.air, layers.airAdd, layers.projectiles, layers.fx, layers.bars]) {
        expect(c.eventMode).toBe('none');
        expect(c.interactiveChildren).toBe(false);
      }

      const layout: Level2DLayout = { image: 'test', imageSize: [1024, 1024], pxPerUnit: 32, origin: [512, 512], safeArea: [0, 0, 1024, 1024] };
      const map = new MapView(Texture.WHITE, layout);
      const tex = createProcTextures();
      const fx = new FxLayer(map, layers.groundFx, layers.fx, tex);
      fx.setQuality('high');
      fx.spawn('puff', 100, 100, 20, 0, 0, 0.5, 0xffffff);
      fx.spawn('spark', 120, 100, 20, 0, 0, 0.5, 0xffffff);
      fx.beam(10, 20, 120, 80, 0xffe9b0, 3, 0.3, false);
      fx.beam(10, 20, 120, 80, 0xd45cff, 3, 0.4, true);
      fx.bolt([{ x: 0, y: 1, z: 0 }, { x: 2, y: 0.5, z: 1 }], false, 1.2);
      fx.zone(200, 200, 40, 2.0);
      expect(fx.beamsDrawn).toBe(2);
      expect(fx.boltsDrawn).toBe(1);
      // Normal and additive containers are separate children of layers.fx and layers.groundFx.
      expect(layers.fx.children.length).toBeGreaterThanOrEqual(2);
      const normalBox = layers.fx.children[0] as Container;
      const addBox = layers.fx.children[1] as Container;
      expect(normalBox.children.some((c) => c.visible && c.blendMode === 'normal')).toBe(true);
      expect(addBox.children.some((c) => c.visible && c.blendMode === 'add')).toBe(true);
      expect(normalBox.children.every((c) => !c.visible || c.blendMode === 'normal')).toBe(true);
      expect(addBox.children.every((c) => !c.visible || c.blendMode === 'add')).toBe(true);
      // Ground FX keeps normal scorches and additive flames in separate containers.
      expect(layers.groundFx.children.length).toBe(2);
      const groundNorm = layers.groundFx.children[0] as Container;
      const groundAdd = layers.groundFx.children[1] as Container;
      expect(groundNorm.children.some((c) => c.visible && c.blendMode !== 'add')).toBe(true);
      expect(groundAdd.children.some((c) => c.visible && c.blendMode === 'add')).toBe(true);
      // After advancing past lifetimes, sprite-batched bolts and beams hide cleanly.
      fx.update(1.0);
      expect(fx.stats().beams.active).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('computes visible map bounds without allocations and returns null before layout', () => {
    const layout: Level2DLayout = { image: 'test', imageSize: [2048, 1536], pxPerUnit: 32, origin: [1024, 768], safeArea: [0, 0, 2048, 1536] };
    const map = new MapView(Texture.WHITE, layout);
    expect(map.visibleMapBounds(100)).toBeNull();
    map.resize(1280, 720);
    const b1 = map.visibleMapBounds(100);
    expect(b1).not.toBeNull();
    expect(b1!.minX).toBeLessThan(b1!.maxX);
    expect(b1!.minY).toBeLessThan(b1!.maxY);
    // Reuses the same scratch bounds object across calls.
    const b2 = map.visibleMapBounds(100);
    expect(b2).toBe(b1);
  });

  it('scopes boot & endless enemy art to a sliding wave window and classifies flying-only keys', () => {
    const manifest = parseManifest(
      JSON.parse(readFileSync(join(__dirname, '../../public/art2d/manifest.json'), 'utf8')),
    );
    const i44 = getLevelById('i44');
    const full = runEnemyTypes(i44);
    const bootWin = waveWindowEnemyTypes(i44, 0, 3, false);
    expect(bootWin.size).toBeGreaterThan(0);
    expect(bootWin.size).toBeLessThan(full.size);

    const i42 = getLevelById('i42');
    const endlessWin = waveWindowEnemyTypes(i42, 31, 4, true);
    expect(endlessWin.size).toBeGreaterThan(0);
    expect(endlessWin.size).toBeLessThan(Object.keys(manifest.enemies).length);

    const flyOnly = flyingOnlyEnemyArtKeys(manifest);
    expect(flyOnly.has('draftwing')).toBe(true);
    expect(flyOnly.has('kite')).toBe(true);
    expect(flyOnly.has('carrier')).toBe(true);
    expect(flyOnly.has('raider')).toBe(false);
    expect(flyOnly.has('tempest')).toBe(false);
    expect(flyOnly.has('soldier')).toBe(false);
    expect(flyOnly.has('reedpiper')).toBe(false);

    // Codex still resolves an enemy's front portrait URL when sheet enemies skip front texture upload.
    const fakeArt = {
      manifest,
      baseUrl: '/art2d/',
      present: new Set<string>(['anim/raider-walk-down.json', 'anim/raider-walk-up.json']),
      enemies: {
        raider: {
          mode: 'sheet',
          sheet: { seqs: [[], []], fps: 10, anchor: null },
          frontFile: manifest.enemies.raider.file,
        },
      },
    } as never;
    expect(codexEnemyUrl(fakeArt, 'grunt')).toBe('/art2d/' + manifest.enemies.raider.file);
  });

  it('fast-paths MeleeDirector with zero soldiers, tracks enemy poolIndex, and reuses deathBlendAlphas scratch', () => {
    const scratch = { death: 0, ghost: 0 };
    const r = deathBlendAlphas(0.05, 0.1, scratch);
    expect(r).toBe(scratch);
    expect(r.death).toBeCloseTo(0.75, 5);
    expect(r.ghost).toBeCloseTo(0.5, 5);

    const look = {
      enemyHeight: () => 1.5,
      soldierHeight: 1.2,
      clip: () => ({ duration: 0.4, lead: 0.2 }),
      heavy: () => false,
    };
    const melee = new MeleeDirector(look);
    const pool = new ObjectPool<EnemyEntity>(8, (id) => ({
      id,
      active: false,
      uid: 0,
      type: 'grunt',
      x: 0,
      y: 0,
      z: 0,
      prevX: 0,
      prevY: 0,
      prevZ: 0,
      radius: 0.5,
      blockers: 0,
    }) as EnemyEntity);
    const e0 = pool.acquire()!;
    e0.uid = 42;
    e0.x = 5;
    e0.prevX = 5;
    const countSpy = vi.spyOn(pool, 'getActiveCount');
    const sys = { soldiers: [] as SoldierEntity[] } as SoldierSystem;
    // Zero soldiers: must not scan active enemies at all.
    melee.update(sys, pool, 1, 0.016);
    expect(countSpy).not.toHaveBeenCalled();
    expect(melee.enemy(42)).toBeUndefined();

    // Engaged soldier tracks enemy via poolIndex without scanning the whole pool.
    e0.blockers = 1;
    sys.soldiers.push({
      id: 1,
      state: 'fighting',
      x: 4,
      z: 0,
      prevX: 4,
      prevZ: 0,
      targetPoolIndex: e0.id,
      targetUid: 42,
    } as SoldierEntity);
    melee.update(sys, pool, 1, 0.016);
    expect(countSpy).not.toHaveBeenCalled();
    const est = melee.enemy(42);
    expect(est).toBeDefined();
    expect(est!.engaged).toBe(true);
    expect(est!.poolIndex).toBe(e0.id);

    // Releasing the enemy removes its melee state cleanly in O(1).
    pool.releaseAtActivePos(0);
    sys.soldiers.length = 0;
    melee.update(sys, pool, 1, 0.016);
    expect(melee.enemy(42)).toBeUndefined();
  });

  it('separates PlotLayer additive highlights from normal plot sprites', () => {
    vi.stubGlobal('document', fakeCanvas2D());
    try {
      const layout: Level2DLayout = {
        image: 'test',
        imageSize: [1024, 1024],
        pxPerUnit: 32,
        origin: [512, 512],
        safeArea: [0, 0, 1024, 1024],
        plotRadius: 1,
        plots: [{ x: 0, z: 0 }, { x: 4, z: 0 }],
      };
      const tex = createProcTextures();
      const plots = new PlotLayer(layout, { texture: Texture.WHITE, ring: null }, tex);
      expect(plots.root.children.length).toBe(4);
      const spritesBox = plots.root.children[2] as Container;
      const hiBox = plots.root.children[3] as Container;
      plots.sync(() => 'free', 0, 1, false, 0.016);
      expect(spritesBox.children.every((c) => c.blendMode !== 'add')).toBe(true);
      expect(hiBox.children.every((c) => c.blendMode === 'add')).toBe(true);
      expect(hiBox.children.filter((c) => c.visible).length).toBe(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('lazily defers MapView frame canvases until letterbox bands actually open', () => {
    let canvasesCreated = 0;
    const baseDoc = fakeCanvas2D();
    vi.stubGlobal('document', {
      createElement: () => {
        canvasesCreated++;
        return baseDoc.createElement();
      },
    });
    try {
      const layout: Level2DLayout = {
        image: 'test',
        imageSize: [1920, 1080],
        pxPerUnit: 32,
        origin: [960, 540],
        safeArea: [0, 0, 1920, 1080],
      };
      const map = new MapView(Texture.WHITE, layout);
      // Constructor builds zero frame canvases.
      expect(canvasesCreated).toBe(0);
      // Matching 16:9 viewport opens no letterbox bands -> still zero frame canvases.
      map.resize(1280, 720);
      expect(canvasesCreated).toBe(0);
      expect(map.frameInfo().backdrop).toBe('none');
      // Extreme aspect ratio (32:9) with mirrored edges disabled opens bands -> lazily builds frame textures.
      map.allowMirroredEdges = false;
      map.resize(2560, 720);
      expect(canvasesCreated).toBeGreaterThan(0);
      expect(map.frameInfo().backdrop).not.toBe('none');
      const afterFirstOpen = canvasesCreated;
      // Subsequent resizes reuse the built textures (no rebuild).
      map.resize(2500, 720);
      expect(canvasesCreated).toBe(afterFirstOpen);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('defers warmTextureSources enqueue onDone callback until queued sources upload', () => {
    vi.stubGlobal('document', { hidden: false });
    vi.stubGlobal('navigator', {});
    try {
      let ms = 0;
      const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => ms);
      const makeSrc = (resident = false) => ({
        pixelWidth: 32,
        pixelHeight: 32,
        autoGarbageCollect: true,
        _gpuData: (resident ? { 1: {} } : {}) as Record<number, object>,
      });
      const initSource = vi.fn((src: ReturnType<typeof makeSrc>) => {
        ms += 4;
        src._gpuData[1] = {};
      });
      let tick!: () => void;
      const ticker = { add: (fn: () => void) => { tick = fn; }, remove: vi.fn(), deltaMS: 16 };
      const app = { renderer: { uid: 1, texture: { initSource } }, ticker };
      const warmup = warmTextureSources(app as unknown as Application, [], () => undefined);
      tick();

      // Already-resident source fires onDone immediately.
      const instant = vi.fn();
      warmup.enqueue([makeSrc(true) as unknown as TextureSource], instant);
      expect(instant).toHaveBeenCalledOnce();

      // Pending sources defer onDone until every source in the batch uploads.
      const s1 = makeSrc(false);
      const s2 = makeSrc(false);
      const onDone = vi.fn();
      warmup.enqueue([s1, s2] as unknown as TextureSource[], onDone);
      expect(onDone).not.toHaveBeenCalled();
      tick(); // uploads s1, yields at 4ms >= SLICE_MS
      expect(onDone).not.toHaveBeenCalled();
      tick(); // uploads s2 -> batch complete
      expect(onDone).toHaveBeenCalledOnce();
      nowSpy.mockRestore();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('defers SoldierLayer flag/slash canvases at boot and mounts slashes in FxLayer.additiveLayer', () => {
    const baseDoc = fakeCanvas2D();
    let canvasesCreated = 0;
    vi.stubGlobal('document', {
      createElement: () => {
        canvasesCreated++;
        return baseDoc.createElement();
      },
    });
    try {
      const root = new Container();
      const layers = new WorldLayers(root);
      const layout: Level2DLayout = { image: 'test', imageSize: [1024, 1024], pxPerUnit: 32, origin: [512, 512], safeArea: [0, 0, 1024, 1024] };
      const map = new MapView(Texture.WHITE, layout);
      const tex = createProcTextures();
      const fx = new FxLayer(map, layers.groundFx, layers.fx, tex);
      const fakeArt = {
        enemies: {
          soldier: {
            mode: 'sheet',
            base: Texture.EMPTY,
            frames: [Texture.EMPTY],
            frameAnchors: [[0.5, 0.9]],
            sheet: null,
            spec: { cheap: { bob: 0, squash: 0, lean: 0, stride: 1, rock: 0 }, facing: 'right', height: 1.3, shadow: 0.4 },
            attack: null,
          },
        },
        manifest: { enemyMap: { '*': { art: 'soldier' } } },
      } as never;
      const before = canvasesCreated;
      const soldiers = new SoldierLayer(fakeArt, map, layers, tex, fx);
      // Zero procedural canvases created at construction when manifest soldier exists.
      expect(canvasesCreated).toBe(before);
      expect(soldiers.hasFlagTexture).toBe(false);
      expect(fx.additiveLayer.children.length).toBe(0);

      // Firing a meleeHit lazily creates the slash sprite inside fx.additiveLayer (not at the end of layers.fx).
      const fromSpy = vi.spyOn(Texture, 'from').mockReturnValue(Texture.WHITE);
      try {
        const ev = new EventBus();
        soldiers.wire(ev);
        ev.emit('meleeHit', { attacker: 'soldier', attackerId: 1, targetId: 2, x: 0, z: 0, targetX: 1, targetZ: 0, damage: 10, killed: false, cleave: false, sweep: false, struck: 1 });
        expect(fromSpy).toHaveBeenCalledOnce();
        expect(canvasesCreated).toBe(before + 1);
        expect(fx.additiveLayer.children.some((c) => c.visible && c.blendMode === 'add')).toBe(true);
      } finally {
        fromSpy.mockRestore();
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('tracks active ProjectileLayer views compactly and hides them cleanly once released', () => {
    vi.stubGlobal('document', fakeCanvas2D());
    try {
      const root = new Container();
      const layers = new WorldLayers(root);
      const layout: Level2DLayout = { image: 'test', imageSize: [1024, 1024], pxPerUnit: 32, origin: [512, 512], safeArea: [0, 0, 1024, 1024] };
      const map = new MapView(Texture.WHITE, layout);
      map.resize(1280, 720);
      const tex = createProcTextures();
      const projLayer = new ProjectileLayer(map, layers.projectiles, layers.shadows, tex, () => 1);
      projLayer.prewarm(32);

      const pool = new ObjectPool<ProjectileEntity>(32, (id) => ({
        id,
        active: false,
        towerId: 1,
        towerType: 'cannon',
        x: 0,
        y: 1,
        z: 0,
        prevX: 0,
        prevY: 1,
        prevZ: 0,
        startX: 0,
        startY: 1,
        startZ: 0,
        progress: 0.2,
        duration: 0.5,
        parabolic: false,
      }) as ProjectileEntity);
      pool.acquire();
      projLayer.sync(pool, 1);
      expect(layers.projectiles.children.filter((c) => c.visible).length).toBe(1);
      expect(layers.shadows.children.filter((c) => c.visible).length).toBe(1);

      pool.releaseAtActivePos(0);
      projLayer.sync(pool, 1);
      expect(layers.projectiles.children.filter((c) => c.visible).length).toBe(0);
      expect(layers.shadows.children.filter((c) => c.visible).length).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('refreshes legacy non-ring TowerLayer sprites once lazy tier textures swap in', () => {
    vi.stubGlobal('document', fakeCanvas2D());
    try {
      const root = new Container();
      const layers = new WorldLayers(root);
      const layout: Level2DLayout = { image: 'test', imageSize: [1024, 1024], pxPerUnit: 32, origin: [512, 512], safeArea: [0, 0, 1024, 1024] };
      const map = new MapView(Texture.WHITE, layout);
      map.resize(1280, 720);
      const tex = createProcTextures();
      const t1Tex = Texture.WHITE;
      const t2Tex = new Texture({ source: Texture.WHITE.source });
      const tiers: Texture[] = [t1Tex, t1Tex, t1Tex];
      const fakeArt = {
        baseUrl: '/art2d/',
        towers: {
          archer: {
            tiers,
            tierFiles: ['t1.webp', 't1.webp', 't1.webp'],
            rings: [null, null, null],
            attack: [null, null, null],
            idle: [null, null, null],
            turrets: [null, null, null],
            tint: 0xffffff,
            spec: { anchor: [0.5, 0.9], height: 3, muzzleFrac: 0.7, muzzlePx: [null, null, null], ring: [null, null, null] },
          },
        },
      } as never;
      const towerLayer = new TowerLayer(fakeArt, map, layers, tex);
      const tower = {
        id: 7,
        type: 'archer',
        tier: 2,
        x: 0,
        z: 0,
        col: 0,
        popAnimTimer: 0,
        stunTimer: 0,
        auraRate: 0,
        auraRange: 0,
        cooldownTimer: 1,
        targetYaw: 0,
      } as TowerEntity;

      // Sync once while T2 still falls back to T1.
      towerLayer.sync([tower], 0.016);
      const sprite = layers.actors.children[0] as { texture: Texture };
      expect(sprite.texture).toBe(t1Tex);

      // Lazy static load finishes and replaces tiers[1] without t.tier changing again.
      tiers[1] = t2Tex;
      towerLayer.sync([tower], 0.016);
      expect(sprite.texture).toBe(t2Tex);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('defers Tier-IV specialization portrait publication until warmup onDone runs', async () => {
    const fakeTex = new Texture({ source: Texture.WHITE.source });
    const loadSpy = vi.spyOn(Assets, 'load').mockResolvedValue(fakeTex);
    const id = 'perf_test_spec_branch';
    let releaseUpload: (() => void) | null = null;
    let queuedCount = 0;
    try {
      const fakeArt = {
        baseUrl: '/art2d/',
        manifest: { specPortraits: { [id]: 'towers/test_spec.webp' } },
      } as never;
      const promise = loadSpecPortrait(fakeArt, id, (sources, onDone) => {
        queuedCount = sources.length;
        releaseUpload = onDone;
      });
      await Promise.resolve();
      await Promise.resolve();
      expect(queuedCount).toBe(1);
      expect(specPortrait(id)).toBeNull();
      expect(releaseUpload).not.toBeNull();
      releaseUpload!();
      const loaded = await promise;
      expect(loaded).toBe(fakeTex);
      expect(specPortrait(id)).toBe(fakeTex);
    } finally {
      loadSpy.mockRestore();
    }
  });
});
