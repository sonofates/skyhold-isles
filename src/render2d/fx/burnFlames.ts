/**
 * Burning foes: Mira's Kindling (and her Fire Ring) set foes alight for a couple of seconds, but
 * the only sign was the small tick numbers. Two flame tongues now lick up the body of a burning
 * foe while the burn lasts and shrink away over its last 0.3 s.
 *
 * Render only (reads the hero system's public `getEnemyBurnRemaining`). One shared flame geometry,
 * a fixed pool of Graphics per tier, positions rewritten each frame; no allocation per frame.
 * Reduced motion: the flames stand still (no flicker).
 */
import { Container, Graphics, GraphicsContext } from 'pixi.js';
import type { QualityTier } from '../renderResolution.ts';

/** Flame tongues per burning foe. */
export const FLAMES_PER_FOE = 2;
/** How many burning foes wear flames at once, per tier. */
export const BURN_FLAME_CAP: Readonly<Record<QualityTier, number>> = { high: 24, med: 16, low: 6 };
/** The flames shrink away over the burn's last FADE_SEC sim seconds. */
const FADE_SEC = 0.3;
const OUTER = 0xff7a2a;
const INNER = 0xffd65e;

/** Flame strength (alpha and height) from the burn time left: full, then shrinking to 0. */
export function flameStrength(burnLeft: number): number {
  if (!(burnLeft > 0)) return 0;
  return Math.min(1, burnLeft / FADE_SEC);
}

/** Shared result of `flicker` (no allocation per call): read it before the next call. */
const FLK = { sx: 1, sy: 1 };

/** Flicker of tongue `i` at clock `t` (real s): a fast uneven stretch; `calm` = none. */
export function flicker(i: number, t: number, phase: number, calm: boolean): { readonly sx: number; readonly sy: number } {
  if (calm) {
    FLK.sx = 1;
    FLK.sy = 1;
    return FLK;
  }
  const a = t * 17 + phase + i * 2.1;
  const k = 0.65 * Math.sin(a) + 0.35 * Math.sin(a * 2.3 + 1.1);
  FLK.sy = 1 + 0.22 * k;
  FLK.sx = 1 - 0.1 * k;
  return FLK;
}

/** A flame tongue of height 1 (base at 0, tip at -1): orange body, yellow heart. */
function flameContext(): GraphicsContext {
  const g = new GraphicsContext();
  const outer = [0, -1, 0.2, -0.62, 0.36, -0.32, 0.4, -0.1, 0.3, 0.05, 0.15, 0.12, 0, 0.14, -0.15, 0.12, -0.3, 0.05, -0.4, -0.1, -0.36, -0.32, -0.2, -0.62];
  g.poly(outer).fill({ color: OUTER, alpha: 0.85 });
  const inner: number[] = [];
  for (let k = 0; k < outer.length; k += 2) inner.push(outer[k] * 0.55, outer[k + 1] * 0.6 + 0.05);
  g.poly(inner).fill({ color: INNER, alpha: 0.95 });
  return g;
}

/** Pooled flame tongues in map px (they ride the map fit, pan and shake). */
export class BurnFlames {
  private readonly flames: Graphics[] = [];
  private readonly cap: number;
  private limit: number;
  private t = 0;
  private used = 0;
  /** Foes wearing flames in the last frame (debug / QA). */
  shown = 0;

  constructor(parent: Container) {
    this.cap = BURN_FLAME_CAP.high;
    this.limit = this.cap;
    const ctx = flameContext();
    for (let i = 0; i < this.cap * FLAMES_PER_FOE; i++) {
      const s = new Graphics(ctx);
      s.visible = false;
      parent.addChild(s);
      this.flames.push(s);
    }
  }

  setTier(tier: QualityTier): void {
    this.limit = Math.min(this.cap, BURN_FLAME_CAP[tier]);
  }

  /** Start a frame: advance the flicker clock (0 while paused). */
  begin(realDt: number): void {
    this.t = (this.t + realDt) % 1000;
    this.used = 0;
  }

  /** Room for another foe this frame. */
  get full(): boolean {
    return this.used >= this.limit;
  }

  /**
   * Flames on a body: base at map px (x, y), `spread` px between the tongues, `height` px of a
   * full tongue, `strength` from `flameStrength`, `phase` per foe (its uid).
   */
  place(x: number, y: number, spread: number, height: number, strength: number, phase: number, calm: boolean): void {
    if (this.used >= this.limit) return;
    const base = this.used * FLAMES_PER_FOE;
    for (let i = 0; i < FLAMES_PER_FOE; i++) {
      const f = flicker(i, this.t, phase, calm);
      const s = this.flames[base + i];
      const side = i === 0 ? -1 : 1;
      // The second tongue a little smaller and lower, so the pair does not read as a symmetric badge.
      const h = height * strength * (i === 0 ? 1 : 0.8);
      s.position.set(x + side * spread * 0.5, y + (i === 0 ? 0 : height * 0.08));
      s.scale.set(h * f.sx, h * f.sy);
      s.alpha = 0.35 + 0.6 * strength;
      s.visible = true;
    }
    this.used++;
  }

  /** End a frame: hide what was not placed. */
  end(): void {
    this.shown = this.used;
    for (let i = this.used * FLAMES_PER_FOE; i < this.flames.length; i++) {
      const s = this.flames[i];
      if (!s.visible) break;
      s.visible = false;
    }
  }

  clear(): void {
    this.used = 0;
    this.shown = 0;
    for (const s of this.flames) s.visible = false;
  }
}
