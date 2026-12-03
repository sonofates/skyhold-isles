/**
 * Soft UI ticks for the battle screen. Pause / speed / the build ring can change from a HUD button,
 * a key, the tray or a menu, so instead of hooking every source this watches the resulting state
 * once per frame and reports the change. One tick per frame at most (pause wins over speed wins
 * over the ring). While `live` is false (end board, replay seek, first frame of a run) changes are
 * only recorded, never voiced. Pure.
 */
export type UiTick = 'pause' | 'resume' | 'speed' | 'open';

export class UiTickWatch {
  private paused: boolean | null = null;
  private speed = 0;
  private ring = -1;
  /** Ticks reported so far (QA / tests). */
  count = 0;

  /** `ringPlot` = the plot the build/tower ring is open on, or -1 when closed. */
  observe(paused: boolean, speed: number, ringPlot: number, live: boolean): UiTick | null {
    const first = this.paused === null;
    const pauseChanged = !first && paused !== this.paused;
    const speedChanged = !first && speed !== this.speed;
    const opened = !first && ringPlot >= 0 && ringPlot !== this.ring;
    this.paused = paused;
    this.speed = speed;
    this.ring = ringPlot;
    if (!live) return null;
    const tick: UiTick | null = pauseChanged ? (paused ? 'pause' : 'resume') : speedChanged ? 'speed' : opened ? 'open' : null;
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
