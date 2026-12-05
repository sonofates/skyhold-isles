/**
 * Render-side time dilation for a dramatic beat (pure). The game multiplies each frame's real
 * seconds by `scale()` before handing them to the fixed-step stepper, so the sim still runs the
 * same fixed ticks in the same order — only fewer per real second. Replays, hashes and saves never
 * see it. Used for the island's final blow: the last foe's death plays at ~third speed, then the
 * board comes up.
 *
 * Shape: a quick ease down (EASE_IN s) to `floor`, a hold, and an ease back to 1 over EASE_OUT s.
 * A new trigger while one runs only extends it (never deeper than the lower floor, never longer
 * than MAX_SEC in total).
 */
export const SLOWMO_EASE_IN = 0.06;
export const SLOWMO_EASE_OUT = 0.25;
export const SLOWMO_MAX_SEC = 1.6;
/** Never slower than this (a frozen-looking game reads as a hitch, not a beat). */
export const SLOWMO_MIN_FLOOR = 0.2;

export class SlowMo {
  /** Real seconds since the beat began; -1 = idle. */
  private t = -1;
  private dur = 0;
  private floor = 1;
  triggers = 0;

  get active(): boolean {
    return this.t >= 0;
  }

  /** Starts (or extends) a beat of `durationSec` real seconds at `floor` speed. */
  trigger(durationSec: number, floor: number): void {
    const f = Math.max(SLOWMO_MIN_FLOOR, Math.min(1, floor));
    const d = Math.max(0, Math.min(SLOWMO_MAX_SEC, durationSec));
    if (!(d > 0) || f >= 1) return;
    this.triggers++;
    if (this.t < 0) {
      this.t = 0;
      this.dur = d;
      this.floor = f;
      return;
    }
    this.floor = Math.min(this.floor, f);
    this.dur = Math.min(SLOWMO_MAX_SEC, Math.max(this.dur, this.t + d));
  }

  /** The time scale at the current point (1 when idle). */
  scale(): number {
    if (this.t < 0) return 1;
    const t = this.t;
    const out = Math.max(SLOWMO_EASE_IN, this.dur - SLOWMO_EASE_OUT);
    if (t < SLOWMO_EASE_IN) return 1 - (1 - this.floor) * (t / SLOWMO_EASE_IN);
    if (t < out) return this.floor;
    const k = Math.min(1, (t - out) / SLOWMO_EASE_OUT);
    // Smoothstep back to full speed.
    return this.floor + (1 - this.floor) * k * k * (3 - 2 * k);
  }

  /** Advances by real seconds and returns the scale to apply to this frame. */
  step(realDt: number): number {
    if (this.t < 0) return 1;
    const s = this.scale();
    if (realDt > 0) this.t += realDt;
    if (this.t >= this.dur) this.t = -1;
    return s;
  }

  reset(): void {
    this.t = -1;
    this.dur = 0;
    this.floor = 1;
  }
}
