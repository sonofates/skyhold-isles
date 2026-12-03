/**
 * The castle smoke's own puffs (castleSmoke.ts decides when and where; this draws them). A small
 * fixed pool of Graphics sharing one soft-blob geometry, so a busy battle that fills the shared FX
 * pool never drops the plume, and the plume gets a curve the generic puff lacks: it fades in, holds,
 * then thins out, and its colour lifts from the vent's soot to a pale grey as it rises (dark smoke
 * alone vanishes over dark ground). Embers are small additive dots that cool and fade.
 *
 * No allocation per puff or per frame; positions rewritten each frame. Pure helpers are exported
 * for tests.
 */
import { Container, Graphics, GraphicsContext } from 'pixi.js';
import type { QualityTier } from '../renderResolution.ts';

/** Puffs alive at once per tier (rate × life stays under it; the oldest is reused when full). */
export const PLUME_CAP: Readonly<Record<QualityTier, number>> = { high: 22, med: 16, low: 9 };
export const EMBER_CAP = 6;

/** Alpha over a puff's life (k 0..1): quick fade in, hold, long thin out. */
export function plumeAlpha(k: number): number {
  if (!(k > 0) || k >= 1) return 0;
  if (k < 0.15) return k / 0.15;
  if (k < 0.45) return 1;
  return (1 - k) / 0.55;
}

/** Linear blend of two 0xRRGGBB colours. */
export function mixColour(a: number, b: number, t: number): number {
  const u = t <= 0 ? 0 : t >= 1 ? 1 : t;
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * u;
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * u;
  const bl = (a & 255) + ((b & 255) - (a & 255)) * u;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

/** Smoke lifts to this pale grey as it rises. */
export const SMOKE_PALE = 0xc6bfb6;

/** A soft blob of radius 1: stacked discs, denser to the middle. */
function blobContext(): GraphicsContext {
  const g = new GraphicsContext();
  g.circle(0, 0, 1).fill({ color: 0xffffff, alpha: 0.34 });
  g.circle(0.05, -0.08, 0.78).fill({ color: 0xffffff, alpha: 0.4 });
  g.circle(-0.08, 0.02, 0.55).fill({ color: 0xffffff, alpha: 0.45 });
  g.circle(0.1, -0.12, 0.3).fill({ color: 0xffffff, alpha: 0.4 });
  return g;
}

function emberContext(): GraphicsContext {
  const g = new GraphicsContext();
  g.circle(0, 0, 1).fill({ color: 0xffffff, alpha: 0.35 });
  g.circle(0, 0, 0.5).fill({ color: 0xffffff, alpha: 0.95 });
  return g;
}

interface Puff {
  readonly g: Graphics;
  t: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  tint: number;
  ember: boolean;
}

/** Pooled castle smoke in map px (rides the map fit, pan and shake). */
export class SmokePlume {
  readonly root = new Container();
  private readonly puffs: Puff[] = [];
  private readonly embers: Puff[] = [];
  private limit = PLUME_CAP.high;
  private next = 0;
  private nextEmber = 0;
  /** Puffs alive right now (QA). */
  alive = 0;

  constructor(parent: Container) {
    this.root.label = 'castle-smoke';
    this.root.eventMode = 'none';
    const blob = blobContext();
    const ember = emberContext();
    for (let i = 0; i < PLUME_CAP.high; i++) this.puffs.push(this.make(blob, false));
    for (let i = 0; i < EMBER_CAP; i++) this.embers.push(this.make(ember, true));
    parent.addChild(this.root);
  }

  private make(ctx: GraphicsContext, ember: boolean): Puff {
    const g = new Graphics(ctx);
    g.visible = false;
    if (ember) g.blendMode = 'add';
    this.root.addChild(g);
    return { g, t: 0, life: 0, x: 0, y: 0, vx: 0, vy: 0, size: 1, tint: 0xffffff, ember };
  }

  setTier(tier: QualityTier): void {
    this.limit = PLUME_CAP[tier];
    for (let i = this.limit; i < this.puffs.length; i++) {
      this.puffs[i].life = 0;
      this.puffs[i].g.visible = false;
    }
    if (this.next >= this.limit) this.next = 0;
  }

  /** One puff (or ember). Full pool: the oldest slot is reused (round robin). */
  spawn(ember: boolean, x: number, y: number, size: number, vx: number, vy: number, life: number, tint: number): void {
    let p: Puff;
    if (ember) {
      p = this.embers[this.nextEmber];
      this.nextEmber = (this.nextEmber + 1) % this.embers.length;
    } else {
      p = this.puffs[this.next];
      this.next = (this.next + 1) % this.limit;
    }
    p.t = 0;
    p.life = life;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.tint = tint;
    p.g.visible = true;
    this.place(p);
  }

  /** Advance `dt` sim seconds (0 while paused: everything holds still). */
  update(dt: number): void {
    let alive = 0;
    for (let i = 0; i < this.limit; i++) alive += this.step(this.puffs[i], dt) ? 1 : 0;
    for (let i = 0; i < this.embers.length; i++) this.step(this.embers[i], dt);
    this.alive = alive;
  }

  private step(p: Puff, dt: number): boolean {
    if (!(p.life > 0)) return false;
    if (dt > 0) {
      p.t += dt;
      if (p.t >= p.life) {
        p.life = 0;
        p.g.visible = false;
        return false;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Smoke slows as it rises and spreads; embers keep floating.
      if (!p.ember) p.vy *= 1 - dt * 0.25;
      this.place(p);
    }
    return true;
  }

  private place(p: Puff): void {
    const k = p.t / p.life;
    const g = p.g;
    g.position.set(p.x, p.y);
    if (p.ember) {
      g.scale.set(p.size * (1 - 0.4 * k));
      g.alpha = k < 0.6 ? 1 : (1 - k) / 0.4;
      g.tint = mixColour(p.tint, 0xff5a2a, k);
      return;
    }
    g.scale.set(p.size * (1 + k * 1.3), p.size * (0.9 + k * 1.1));
    g.alpha = plumeAlpha(k);
    // The soot holds through the fade-in, then lifts.
    g.tint = mixColour(p.tint, SMOKE_PALE, (k - 0.2) * 1.5);
  }

  clear(): void {
    for (const p of this.puffs) {
      p.life = 0;
      p.g.visible = false;
    }
    for (const p of this.embers) {
      p.life = 0;
      p.g.visible = false;
    }
    this.alive = 0;
  }
}
