/**
 * Bonus coins that fly to the gold counter. When a wave bonus or an early-call bonus is paid, a
 * few coins hop out of the horn, arc over and drop into the gold counter on the HUD plaque; each
 * landing taps the counter (a small bump) and ticks a rising note, so the eye follows the money
 * to where it is kept.
 *
 * Only for the purse-sized payouts (at most one per wave): kill bounties keep rising in place,
 * because a flying coin per kill would add motion in exactly the busy case the FX budget calms.
 *
 * Render only, in screen space (the HUD's space). A fixed pool of sprites made up front; no
 * allocation per launch or per frame. Pure parts (`coinCount`, `flightAt`) are tested.
 */
import { Container, Sprite, type Texture } from 'pixi.js';
import type { QualityTier } from '../renderResolution.ts';

/** Sprites in the pool (two payouts can overlap: an early call right after a wave clear). */
export const COIN_POOL = 12;
/** Coins for one payout: at least / at most / at most on the low tier. */
export const COIN_MIN = 3;
export const COIN_MAX = 7;
export const COIN_MAX_LOW = 3;
/** One coin's trip (real s) and the gap between two coins leaving the horn. */
export const FLIGHT_SEC = 0.62;
export const STAGGER_SEC = 0.07;
/** Gold per extra coin above the minimum. */
const GOLD_PER_COIN = 12;

/** How many coins a payout of `amount` gold sends (0 = none). */
export function coinCount(amount: number, tier: QualityTier): number {
  if (!(amount > 0)) return 0;
  const n = Math.min(COIN_MAX, COIN_MIN + Math.floor(amount / GOLD_PER_COIN));
  return tier === 'low' ? Math.min(COIN_MAX_LOW, n) : n;
}

/** Shared result of `flightAt` (no allocation per call): read it before the next call. */
const AT = { x: 0, y: 0, scale: 1, alpha: 1 };

/**
 * Where coin `i` of a flight is at `k` (0..1 of its trip) from (x0, y0) to (x1, y1), with an arc
 * `lift` px high. Each coin fans out a little to its own side first (by index), then homes in:
 * a quadratic curve through a lifted control point, eased in so it speeds into the counter.
 * Scale pops up at the start and shrinks into the slot; alpha fades only in the last few percent.
 */
export function flightAt(k: number, i: number, x0: number, y0: number, x1: number, y1: number, lift: number): { readonly x: number; readonly y: number; readonly scale: number; readonly alpha: number } {
  const t = k <= 0 ? 0 : k >= 1 ? 1 : k;
  // Fan: -1, +1, -2, +2, ... (index 0 straight up) times a small side step.
  const side = i === 0 ? 0 : (i % 2 === 1 ? -1 : 1) * Math.ceil(i / 2);
  const cx = x0 + (x1 - x0) * 0.2 + side * lift * 0.28;
  const cy = Math.min(y0, y1) - lift - Math.abs(side) * lift * 0.08;
  // Ease-in-out on the path parameter, biased to finish fast.
  const s = t * t * (2.4 - 1.4 * t);
  const u = 1 - s;
  AT.x = u * u * x0 + 2 * u * s * cx + s * s * x1;
  AT.y = u * u * y0 + 2 * u * s * cy + s * s * y1;
  AT.scale = t < 0.15 ? 0.55 + 0.55 * (t / 0.15) : 1.1 - 0.45 * ((t - 0.15) / 0.85);
  AT.alpha = t > 0.92 ? (1 - t) / 0.08 : 1;
  return AT;
}

interface Coin {
  readonly sprite: Sprite;
  /** Real seconds since launch (negative = still waiting its turn). */
  t: number;
  index: number;
  x0: number;
  y0: number;
  live: boolean;
}

export class CoinFlight {
  readonly root = new Container();
  private readonly coins: Coin[] = [];
  private target = { x: 0, y: 0 };
  private size = 24;
  private lift = 60;
  private tier: QualityTier = 'high';
  /** Coins in the air (QA / tests). */
  active = 0;
  /** Coins that reached the counter since the last clear (QA / tests). */
  landed = 0;
  /** Called once per coin as it lands, with its index in the flight (0 first). */
  onLand: (index: number) => void = () => {};

  constructor(tex: Texture) {
    this.root.eventMode = 'none';
    for (let i = 0; i < COIN_POOL; i++) {
      const s = new Sprite(tex);
      s.anchor.set(0.5);
      s.visible = false;
      this.root.addChild(s);
      this.coins.push({ sprite: s, t: 0, index: 0, x0: 0, y0: 0, live: false });
    }
  }

  setTier(tier: QualityTier): void {
    this.tier = tier;
  }

  /** Screen size of a coin (css px) and the arc height, from the HUD's number font. */
  setSize(coinPx: number): void {
    this.size = Math.max(12, coinPx);
    this.lift = Math.max(36, coinPx * 2.6);
  }

  /** Where the coins land (the gold counter, screen px). Read at landing time, so a resize mid-flight still lands right. */
  setTarget(x: number, y: number): void {
    this.target.x = x;
    this.target.y = y;
  }

  /** Sends the coins for `amount` gold from (x, y). Returns how many left (0: nothing to show). */
  launch(amount: number, x: number, y: number): number {
    const want = coinCount(amount, this.tier);
    let sent = 0;
    for (let i = 0; i < this.coins.length && sent < want; i++) {
      const c = this.coins[i];
      if (c.live) continue;
      c.live = true;
      c.t = -sent * STAGGER_SEC;
      c.index = sent;
      c.x0 = x;
      c.y0 = y;
      c.sprite.visible = false;
      sent++;
    }
    this.active += sent;
    return sent;
  }

  /** Per frame, real seconds (0 while paused: the coins wait in the air). */
  update(dt: number): void {
    if (this.active === 0) return;
    const tx = this.target.x;
    const ty = this.target.y;
    const texH = Math.max(1, this.coins[0].sprite.texture.height);
    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if (!c.live) continue;
      c.t += dt;
      if (c.t < 0) continue;
      const k = c.t / FLIGHT_SEC;
      if (k >= 1) {
        c.live = false;
        c.sprite.visible = false;
        this.active--;
        this.landed++;
        this.onLand(c.index);
        continue;
      }
      const p = flightAt(k, c.index, c.x0, c.y0, tx, ty, this.lift);
      const s = c.sprite;
      s.visible = true;
      s.position.set(p.x, p.y);
      s.scale.set((this.size * p.scale) / texH);
      s.alpha = p.alpha;
    }
  }

  /** New run / teardown: everything in the air is dropped (no landings fire). */
  clear(): void {
    for (const c of this.coins) {
      c.live = false;
      c.sprite.visible = false;
    }
    this.active = 0;
    this.landed = 0;
  }
}
