/**
 * Dizzy stars: a stunned foe (the hero's Gale Bell cone, the chain-lightning stun, any later stun)
 * just stops on the road, and in a crowd that reads as "nothing happened". Three small gold stars
 * now circle its head while the stun lasts and fade out over its last quarter second. Foes frozen
 * by the Frost Lantern are skipped: their icy tint already says it.
 *
 * Render only (reads `stunTimer` / `frozenTimer` from the sim, writes nothing back). One shared
 * star geometry, a fixed pool of Graphics per tier, positions rewritten each frame; no allocation
 * per frame. Reduced motion: the stars stand still (the state is information, not juice).
 */
import { Container, Graphics, GraphicsContext } from 'pixi.js';
import type { QualityTier } from '../renderResolution.ts';

/** Stars per stunned foe. */
export const STARS_PER_FOE = 3;
/** How many stunned foes wear stars at once, per tier (a Gale Bell cone in a 200-foe wave stays cheap). */
export const STUN_STAR_CAP: Readonly<Record<QualityTier, number>> = { high: 24, med: 16, low: 6 };
/** Orbit speed (rad / real s). */
export const STAR_SPIN = 5.2;
/** The stars fade out over the stun's last FADE_SEC sim seconds. */
const FADE_SEC = 0.25;
/** Star colour (warm gold, a dark rim so it reads on sand and snow). */
const STAR_FILL = 0xffe27a;
const STAR_RIM = 0x3a2412;

/** Whether a foe should wear stars this frame. */
export function wantsStars(stunTimer: number, frozenTimer: number, hp: number, burrowed: boolean): boolean {
  return stunTimer > 0 && !(frozenTimer > 0) && hp > 0 && !burrowed;
}

/** Star alpha from the stun time left (full until the last FADE_SEC, then fading to 0). */
export function starAlpha(stunLeft: number): number {
  if (!(stunLeft > 0)) return 0;
  return Math.min(1, stunLeft / FADE_SEC);
}

/** Shared result of `starOffset` (no allocation per call): read it before the next call. */
const OFF = { x: 0, y: 0, front: 1 };

/**
 * Star `i` of a foe at orbit clock `t` (real s): offset in units of the orbit radius (x across,
 * y flattened to a ring seen from above) and `front` (1 in front of the head, 0 behind it).
 * `calm` (Reduced motion) = fixed spots on the ring. `phase` spreads neighbours apart.
 */
export function starOffset(i: number, t: number, phase: number, calm: boolean): { readonly x: number; readonly y: number; readonly front: number } {
  const a = (calm ? 0.5 : t * STAR_SPIN + phase) + (i * Math.PI * 2) / STARS_PER_FOE;
  OFF.x = Math.cos(a);
  OFF.y = Math.sin(a) * 0.38;
  OFF.front = Math.sin(a) >= 0 ? 1 : 0;
  return OFF;
}

/** A five-point star of outer radius 1 (scaled per use). */
function starContext(): GraphicsContext {
  const g = new GraphicsContext();
  const pts: number[] = [];
  for (let k = 0; k < 10; k++) {
    const r = k % 2 === 0 ? 1 : 0.45;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    pts.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.poly(pts).fill({ color: STAR_FILL }).stroke({ width: 0.22, color: STAR_RIM, alpha: 0.85, join: 'round' });
  return g;
}

/** Pooled stars in map px (they ride the map fit, pan and shake). */
export class StunStars {
  private readonly stars: Graphics[] = [];
  private readonly cap: number;
  private limit: number;
  private t = 0;
  private used = 0;
  /** Foes wearing stars in the last frame (debug / QA). */
  shown = 0;

  constructor(parent: Container) {
    this.cap = STUN_STAR_CAP.high;
    this.limit = this.cap;
    const ctx = starContext();
    for (let i = 0; i < this.cap * STARS_PER_FOE; i++) {
      const s = new Graphics(ctx);
      s.visible = false;
      parent.addChild(s);
      this.stars.push(s);
    }
  }

  setTier(tier: QualityTier): void {
    this.limit = Math.min(this.cap, STUN_STAR_CAP[tier]);
  }

  /** Start a frame: advance the orbit clock (0 while paused). */
  begin(realDt: number): void {
    this.t = (this.t + realDt) % 1000;
    this.used = 0;
  }

  /** Room for another foe this frame. */
  get full(): boolean {
    return this.used >= this.limit;
  }

  /**
   * Stars around a head at map px (x, y): `r` orbit radius (px), `size` star radius (px),
   * `alpha` from `starAlpha`, `phase` per foe (its uid) so neighbours don't spin in step.
   */
  place(x: number, y: number, r: number, size: number, alpha: number, phase: number, calm: boolean): void {
    if (this.used >= this.limit) return;
    const base = this.used * STARS_PER_FOE;
    for (let i = 0; i < STARS_PER_FOE; i++) {
      const o = starOffset(i, this.t, phase, calm);
      const s = this.stars[base + i];
      s.position.set(x + o.x * r, y + o.y * r);
      // Behind the head: a little smaller and dimmer (a cheap sense of depth, no re-sorting).
      s.scale.set(size * (o.front ? 1 : 0.8));
      s.alpha = alpha * (o.front ? 1 : 0.75);
      s.rotation = calm ? 0 : this.t * 2.4 + i;
      s.visible = true;
    }
    this.used++;
  }

  /** End a frame: hide what was not placed. */
  end(): void {
    this.shown = this.used;
    for (let i = this.used * STARS_PER_FOE; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (!s.visible) break;
      s.visible = false;
    }
  }

  clear(): void {
    this.used = 0;
    this.shown = 0;
    for (const s of this.stars) s.visible = false;
  }
}
