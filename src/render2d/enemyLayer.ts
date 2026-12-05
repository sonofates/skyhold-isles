import { Sprite, Texture } from 'pixi.js';
import type { EnemyType } from '../core/types.ts';
import { ENEMY_DEFS } from '../data/enemies.ts';
import type { EnemyEntity } from '../sim/entities.ts';
import type { ObjectPool } from '../core/pool.ts';
import { mixTint, mulTint } from './artResolve.ts';
import type { DeathSheetRuntime, EnemyArtRuntime, LoadedArt } from './assets2d.ts';
import { loadEnemyArtLate } from './assets2d.ts';
import {
  createExtras,
  createSpecialAnim,
  EnemySpecials,
  KilnbackShell,
  type EnemyExtras,
  type SpecialAnim,
  type SpecialOut,
  type SpecialState,
} from './enemySpecials.ts';
import { deathBlendAlphas, deathFxCount } from './deathFx.ts';
import { fxPrefsNow, type FxLayer, type Particle } from './fxLayer.ts';
import { HEIGHT_TO_SCREEN, type WorldLayers } from './layers.ts';
import { DEFAULT_DEATH_BLEND, enemyArtFor, type DeathFx } from './manifest.ts';
import { HIT_FLASH, type FighterState, type MeleeDirector } from './meleeDirector.ts';
import { swingFrame } from './meleeAnim.ts';
import type { MapView } from './mapView.ts';
import type { ProcTextures } from './procTextures.ts';
import { cheapWalk, createAnimState, createPose, sheetSequence, sheetWalk, type AnimState, type WalkPose } from './walkAnim.ts';
import { hitPulseK, hitPulseX, hitPulseY } from './fx/hitPulse.ts';

/** Anything that walks like an enemy: the sim's EnemyEntity, or the A/B showcase walkers. */
export interface Walker extends SpecialState {
  readonly uid: number;
  readonly isDropped?: boolean;
  readonly armor?: number;
  readonly baseArmor?: number;
  readonly type: EnemyType;
  readonly flying: boolean;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly prevX: number;
  readonly prevY: number;
  readonly prevZ: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly hitFlashTimer: number;
  readonly scaleOverride: number;
  readonly burrowed: boolean;
  /** Frost Lantern freeze (sim seconds left; item only). */
  readonly frozenTimer?: number;
}

type DeathClip = DeathSheetRuntime;
interface DeathView {
  body: Sprite;
  /** The enemy's last painted walk / attack frame, fading out while death frame 0 fades in. */
  ghost: Sprite;
  ghostAlpha: number;
  clip: DeathClip | null;
  elapsed: number;
  startY: number;
  groundY: number;
  /** Crossfade seconds (0 = hard cut). */
  blend: number;
  /** The art's timed particle bursts, and the next one to fire. */
  fx: readonly DeathFx[];
  fxNext: number;
  /** Particles fired by this clip; carried with the clip while it moves (a flyer's descent). */
  readonly carriedP: Particle[];
  readonly carriedGen: number[];
  lastX: number;
  lastY: number;
}

const NO_FX: readonly DeathFx[] = [];

// A raider can be hit on the road from its spawn tick. Compress at the feet on contact.
const RAIDER_TOUCHDOWN_SEC = 0.24;
const BAR_W = 34;
const BAR_H = 5;
const HP_GREEN = 0x7cd34a;
const HP_BG = 0x3a2412;
const FROZEN_TINT = 0x86c4ff;
/** A one-frame jump this long (world units) is a teleport (blink), not a fast walk. */
const TELEPORT_UNITS = 2.2;

/** One pooled enemy sprite set (body, soft shadow, hp bar, lazily created special overlays). */
export class EnemyView {
  readonly body = new Sprite(Texture.EMPTY);
  /** Additive copy of the body shown for a few frames when a melee blow lands (white hit flash). */
  flash: Sprite | null = null;
  shell: KilnbackShell | null = null;
  readonly shadow: Sprite;
  readonly barBg = new Sprite(Texture.WHITE);
  readonly barFill = new Sprite(Texture.WHITE);
  readonly anim: AnimState;
  readonly pose: WalkPose = createPose();
  readonly ex: EnemyExtras = createExtras();
  readonly sp: SpecialAnim = createSpecialAnim();
  readonly out: SpecialOut = { tint: 0xffffff, squashY: 1, bodyAlpha: 1, bodyVisible: true, shadowAlpha: 1 };
  uid = -1;
  art: EnemyArtRuntime | null = null;
  tint = 0xffffff;
  scale = 1;
  /** Death sheets use the walk figure's pixel scale, independent of attack-sheet fitting or pose squash. */
  deathScale = 1;
  flying = false;
  nominalSpeed = 1;
  touchdownLeft = 0;
  lastX = 0;
  lastZ = 0;
  lastPx = 0;
  lastPy = 0;
  fresh = true;
  seen = -1;
  /** Index inside `EnemyLayer.activeViews` (-1 when not active). */
  activeIdx = -1;

  constructor(index: number, shadowTex: Texture) {
    this.anim = createAnimState(index * 1.37);
    this.shadow = new Sprite(shadowTex);
    this.shadow.anchor.set(0.5);
    this.body.anchor.set(0.5, 0.95);
    this.barBg.tint = HP_BG;
    this.barFill.tint = HP_GREEN;
    this.barBg.anchor.set(0, 0.5);
    this.barFill.anchor.set(0, 0.5);
    this.barBg.width = BAR_W + 3;
    this.barBg.height = BAR_H + 3;
    this.barFill.height = BAR_H;
  }
}

/**
 * Renders pooled walkers with the manifest's animation mode per art ("cheap" procedural walk or
 * "sheet" walk cycle), plus the per-enemy specials (see enemySpecials.ts). Views are indexed by
 * the sim pool index and rebound when the uid changes, so nothing is allocated while a wave runs.
 */
export class EnemyLayer {
  private readonly views: (EnemyView | undefined)[] = [];
  private readonly activeViews: EnemyView[] = [];
  private readonly viewsByUid = new Map<number, EnemyView>();
  private frameNo = 0;
  private readonly deaths: DeathView[] = [];
  /** QA counters: painted death clips started, death-clip FX bursts fired, crossfades started, and frames drawn from the side walk sequence. */
  deathsPlayed = 0;
  deathFxBursts = 0;
  deathBlends = 0;
  sideFrames = 0;
  /** QA counter: off-screen enemies culled in the last `syncPool` pass. */
  culledCount = 0;
  private readonly layoutScratch = { px: 0, py: 0, cy: 0, heightPx: 0, shadowR: 0, uiScale: 1, pxPerUnit: 1, facing: 1 };
  private readonly blendScratch = { death: 1, ghost: 0 };
  private readonly art: LoadedArt;
  private readonly map: MapView;
  private readonly layers: WorldLayers;
  private readonly tex: ProcTextures;
  private readonly hasGoalFront: boolean;
  private readonly fx: FxLayer | null;
  readonly specials: EnemySpecials;
  /** Melee fight state (facing, swings, hit flash); null in scenes without soldiers. */
  private melee: MeleeDirector | null = null;

  constructor(art: LoadedArt, map: MapView, layers: WorldLayers, tex: ProcTextures, fx: FxLayer | null = null) {
    this.art = art;
    this.map = map;
    this.hasGoalFront = map.layout.gates?.some(g => g.role === 'goal' && g.front !== null) ?? false;
    this.layers = layers;
    this.tex = tex;
    this.fx = fx;
    this.specials = new EnemySpecials(
      { overlays: layers.air, addOverlays: layers.airAdd, ground: layers.shadows, actors: layers.actors, bars: layers.bars },
      tex,
      fx,
    );
  }

  setMelee(melee: MeleeDirector | null): void {
    this.melee = melee;
  }

  /** Pre-allocates pooled enemy views during load so wave spawns allocate no sprites mid-frame. */
  prewarm(count = 160): void {
    for (let i = 0; i < count; i++) {
      this.viewFor(i);
    }
  }

  private viewFor(index: number): EnemyView {
    let v = this.views[index];
    if (!v) {
      v = new EnemyView(index, this.tex.shadow);
      this.views[index] = v;
      this.layers.shadows.addChild(v.shadow);
      this.layers.bars.addChild(v.barBg, v.barFill);
      this.setVisible(v, false);
    }
    return v;
  }

  private setVisible(v: EnemyView, on: boolean): void {
    v.body.visible = on;
    v.shadow.visible = on;
    if (!on) {
      if (v.shell) v.shell.visible = false;
      if (v.flash) v.flash.visible = false;
      v.barBg.visible = false;
      v.barFill.visible = false;
      this.specials.hideAll(v.ex);
    }
  }

  private bind(v: EnemyView, w: Walker, artOverride: string | null): void {
    if (v.uid >= 0 && this.viewsByUid.get(v.uid) === v) this.viewsByUid.delete(v.uid);
    const entry = artOverride ? { art: artOverride } : enemyArtFor(this.art.manifest, w.type, w.flying);
    if (!this.art.enemies[entry.art]) loadEnemyArtLate(this.art, entry.art);
    const art = this.art.enemies[entry.art] ?? this.art.enemies[this.art.manifest.enemyMap['*'].art];
    v.uid = w.uid;
    this.viewsByUid.set(w.uid, v);
    if (v.activeIdx < 0) {
      v.activeIdx = this.activeViews.length;
      this.activeViews.push(v);
    }
    v.art = art;
    v.tint = mulTint((entry as { tint?: number }).tint ?? 0xffffff, art.tintMul);
    v.scale = ((entry as { scale?: number }).scale ?? 1) * art.scaleMul;
    v.flying = w.flying;
    v.nominalSpeed = ENEMY_DEFS[w.type]?.speed ?? 2;
    v.fresh = true;
    v.anim.lean = 0;
    const moth = ENEMY_DEFS[w.type]?.ability?.kind === 'draft';
    v.anim.frameCursor = moth ? (w.uid * 0.618034 % 1) * (art.sheet?.seqs[0].length ?? 1) : 0;
    v.anim.seq = 0;
    v.sp.burrowK = w.burrowed ? 1 : 0;
    v.sp.dustT = 0;
    v.touchdownLeft = w.isDropped ? RAIDER_TOUCHDOWN_SEC : 0;
    const anchor = art.mode === 'sheet' ? (art.sheet?.anchor ?? art.spec.anchor) : (art.frameAnchors[0] ?? art.spec.anchor);
    v.body.anchor.set(anchor[0], anchor[1]);
    v.body.texture = Texture.EMPTY;
    this.specials.hideAll(v.ex);
    const parent = w.flying ? this.layers.air : this.layers.actors;
    if (v.shell) v.shell.visible = false;
    if (w.type === 'kilnback' && art.key === 'kilnback' && art.mode === 'sheet' && !art.fallbackOf) {
      const shell = v.shell ??= new KilnbackShell();
      if (!shell.parent) parent.addChild(shell);
      if (v.body.parent !== shell) shell.addChild(v.body);
      v.body.zIndex = 0;
      shell.visible = true;
    } else if (v.body.parent !== parent) parent.addChild(v.body);
    if (v.flash) {
      if (v.flash.parent !== parent) parent.addChild(v.flash);
      v.flash.visible = false;
    }
  }

  /** Snapshot the last painted pose before the sim recycles the enemy's pool slot. */
  playDeath(uid: number): void {
    const v = this.viewsByUid.get(uid);
    const art = v?.art ?? null;
    const clip = art?.death;
    if (!v?.body.visible || !art || !clip?.frames.length || !v.body.parent) return;

    let d: DeathView | undefined;
    for (let i = 0; i < this.deaths.length; i++) {
      if (!this.deaths[i].clip) {
        d = this.deaths[i];
        break;
      }
    }
    if (!d) {
      if (this.deaths.length >= 32) return;
      d = {
        body: new Sprite(), ghost: new Sprite(), ghostAlpha: 1, clip: null, elapsed: 0, startY: 0, groundY: 0,
        blend: 0, fx: NO_FX, fxNext: 0, carriedP: [], carriedGen: [], lastX: 0, lastY: 0,
      };
      d.ghost.visible = false;
      this.deaths.push(d);
    }
    const body = d.body;
    const parent = v.flying ? this.layers.air : this.layers.actors;
    parent.addChild(body);
    body.texture = clip.frames[0];
    const anchor = clip.anchor ?? art.sheet?.anchor ?? art.spec.anchor;
    body.anchor.set(anchor[0], anchor[1]);
    body.position.copyFrom(v.body.position);
    // Death clips face like the down walk, even when the outgoing up walk is authored the other way.
    const deathFlip = (v.anim.facing > 0) !== ((art.spec.sheet?.facing ?? art.spec.facing) !== 'left');
    body.scale.set(deathFlip ? -v.deathScale : v.deathScale, v.deathScale);
    body.zIndex = v.body.parent === v.shell ? v.shell.zIndex : v.body.zIndex;
    body.tint = v.tint;
    body.alpha = 1;
    body.visible = true;
    d.clip = clip;
    d.elapsed = 0;
    this.deathsPlayed++;
    d.startY = body.y;
    d.groundY = v.flying ? v.shadow.y : body.y;
    d.lastX = body.x;
    d.lastY = body.y;
    d.fx = art.spec.deathFx ?? NO_FX;
    d.fxNext = 0;
    d.carriedP.length = 0;
    d.carriedGen.length = 0;
    // Crossfade: the walk pose (e.g. the burrower's top-down crawl) fades out while the clip's first
    // frame (its own camera) fades in, instead of a one-frame swap.
    d.blend = art.spec.deathBlend ?? DEFAULT_DEATH_BLEND;
    const g = d.ghost;
    if (d.blend > 0 && v.body.texture !== Texture.EMPTY) {
      parent.addChild(g);
      g.texture = v.body.texture;
      g.anchor.copyFrom(v.body.anchor);
      g.scale.copyFrom(v.body.scale);
      g.rotation = v.body.rotation;
      g.position.copyFrom(body.position);
      g.tint = v.tint;
      g.zIndex = body.zIndex - 0.01;
      d.ghostAlpha = v.body.alpha;
      g.alpha = d.ghostAlpha;
      g.visible = true;
      body.alpha = 0;
      this.deathBlends++;
    } else {
      d.blend = 0;
      g.visible = false;
    }
    this.advanceDeath(d, 0);
  }

  /** Fires the clip's particle bursts that are due (clip time `d.elapsed`), placed on the clip. */
  private fireDeathFx(d: DeathView): void {
    const fx = this.fx;
    while (d.fxNext < d.fx.length && d.fx[d.fxNext].at <= d.elapsed) {
      const f = d.fx[d.fxNext++];
      if (!fx) continue;
      const n = deathFxCount(f, fx.tier, fx.density, fxPrefsNow().reduceFlashes);
      if (n <= 0) continue;
      this.deathFxBursts++;
      const b = d.body;
      const tw = b.texture.width;
      const th = b.texture.height;
      const sy = Math.abs(b.scale.y);
      // dx follows the sprite's mirroring (scale.x < 0 when the foe walked left).
      const x = b.x + f.dx * tw * b.scale.x;
      const y = b.y + f.dy * th * sy;
      const r = f.size * th * sy;
      for (let i = 0; i < n; i++) {
        const j = n > 1 ? fx.random() - 0.5 : 0;
        const k = n > 1 ? fx.random() - 0.5 : 0;
        let p: Particle | null;
        if (f.kind === 'glow') {
          p = fx.spawn('glow', x + j * r * 0.3, y + k * r * 0.3, r * (1 - 0.25 * i / n), 0, 0, f.life * (1 - 0.3 * i / n), f.tint);
        } else if (f.kind === 'puff') {
          // Smoke: rises slowly and drifts.
          p = fx.spawn('puff', x + j * r * 0.8, y + k * r * 0.5, r * (0.85 + 0.3 * fx.random()), j * r * 1.4, -r * (0.7 + 0.5 * fx.random()), f.life * (0.85 + 0.3 * fx.random()), f.tint);
        } else {
          // Dust: rolls out along the ground from the impact, barely rises.
          const side = n > 1 ? (i % 2 === 0 ? -1 : 1) : j < 0 ? -1 : 1;
          p = fx.spawn('puff', x + side * r * (0.2 + 0.5 * Math.abs(j)), y - r * 0.15, r * (0.75 + 0.35 * fx.random()), side * r * (1.8 + fx.random()), -r * 0.35, f.life * (0.85 + 0.3 * fx.random()), f.tint);
        }
        if (p) {
          p.simClock = true;
          d.carriedP.push(p);
          d.carriedGen.push(p.gen);
        }
      }
    }
  }

  private advanceDeath(d: DeathView, dt: number): void {
    const clip = d.clip!;
    d.elapsed += dt;
    const frames = d.elapsed * clip.fps;
    d.body.texture = clip.frames[Math.min(clip.frames.length - 1, Math.floor(frames))];
    const descent = Math.min(1, frames / clip.frames.length);
    d.body.y = d.startY + (d.groundY - d.startY) * descent * descent;
    const fade = Math.max(0, d.elapsed - clip.frames.length / clip.fps);
    const mix = deathBlendAlphas(d.elapsed, d.blend, this.blendScratch);
    d.body.alpha = Math.min(mix.death, Math.max(0, 1 - fade / 0.20));
    const g = d.ghost;
    if (g.visible) {
      g.y = d.body.y;
      g.alpha = d.ghostAlpha * mix.ghost;
      if (mix.ghost <= 0) g.visible = false;
    }
    // Carry this clip's particles with it (flyers sink to their shadow while the clip plays).
    const mx = d.body.x - d.lastX;
    const my = d.body.y - d.lastY;
    d.lastX = d.body.x;
    d.lastY = d.body.y;
    if (mx !== 0 || my !== 0) {
      const cp = d.carriedP;
      const cg = d.carriedGen;
      for (let i = 0; i < cp.length; i++) {
        const p = cp[i];
        if (p.active && p.gen === cg[i]) {
          p.x += mx;
          p.y += my;
        }
      }
    }
    this.fireDeathFx(d);
    if (d.body.alpha === 0 && fade > 0) {
      d.body.visible = false;
      g.visible = false;
      d.clip = null;
      d.carriedP.length = 0;
      d.carriedGen.length = 0;
    }
  }

  /** Advances every playing death clip by `dt` sim seconds (0 while paused: clips, crossfades and their FX hold). */
  private advanceDeaths(dt: number): void {
    if (dt <= 0) return;
    for (const d of this.deaths) {
      if (d.clip) this.advanceDeath(d, dt);
    }
  }

  /** Forget all bindings (new run: sim uids start over). */
  reset(): void {
    this.viewsByUid.clear();
    for (const d of this.deaths) {
      d.body.visible = false;
      d.ghost.visible = false;
      d.clip = null;
      d.carriedP.length = 0;
      d.carriedGen.length = 0;
    }
    for (let i = 0; i < this.activeViews.length; i++) {
      const v = this.activeViews[i];
      v.uid = -1;
      v.activeIdx = -1;
      this.setVisible(v, false);
    }
    this.activeViews.length = 0;
  }

  /** Draws every active enemy of a sim pool. `dt` is sim time (0 while paused). */
  syncPool(pool: ObjectPool<EnemyEntity>, alpha: number, dt: number): void {
    this.frameNo++;
    this.culledCount = 0;
    this.specials.time += dt;
    this.advanceDeaths(dt);
    const bounds = this.map.visibleMapBounds(180);
    const ppu = this.map.layout.pxPerUnit;
    const n = pool.getActiveCount();
    for (let i = 0; i < n; i++) {
      const idx = pool.getActiveIndex(i);
      const enemy = pool.items[idx];
      // Tall heads and weapons can project above a low lintel. Carry them into the
      // tunnel shadow with the feet, using remaining route distance even on crossing lanes.
      const remainingPx = (enemy.totalDist - enemy.dist) * ppu;
      const passage = this.hasGoalFront && !enemy.flying ? Math.max(0, Math.min(1, (remainingPx - 3) / 21)) : 1;
      this.drawWalker(idx, enemy, alpha, dt, null, passage * passage, bounds);
    }
    this.hideStale();
  }

  /** Begin a manual frame (A/B showcase): call drawWalker per walker, then endFrame(). */
  beginFrame(dt = 0): void {
    this.frameNo++;
    this.specials.time += dt;
  }

  endFrame(): void {
    this.hideStale();
  }

  private hideStale(): void {
    const active = this.activeViews;
    for (let i = active.length - 1; i >= 0; i--) {
      const v = active[i];
      if (v.seen !== this.frameNo) {
        if (v.uid !== -1 && this.viewsByUid.get(v.uid) === v) this.viewsByUid.delete(v.uid);
        this.setVisible(v, false);
        v.uid = -1;
        v.activeIdx = -1;
        const last = active.pop()!;
        if (i < active.length) {
          active[i] = last;
          last.activeIdx = i;
        }
      }
    }
  }

  /** Screen position (map px) of a live enemy by sim uid is not tracked; QA counts instead. */
  get viewCount(): number {
    return this.views.length;
  }

  drawWalker(
    index: number,
    w: Walker,
    alpha: number,
    dt: number,
    artOverride: string | null,
    passageAlpha = 1,
    bounds: { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number } | null = null,
  ): void {
    const v = this.viewFor(index);
    if (v.uid !== w.uid || v.art === null) this.bind(v, w, artOverride);
    else if (v.touchdownLeft > 0) v.touchdownLeft = Math.max(0, v.touchdownLeft - dt);
    const art = v.art!;
    const map = this.map;
    const ppu = map.layout.pxPerUnit;
    v.seen = this.frameNo;

    const ix = w.prevX + (w.x - w.prevX) * alpha;
    const iz = w.prevZ + (w.z - w.prevZ) * alpha;
    const iy = w.flying ? w.prevY + (w.y - w.prevY) * alpha : 0;
    const px = map.pxX(ix);
    const py = map.pxY(iz);
    if (v.fresh) {
      v.lastX = ix;
      v.lastZ = iz;
      v.lastPx = px;
      v.lastPy = py;
      v.fresh = false;
    }
    // Off-screen culling (zoomed / panned phone views): hide sprites outside the viewport margin
    // while keeping motion tracking up to date so re-entry has zero jump.
    if (bounds && (px < bounds.minX || px > bounds.maxX || py < bounds.minY || py > bounds.maxY)) {
      v.lastX = ix;
      v.lastZ = iz;
      v.lastPx = px;
      v.lastPy = py;
      this.setVisible(v, false);
      this.culledCount++;
      return;
    }
    const dwx = ix - v.lastX;
    const dwz = iz - v.lastZ;
    let moved = Math.sqrt(dwx * dwx + dwz * dwz);
    let dxImg = px - v.lastPx;
    let dyImg = py - v.lastPy;
    if (moved > TELEPORT_UNITS) {
      // Blink: the jump must not spike the stride phase, the lean or the facing.
      moved = 0;
      dxImg = 0;
      dyImg = 0;
    }
    const speedRatio = dt > 0 ? moved / dt / v.nominalSpeed : 0;
    v.lastX = ix;
    v.lastZ = iz;
    v.lastPx = px;
    v.lastPy = py;

    // In a fight: face the soldier (front view), ignore the creep of a partial hold for facing.
    const ms: FighterState | undefined = this.melee && !w.flying ? this.melee.enemy(w.uid) : undefined;
    const fighting = ms !== undefined && ms.engaged && ms.facing !== 0;
    if (fighting) {
      v.anim.facing = ms.facing;
      v.anim.seq = 0;
      dxImg = 0;
      dyImg = 0;
    }

    const ability = ENEMY_DEFS[w.type]?.ability;
    const pose = v.pose;
    let tex: Texture;
    const facesRight = art.spec.facing === 'right';
    let backView = false;
    if (art.mode === 'sheet' && art.sheet) {
      const sheet = art.sheet;
      // Each sequence has its own length and may face its own way (front clips walk down-right,
      // back clips often walk up-left).
      let seqIdx = sheetSequence(v.anim.seq, dxImg, dyImg);
      if (sheet.seqs[2]?.length && !fighting) {
        // A near-diagonal turn keeps its last view until the new direction is clear.
        const ax = Math.abs(dxImg);
        const ay = Math.abs(dyImg);
        if (ax > 0.02 && ax > ay * 1.25) seqIdx = 2;
        else if (ay <= 0.02 || ay < ax * 0.9) seqIdx = v.anim.seq;
      }
      const seq = sheet.seqs[seqIdx] ?? sheet.seqs[0];
      const spec = art.spec.sheet;
      const facing = seqIdx === 1 ? (spec?.facingUp ?? spec?.facing) : spec?.facing;
      const moth = ability?.kind === 'draft';
      // Moths keep beating their wings while slowed. A small height difference lets
      // the eyes and wings of overtaking moths separate within their targeting radius.
      const stride = moth ? undefined : spec?.stride;
      const rate = moth ? 1 + 0.18 * (w.abilityTimer ?? 0) / ability.coastSec : speedRatio;
      sheetWalk(v.anim, seq.length, sheet.fps, stride, moved, rate, dxImg, dyImg, dt, facing !== 'left', pose);
      if (moth) pose.lift = (w.uid % 3 - 1) * 0.22;
      v.anim.seq = seqIdx;
      if (seqIdx === 2) this.sideFrames++;
      tex = seq[pose.frame % seq.length];
    } else {
      cheapWalk(v.anim, art.spec.cheap, moved, speedRatio, dxImg, dyImg, dt, art.frames.length, facesRight, pose);
      // Walking away from the camera shows the back view when the art has one.
      v.anim.seq = sheetSequence(v.anim.seq, dxImg, dyImg);
      backView = v.anim.seq === 1 && art.back !== null;
      tex = backView ? art.back! : (art.frames[pose.frame] ?? art.base);
    }
    // Melee swing: the painted attack sheet when there is one (also its first frame as the
    // fighting stance between blows), else the procedural wind-up / lunge on the walk frame.
    const walkTex = tex;
    let attackFrame = -1;
    const atk = art.attack;
    if (atk && ability?.kind === 'refrain' && (w.channelTimer ?? 0) > 0) {
      const phrase = 1 - (w.channelTimer ?? 0) / ability.channelSec;
      attackFrame = Math.max(0, Math.min(atk.frames.length - 1, Math.floor(phrase * atk.frames.length)));
    } else if (ms && atk) {
      const f = swingFrame(ms.swing, atk.frames.length, atk.fps);
      if (f !== null) attackFrame = f;
      else if (fighting) attackFrame = 0;
    }
    if (atk && attackFrame >= 0) {
      tex = atk.frames[attackFrame];
      // The attack and flute poses face like the walk "down" sheet.
      pose.flip = (v.anim.facing > 0) !== ((art.spec.sheet?.facing ?? art.spec.facing) !== 'left');
      pose.rotation = 0;
      pose.scaleX = 1;
      pose.scaleY = 1;
      pose.lift = 0;
    }
    if (v.body.texture !== tex) {
      v.body.texture = tex;
      let a: readonly [number, number];
      if (attackFrame >= 0) {
        a = atk!.anchor ?? art.sheet?.anchor ?? art.spec.anchor;
      } else if (art.mode !== 'sheet') {
        a = backView ? art.backAnchor : (art.frameAnchors[pose.frame] ?? art.spec.anchor);
      } else {
        a = art.sheet?.anchor ?? art.spec.anchor;
      }
      if (v.body.anchor.x !== a[0] || v.body.anchor.y !== a[1]) v.body.anchor.set(a[0], a[1]);
    }

    const touchdown = v.touchdownLeft / RAIDER_TOUCHDOWN_SEC;
    const landingScaleY = 1 - 0.25 * touchdown;

    // Constant px scale per art (from the base sprite / sheet frame) so frames never change size.
    const heightPx = art.spec.height * ppu * v.scale * (w.scaleOverride || 1);
    const deathReference = art.sheet?.seqs[0]?.[0] ?? art.base;
    v.deathScale = heightPx / Math.max(1, art.mode === 'sheet' ? deathReference.height * 0.94 : art.base.height);
    // Attack frames use the walk sheet's px scale (same source framing), so the figure keeps its size.
    const s = (heightPx / Math.max(1, art.mode === 'sheet' ? walkTex.height * 0.94 : art.base.height)) * (attackFrame >= 0 && atk ? atk.figScale : 1);
    const liftPx = (iy * HEIGHT_TO_SCREEN + pose.lift * (1 - touchdown)) * ppu;
    const shR = art.spec.shadow * ppu * v.scale * (w.flying ? 0.85 : 1);

    // Specials: tints, overlays, burrow sink (they may change tint / alpha / squash / visibility).
    const out = v.out;
    out.tint = v.tint;
    out.squashY = 1;
    out.bodyAlpha = 1;
    out.bodyVisible = true;
    out.shadowAlpha = 1;
    const layout = this.layoutScratch;
    layout.px = px;
    layout.py = py;
    layout.cy = py - liftPx - heightPx * 0.5;
    layout.heightPx = heightPx;
    layout.shadowR = shR;
    layout.pxPerUnit = ppu;
    layout.facing = v.anim.facing;
    this.specials.apply(v.ex, v.sp, art, w, layout, dt, out);
    if (passageAlpha < 1) {
      out.bodyAlpha *= passageAlpha;
      out.shadowAlpha *= passageAlpha;
      this.specials.hideAll(v.ex);
    }
    // Frost Lantern: a frozen foe turns icy blue while its freeze lasts (the slow-only bosses take
    // the specials' frost tint through slowTimer).
    if ((w.frozenTimer ?? 0) > 0) out.tint = mixTint(out.tint, FROZEN_TINT, 0.9);
    // Hit flash: the sim's hitFlashTimer drives a warm tint (no per-sprite filters).
    if (w.hitFlashTimer > 0) out.tint = 0xff9c8c;

    // Melee: knockback jolt (render offset), swing pose (procedural, lighter over painted frames), idle bob.
    let bx = px;
    let by = py;
    // Hit pulse (fx/hitPulse.ts): a brief squash with the hit flash; none with Reduced motion.
    const hk = hitPulseK(w.hitFlashTimer, ENEMY_DEFS[w.type]?.isBoss === true);
    let sx = (1 + 0.14 * touchdown) * hitPulseX(hk);
    let sy = landingScaleY * hitPulseY(hk);
    let rot = 0;
    let lift = 0;
    if (ms) {
      bx += ms.offX * ppu;
      by += ms.offZ * ppu;
      const face = v.anim.facing;
      const p = ms.pose;
      const amt = attackFrame >= 0 ? 0.3 : 1;
      bx += face * p.forward * amt * heightPx * 0.16;
      rot = face * p.tilt * amt * 0.12;
      sx *= 1 + (p.scaleX - 1) * amt;
      sy *= 1 + (p.scaleY - 1) * amt;
      lift = p.lift * amt * heightPx;
      if (fighting && ms.swing.t < 0) {
        const b = Math.sin(ms.idle * Math.PI * 2 * 1.5);
        sy *= 1 + 0.022 * b;
        sx *= 1 - 0.01 * b;
      }
    }
    v.body.scale.set(s * pose.scaleX * sx * (pose.flip ? -1 : 1), s * pose.scaleY * sy * out.squashY);
    v.body.rotation = pose.rotation + rot;
    v.body.position.set(bx, by - liftPx - lift);
    v.body.tint = out.tint;
    v.body.alpha = out.bodyAlpha;
    v.body.visible = out.bodyVisible;
    if (v.shell && v.body.parent === v.shell) {
      v.shell.zIndex = py;
      v.shell.pose(v.body, w.armor ?? 0, w.baseArmor ?? 0, attackFrame < 0 && v.anim.seq === 2);
    } else {
      v.body.zIndex = py;
    }
    const flashK = ms && out.bodyVisible ? ms.flash / HIT_FLASH : 0;
    if (v.flash) v.flash.visible = flashK > 0;
    if (flashK > 0) {
      const fl = v.flash ??= new Sprite();
      if (!fl.parent) {
        fl.blendMode = 'add';
        (w.flying ? this.layers.air : this.layers.actors).addChild(fl);
      }
      fl.texture = v.body.texture;
      fl.anchor.copyFrom(v.body.anchor);
      fl.scale.copyFrom(v.body.scale);
      fl.rotation = v.body.rotation;
      fl.position.copyFrom(v.body.position);
      fl.zIndex = py + 0.01;
      fl.alpha = Math.min(1, flashK * 1.2) * out.bodyAlpha;
    }

    const sh = v.shadow;
    sh.visible = true;
    sh.position.set(bx, by);
    sh.scale.set((shR * 2) / 128, (shR * 0.9) / 128);
    sh.alpha = (w.flying ? 0.8 : 0.85 - Math.min(0.3, pose.lift * 2)) * out.shadowAlpha;

    const damaged = w.hp < w.maxHp && w.hp > 0 && !w.burrowed;
    v.barBg.visible = damaged;
    v.barFill.visible = damaged;
    if (damaged) {
      v.barBg.alpha = v.barFill.alpha = passageAlpha;
      const top = by - liftPx - heightPx * landingScaleY - 6;
      v.barBg.position.set(bx - BAR_W / 2 - 1.5, top);
      v.barFill.position.set(bx - BAR_W / 2, top);
      v.barFill.width = Math.max(0.5, (BAR_W * w.hp) / w.maxHp);
    }
  }
}
