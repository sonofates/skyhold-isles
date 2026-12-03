/**
 * Boss footfalls: a boss arrives with a shock ring and a rumble, then walks the road as lightly as
 * a grunt. Now each footfall kicks a little dust out at its feet (left, right, left...) and every
 * second one lands with a soft low thud, so the big ones carry weight the whole way to the keep.
 *
 * Paced by road walked, not by time: a boss held by soldiers, stunned, frozen or paused takes no
 * steps; a fast one steps faster. A big jump along the road (a path reset, a blink) re-syncs
 * without a step. Render only (reads `dist` / `radius`), a fixed table of BOSS_TRACK_MAX slots, no
 * allocation per frame. Low tier: no dust; reduced motion / a busy field: one still puff per step.
 */
import type { QualityTier } from '../renderResolution.ts';

/** Slots (as many as the boss bar tracks). */
export const STEP_SLOTS = 4;
/** Road units between footfalls for a foe of this radius (world units). */
export function stepLength(radius: number): number {
  return 0.35 + 0.35 * Math.max(0, radius);
}
/** A jump along the road this large (world units, one frame) is a re-sync, not a stride. */
export const STEP_JUMP = 2.5;
/** FX load (0..1, FeelBudget.load) from which each step kicks one puff, not two. */
export const STEP_BUSY_LOAD = 0.7;
/** A thud at most this often (ms), however many bosses walk. */
export const STEP_THUD_MS = 420;

/**
 * Bosses that already leave their own trail and take no footfalls: the Glacier Warden's ice flakes,
 * the ch6 Dune Wyrm's sand furrow (a wyrm has no feet; typed as string so this holds before ch6).
 */
const OWN_TRAIL: ReadonlySet<string> = new Set(['glacier_warden', 'dune_wyrm', 'wyrm_coil']);
export function walksWithFootfalls(type: string, flying: boolean, burrowed: boolean): boolean {
  return !flying && !burrowed && !OWN_TRAIL.has(type);
}

/** Dust puffs per footfall. */
export function stepPuffs(tier: QualityTier, calm: boolean, load: number): number {
  if (tier === 'low') return 0;
  if (calm || load >= STEP_BUSY_LOAD) return 1;
  return 2;
}

/** 0 = no footfall this frame, 1 = left foot, 2 = right foot (the one that thuds). */
export type Footfall = 0 | 1 | 2;

export class BossSteps {
  private readonly uid = new Int32Array(STEP_SLOTS).fill(-1);
  private readonly last = new Float64Array(STEP_SLOTS);
  private readonly walked = new Float64Array(STEP_SLOTS);
  private readonly foot = new Uint8Array(STEP_SLOTS);
  private seen = 0;
  /** Footfalls so far (QA). */
  steps = 0;

  /** Start of a frame's scan. */
  begin(): void {
    this.seen = 0;
  }

  /**
   * A tracked boss is `dist` road units along its path this frame: returns which foot lands, if
   * one does. The first sight of a uid only takes its place (no step).
   */
  advance(uid: number, dist: number, radius: number): Footfall {
    let k = -1;
    for (let i = 0; i < STEP_SLOTS; i++) if (this.uid[i] === uid) k = i;
    if (k < 0) {
      for (let i = 0; i < STEP_SLOTS && k < 0; i++) if (this.uid[i] === -1) k = i;
      if (k < 0) return 0;
      this.uid[k] = uid;
      this.last[k] = dist;
      this.walked[k] = 0;
      this.foot[k] = 0;
      this.seen |= 1 << k;
      return 0;
    }
    this.seen |= 1 << k;
    const d = Math.abs(dist - this.last[k]);
    this.last[k] = dist;
    if (d > STEP_JUMP) {
      this.walked[k] = 0;
      return 0;
    }
    this.walked[k] += d;
    const len = stepLength(radius);
    if (this.walked[k] < len) return 0;
    // One footfall per frame at most (a 3x frame never stamps twice in one spot).
    this.walked[k] = Math.min(this.walked[k] - len, len * 0.5);
    this.foot[k] = this.foot[k] === 1 ? 2 : 1;
    this.steps++;
    return this.foot[k] as Footfall;
  }

  /** End of the scan: free the slots of bosses no longer on the road. */
  end(): void {
    for (let i = 0; i < STEP_SLOTS; i++) if (!(this.seen & (1 << i))) this.uid[i] = -1;
  }

  /** Bosses being paced right now. */
  get tracked(): number {
    let n = 0;
    for (let i = 0; i < STEP_SLOTS; i++) if (this.uid[i] !== -1) n++;
    return n;
  }

  reset(): void {
    this.uid.fill(-1);
    this.seen = 0;
    this.steps = 0;
  }
}
