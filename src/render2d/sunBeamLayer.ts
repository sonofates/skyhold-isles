import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { ObjectPool } from '../core/pool.ts';
import { sunBeamRamp, towerStats } from '../data/towers.ts';
import type { EnemyEntity, TowerEntity } from '../sim/entities.ts';
import { HEIGHT_TO_SCREEN } from './layers.ts';
import type { MapView } from './mapView.ts';
import type { QualityTier } from './renderResolution.ts';

/**
 * Sun Lens beams, drawn procedurally (no art): per held beam a warm additive glow, a bright core and,
 * at high heat, a heat-shimmer haze; a lens orb at the muzzle that swells with heat, a heat ring
 * (the ramp indicator) around it, and an impact glow on the foe. Pools grow to the observed peak.
 *
 * Quality: `low` draws only the core, the orb and the heat ring (no glow, haze or shimmer);
 * reduced motion keeps every piece but freezes the flicker.
 */

const BEAM_TEX_W = 64;
const BEAM_TEX_H = 32;
/** Glow colour cold → hot (amber → white-gold). */
const COLD = 0xffa63d;
const HOT = 0xfff2c2;
const CORE = 0xfffbe8;
const RING = 0xffd36a;

let beamTex: Texture | null = null;
let dotTex: Texture | null = null;

/** Horizontal strip: bright along the middle row, fading to clear at the top and bottom. */
function beamTexture(): Texture {
  if (beamTex) return beamTex;
  const c = document.createElement('canvas');
  c.width = BEAM_TEX_W;
  c.height = BEAM_TEX_H;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, BEAM_TEX_H);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.5, 'rgba(255,255,255,1)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, BEAM_TEX_W, BEAM_TEX_H);
  beamTex = Texture.from(c);
  return beamTex;
}

/** Soft round glow. */
function dotTexture(): Texture {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  dotTex = Texture.from(c);
  return dotTex;
}

function mix(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const r = ((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k;
  const g = ((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k;
  const bl = (a & 255) * (1 - k) + (b & 255) * k;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

/** Heat share 0..1 of a beam slot (its ramp over the tower's top heat). Pure, unit-tested. */
export function beamHeat(t: TowerEntity, slot: number): number {
  if (!t.beam || !t.beam.uids[slot]) return 0;
  const s = towerStats(t);
  const max = s.beamRampMax ?? 0;
  return max > 0 ? sunBeamRamp(s, t.beam.times[slot]) / max : 0;
}

interface BeamView {
  readonly glow: Sprite;
  readonly core: Sprite;
  readonly haze: Sprite;
  readonly hit: Sprite;
}

interface LensView {
  readonly orb: Sprite;
  readonly ring: Graphics;
  /** Heat step the ring was last drawn for (redrawn only when it changes). */
  step: number;
}

export interface SunBeamStats {
  readonly beams: number;
  readonly lenses: number;
  readonly maxHeat: number;
}

export class SunBeamLayer {
  readonly root = new Container();
  private readonly additive = new Container();
  private readonly beams: BeamView[] = [];
  private readonly lenses: LensView[] = [];
  private usedBeams = 0;
  private usedLenses = 0;
  private time = 0;
  private maxHeat = 0;
  tier: QualityTier = 'high';
  /** Settings → Reduced motion: no flicker / shimmer. */
  calm = false;
  /** A lens just reached full heat (map px of its muzzle): game2d plays a flash there. */
  onFullHeat: ((x: number, y: number) => void) | null = null;
  /** Last frame's heat per Sun Lens tower id (full-heat edge detection). */
  private readonly lastHeat = new Map<number, number>();

  private readonly map: MapView;

  constructor(map: MapView, parent: Container) {
    this.map = map;
    this.additive.blendMode = 'add';
    this.root.addChild(this.additive);
    parent.addChild(this.root);
  }

  private beamView(i: number): BeamView {
    let v = this.beams[i];
    if (!v) {
      const mk = (tex: Texture): Sprite => {
        const s = new Sprite(tex);
        s.anchor.set(0, 0.5);
        s.visible = false;
        return s;
      };
      const hit = new Sprite(dotTexture());
      hit.anchor.set(0.5);
      hit.visible = false;
      v = { haze: mk(beamTexture()), glow: mk(beamTexture()), core: mk(beamTexture()), hit };
      this.additive.addChild(v.haze, v.glow, v.core, v.hit);
      this.beams[i] = v;
    }
    return v;
  }

  private lensView(i: number): LensView {
    let v = this.lenses[i];
    if (!v) {
      const orb = new Sprite(dotTexture());
      orb.anchor.set(0.5);
      orb.visible = false;
      const ring = new Graphics();
      ring.visible = false;
      this.additive.addChild(orb);
      this.root.addChild(ring);
      v = { orb, ring, step: -1 };
      this.lenses[i] = v;
    }
    return v;
  }

  /** Lays one stretched strip from (x1, y1) to (x2, y2), `width` px thick. */
  private strip(s: Sprite, x1: number, y1: number, x2: number, y2: number, width: number, tint: number, alpha: number): void {
    const len = Math.hypot(x2 - x1, y2 - y1);
    s.position.set(x1, y1);
    s.rotation = Math.atan2(y2 - y1, x2 - x1);
    s.scale.set(len / BEAM_TEX_W, width / BEAM_TEX_H);
    s.tint = tint;
    s.alpha = alpha;
    s.visible = true;
  }

  /**
   * Draws every held beam of every Sun Lens. `muzzle(t)` = where its light leaves (map px), `dt`
   * = frame seconds (flicker clock; 0 while paused freezes it), `alpha` = sim interpolation.
   */
  sync(
    towers: readonly TowerEntity[],
    pool: ObjectPool<EnemyEntity>,
    alpha: number,
    dt: number,
    muzzle: (t: TowerEntity) => { x: number; y: number },
  ): void {
    this.time += dt;
    const ppu = this.map.layout.pxPerUnit;
    const low = this.tier === 'low';
    const flicker = !this.calm;
    let nb = 0;
    let nl = 0;
    let maxHeat = 0;
    for (let ti = 0; ti < towers.length; ti++) {
      const t = towers[ti];
      const beam = t.beam;
      if (!beam) continue;
      const m = muzzle(t);
      let towerHeat = 0;
      let held = 0;
      for (let i = 0; i < beam.uids.length; i++) {
        const uid = beam.uids[i];
        if (!uid) continue;
        const e = pool.items[beam.poolIdx[i]];
        if (!e || !e.active || e.uid !== uid || e.hp <= 0) continue;
        held++;
        const heat = beamHeat(t, i);
        towerHeat = Math.max(towerHeat, heat);
        const ex = e.prevX + (e.x - e.prevX) * alpha;
        const ez = e.prevZ + (e.z - e.prevZ) * alpha;
        const ey = e.flying ? e.prevY + (e.y - e.prevY) * alpha : 0;
        const px = this.map.pxX(ex);
        const py = this.map.pxY(ez) - (ey + e.height * 0.5) * HEIGHT_TO_SCREEN * ppu;
        const v = this.beamView(nb++);
        const wob = flicker ? 0.88 + 0.12 * Math.sin(this.time * 31 + uid * 1.7) : 1;
        const base = ppu * (0.16 + 0.1 * heat);
        this.strip(v.core, m.x, m.y, px, py, base * 0.55 * wob, CORE, 0.95);
        if (low) {
          v.glow.visible = false;
          v.haze.visible = false;
        } else {
          this.strip(v.glow, m.x, m.y, px, py, base * (2.2 + 1.4 * heat) * wob, mix(COLD, HOT, heat), 0.38 + 0.3 * heat);
          // Heat shimmer: a wide, faint haze that breathes once the beam runs hot.
          const hot = Math.max(0, (heat - 0.6) / 0.4);
          if (hot > 0) {
            const breathe = flicker ? 0.75 + 0.25 * Math.sin(this.time * 9 + uid) : 1;
            this.strip(v.haze, m.x, m.y, px, py, base * 5.5 * breathe, HOT, 0.16 * hot);
          } else v.haze.visible = false;
        }
        const hitR = ppu * (0.35 + 0.45 * heat) * (flicker ? 0.9 + 0.1 * Math.sin(this.time * 23 + uid) : 1);
        v.hit.position.set(px, py);
        v.hit.width = v.hit.height = hitR * 2;
        v.hit.tint = mix(COLD, HOT, heat);
        v.hit.alpha = low ? 0.55 : 0.7 + 0.3 * heat;
        v.hit.visible = true;
      }
      const was = this.lastHeat.get(t.id) ?? 0;
      if (towerHeat >= 1 && was < 1 && dt > 0) this.onFullHeat?.(m.x, m.y);
      if (was !== towerHeat) this.lastHeat.set(t.id, towerHeat);
      // Lens orb + heat ring (the ramp indicator), shown while the lens holds a beam.
      if (held === 0) continue;
      maxHeat = Math.max(maxHeat, towerHeat);
      const lv = this.lensView(nl++);
      const pulse = flicker && towerHeat >= 1 ? 0.92 + 0.08 * Math.sin(this.time * 12 + t.id) : 1;
      const orbR = ppu * (0.28 + 0.22 * towerHeat) * pulse;
      lv.orb.position.set(m.x, m.y);
      lv.orb.width = lv.orb.height = orbR * 2;
      lv.orb.tint = mix(COLD, HOT, towerHeat);
      lv.orb.alpha = 0.75 + 0.25 * towerHeat;
      lv.orb.visible = true;
      const step = Math.round(towerHeat * 24);
      if (step !== lv.step) {
        lv.step = step;
        const g = lv.ring;
        g.clear();
        const r = ppu * 0.5;
        g.circle(0, 0, r).stroke({ width: Math.max(1.5, ppu * 0.06), color: 0x3a220c, alpha: 0.45 });
        if (step > 0) {
          const a0 = -Math.PI / 2;
          g.arc(0, 0, r, a0, a0 + (Math.PI * 2 * step) / 24).stroke({ width: Math.max(2, ppu * 0.09), color: step >= 24 ? HOT : RING, alpha: 0.95 });
        }
      }
      lv.ring.position.set(m.x, m.y);
      lv.ring.visible = true;
    }
    for (let i = nb; i < this.usedBeams; i++) {
      const v = this.beams[i];
      v.glow.visible = v.core.visible = v.haze.visible = v.hit.visible = false;
    }
    for (let i = nl; i < this.usedLenses; i++) {
      this.lenses[i].orb.visible = false;
      this.lenses[i].ring.visible = false;
    }
    this.usedBeams = nb;
    this.usedLenses = nl;
    this.maxHeat = maxHeat;
  }

  clear(): void {
    this.lastHeat.clear();
    for (const v of this.beams) v.glow.visible = v.core.visible = v.haze.visible = v.hit.visible = false;
    for (const l of this.lenses) {
      l.orb.visible = false;
      l.ring.visible = false;
    }
    this.usedBeams = 0;
    this.usedLenses = 0;
  }

  stats(): SunBeamStats {
    return { beams: this.usedBeams, lenses: this.usedLenses, maxHeat: this.maxHeat };
  }
}
