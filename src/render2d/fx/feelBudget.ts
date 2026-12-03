/**
 * FX budget for busy waves (pure, no Pixi, no allocation per call).
 *
 * Every kill used to spend the same burst (7 smoke puffs + a coin + a gold pop). In a late wave
 * with 150+ foes and splash towers that fills the particle pool, and then the pool drops the NEWEST
 * effects — a boss hit or a tier-IV flourish loses to the hundredth grunt's smoke. The budget
 * spends detail where it reads:
 *
 *  - A token bucket per detail level: so many "full" kill bursts per second, then "lite" ones
 *    (fewer puffs), then a bare "trace" (one puff). Buckets refill on real time.
 *  - Load (foes on the road, particle-pool occupancy) shrinks the full / lite rates smoothly.
 *  - Bosses and elites always get the full burst (they are rare and they matter).
 *  - A multi-kill window: when many foes fall together the budget reports one "mass" moment
 *    (a single ring + chime for the whole volley) instead of a cloud of identical bursts.
 *
 * Rates per quality tier keep the low tier minimal by construction.
 */
import type { QualityTier } from '../renderResolution.ts';

export type KillDetail = 'full' | 'lite' | 'trace';

/** Puffs per kill at each detail level (before FxLayer's own density scaling). */
export const KILL_PUFFS: Readonly<Record<KillDetail, number>> = { full: 7, lite: 3, trace: 1 };

interface TierRates {
  /** Full kill bursts per second at no load (bucket capacity = the same number). */
  readonly full: number;
  /** Lite kill bursts per second at no load. */
  readonly lite: number;
  /** Armour clinks per second. */
  readonly clink: number;
}

export const TIER_RATES: Readonly<Record<QualityTier, TierRates>> = {
  high: { full: 10, lite: 18, clink: 6 },
  med: { full: 6, lite: 12, clink: 4 },
  low: { full: 2, lite: 6, clink: 0 },
};

/** Foes on the road where load starts / is total. */
export const LOAD_FOES_START = 60;
export const LOAD_FOES_FULL = 200;
/** Particle-pool occupancy where load starts / is total. */
export const LOAD_POOL_START = 0.5;
export const LOAD_POOL_FULL = 0.9;

/** Multi-kill: this many kills inside the window make one mass moment. */
export const MASS_KILLS = 6;
export const MASS_WINDOW_SEC = 0.6;
/** No second mass moment for this long after one. */
export const MASS_COOLDOWN_SEC = 1.6;

const clamp01 = (v: number): number => (v <= 0 ? 0 : v >= 1 ? 1 : v);

/** 0 (calm) .. 1 (saturated) from foes on the road and particle-pool occupancy (0..1). */
export function fxLoad(foes: number, poolOccupancy: number): number {
  const a = clamp01((foes - LOAD_FOES_START) / (LOAD_FOES_FULL - LOAD_FOES_START));
  const b = clamp01((poolOccupancy - LOAD_POOL_START) / (LOAD_POOL_FULL - LOAD_POOL_START));
  return Math.max(a, b);
}

/** A token bucket: `take()` spends one token if there is one; `refill(dt, rate)` adds rate·dt (capped at `cap`). */
export class TokenBucket {
  tokens: number;
  cap: number;
  constructor(cap: number) {
    this.cap = cap;
    this.tokens = cap;
  }
  refill(dt: number, rate: number, cap = this.cap): void {
    this.cap = cap;
    if (dt > 0 && rate > 0) this.tokens = Math.min(cap, this.tokens + dt * rate);
    else if (this.tokens > cap) this.tokens = cap;
  }
  take(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
  reset(): void {
    this.tokens = this.cap;
  }
}

export interface BudgetStats {
  full: number;
  lite: number;
  trace: number;
  mass: number;
  clinks: number;
  clinksSkipped: number;
}

export class FeelBudget {
  private readonly fullB = new TokenBucket(TIER_RATES.high.full);
  private readonly liteB = new TokenBucket(TIER_RATES.high.lite);
  private readonly clinkB = new TokenBucket(TIER_RATES.high.clink);
  private tier: QualityTier = 'high';
  /** Current load 0..1 (set by `observe`). */
  load = 0;
  /** Kill times in the multi-kill window (ring buffer of the last MASS_KILLS kills). */
  private readonly killTimes = new Float64Array(MASS_KILLS);
  private killHead = 0;
  private killCount = 0;
  private massCooldown = 0;
  private clock = 0;
  readonly stats: BudgetStats = { full: 0, lite: 0, trace: 0, mass: 0, clinks: 0, clinksSkipped: 0 };

  setTier(tier: QualityTier): void {
    if (tier === this.tier) return;
    this.tier = tier;
    const r = TIER_RATES[tier];
    this.fullB.refill(0, 0, Math.max(1, r.full));
    this.liteB.refill(0, 0, Math.max(1, r.lite));
    this.clinkB.refill(0, 0, Math.max(0, r.clink));
  }

  get qualityTier(): QualityTier {
    return this.tier;
  }

  /** Per frame: real seconds, foes on the road, particle-pool occupancy 0..1. */
  observe(dt: number, foes: number, poolOccupancy: number): void {
    this.load = fxLoad(foes, poolOccupancy);
    if (!(dt > 0)) return;
    this.clock += dt;
    if (this.massCooldown > 0) this.massCooldown = Math.max(0, this.massCooldown - dt);
    const r = TIER_RATES[this.tier];
    // Under full load the full rate drops to a fifth and the lite rate to a half.
    const k = 1 - this.load;
    this.fullB.refill(dt, r.full * (0.2 + 0.8 * k));
    this.liteB.refill(dt, r.lite * (0.5 + 0.5 * k));
    this.clinkB.refill(dt, r.clink * (0.4 + 0.6 * k));
  }

  /** How much FX this kill gets. `vip` (boss / elite) always gets the full burst. */
  killDetail(vip: boolean): KillDetail {
    if (vip) {
      this.stats.full++;
      return 'full';
    }
    if (this.fullB.take()) {
      this.stats.full++;
      return 'full';
    }
    if (this.liteB.take()) {
      this.stats.lite++;
      return 'lite';
    }
    this.stats.trace++;
    return 'trace';
  }

  /**
   * Records a kill for the multi-kill window; true when this kill completes a mass moment
   * (MASS_KILLS within MASS_WINDOW_SEC, outside the cooldown). Uses the budget's own clock.
   */
  noteKill(): boolean {
    const now = this.clock;
    this.killTimes[this.killHead] = now;
    this.killHead = (this.killHead + 1) % MASS_KILLS;
    if (this.killCount < MASS_KILLS) this.killCount++;
    if (this.killCount < MASS_KILLS || this.massCooldown > 0) return false;
    // The oldest of the last MASS_KILLS kills sits at the head now.
    const oldest = this.killTimes[this.killHead];
    if (now - oldest > MASS_WINDOW_SEC) return false;
    this.massCooldown = MASS_COOLDOWN_SEC;
    this.stats.mass++;
    return true;
  }

  /** May this resisted hit show an armour clink? */
  clink(): boolean {
    if (TIER_RATES[this.tier].clink <= 0 || !this.clinkB.take()) {
      this.stats.clinksSkipped++;
      return false;
    }
    this.stats.clinks++;
    return true;
  }

  reset(): void {
    this.fullB.reset();
    this.liteB.reset();
    this.clinkB.reset();
    this.killCount = 0;
    this.killHead = 0;
    this.massCooldown = 0;
    this.load = 0;
    this.stats.full = 0;
    this.stats.lite = 0;
    this.stats.trace = 0;
    this.stats.mass = 0;
    this.stats.clinks = 0;
    this.stats.clinksSkipped = 0;
  }
}

/**
 * Was this hit mostly turned by armour? `armor` is the foe's base armour, `damage` what got through.
 * The sim takes `max(minArmorDamage, raw − armor)`, so what got through ≤ armour / 2 means at least
 * two thirds of the raw blow was turned. (The event does not say whether a hit ignored armour; the
 * strict ratio keeps such hits — they land for more — from clinking.) Unarmoured or lightly
 * armoured foes (armour < 3) never clink.
 */
export function resistedHit(armor: number, damage: number): boolean {
  return armor >= 3 && damage > 0 && damage * 2 <= armor;
}

export type DamageTint = 'normal' | 'heavy' | 'resisted';

/**
 * The colour of a floating damage number. A number whose every merged hit was turned by armour
 * reads steel-grey ("armour held") unless it still grew big; otherwise heavy (boss / big) is gold.
 * `heavyAt` = the heavy-number threshold (settings2d.ts HEAVY_DAMAGE_THRESHOLD).
 */
export function damageTint(allResisted: boolean, heavy: boolean, amount: number, heavyAt: number): DamageTint {
  if (allResisted && amount < heavyAt) return 'resisted';
  return heavy ? 'heavy' : 'normal';
}
