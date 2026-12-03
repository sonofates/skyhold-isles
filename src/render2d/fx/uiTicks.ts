/**
 * Soft UI ticks for the battle screen. Pause / speed / the build ring can change from a HUD button,
 * a key, the tray or a menu, so instead of hooking every source this watches the resulting state
 * once per frame and reports the change. One tick per frame at most (pause / resume, then a
 * refused press, speed, ring open, token preview, a cooldown ending). While `live` is false (end board, replay seek, first frame of a run) changes are
 * only recorded, never voiced. Pure.
 */
export type UiTick = 'pause' | 'resume' | 'speed' | 'open' | 'select' | 'deny' | 'ready';

/** `ringPlot` value for "the hero is selected" (no ring open): selecting it ticks like a ring opening. */
export const HERO_SELECT_KEY = 1_000_000;

/** How long a refused ring token shakes its head (s). */
export const DENY_WIGGLE_S = 0.32;

/**
 * Sideways offset of a ring token the player could not buy, as a fraction of the token radius,
 * `t` s after the tap: three damped swings (peak ~0.13), 0 outside the window and always 0 with
 * Reduced motion.
 */
export function denyWiggle(t: number, reducedMotion: boolean): number {
  if (reducedMotion || !(t >= 0) || t >= DENY_WIGGLE_S) return 0;
  const k = 1 - t / DENY_WIGGLE_S;
  return Math.sin((t / DENY_WIGGLE_S) * Math.PI * 6) * 0.16 * k * k;
}

export class UiTickWatch {
  private paused: boolean | null = null;
  private speed = 0;
  private ring = -1;
  private selects = 0;
  private denies = 0;
  private readies = 0;
  /** Ticks reported so far (QA / tests). */
  count = 0;

  /**
   * `ringPlot` = the plot the build/tower ring is open on, or -1 when closed; `ringSelects` = the
   * ring's running count of first-tap previews; `denies` = refused presses (ring + DOM "nope",
   * summed); `readies` = cooldowns that ended (fx/uiCue.ts).
   */
  observe(paused: boolean, speed: number, ringPlot: number, live: boolean, ringSelects = 0, denies = 0, readies = 0): UiTick | null {
    const first = this.paused === null;
    const pauseChanged = !first && paused !== this.paused;
    const speedChanged = !first && speed !== this.speed;
    const opened = !first && ringPlot >= 0 && ringPlot !== this.ring;
    const selected = !first && ringSelects !== this.selects;
    const denied = !first && denies !== this.denies;
    const ready = !first && readies !== this.readies;
    this.paused = paused;
    this.speed = speed;
    this.ring = ringPlot;
    this.selects = ringSelects;
    this.denies = denies;
    this.readies = readies;
    if (!live) return null;
    const tick: UiTick | null = pauseChanged
      ? paused ? 'pause' : 'resume'
      : denied ? 'deny' : speedChanged ? 'speed' : opened ? 'open' : selected ? 'select' : ready ? 'ready' : null;
    if (tick) this.count++;
    return tick;
  }

  /** New run: forget the old state so the first frame does not tick. */
  reset(): void {
    this.paused = null;
    this.speed = 0;
    this.ring = -1;
  }
}
