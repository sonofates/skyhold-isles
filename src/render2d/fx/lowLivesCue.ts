/**
 * When to sound the low-lives heartbeat: the frame lives drop *into* the low band
 * (`livesLow`, the same rule as the red edge pulse in ui/lowLives2d.ts) — not at the start of a run
 * that begins low, not again while they stay low, and again only after they left the band (a
 * life back) and dropped into it once more. Pure.
 */
import { livesLow } from '../ui/lowLives2d.ts';

export class LowLivesCue {
  private last = Number.NaN;
  private low = false;
  fired = 0;

  /** Feed once per frame; true on the frame lives fall into the low band. */
  observe(lives: number, start: number, active: boolean): boolean {
    const nowLow = active && livesLow(lives, start);
    const dropped = Number.isFinite(this.last) && lives < this.last;
    const fire = nowLow && !this.low && dropped;
    this.low = nowLow;
    this.last = lives;
    if (fire) this.fired++;
    return fire;
  }

  reset(): void {
    this.last = Number.NaN;
    this.low = false;
    this.fired = 0;
  }
}
