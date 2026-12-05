/**
 * Leak-free wave streak for the wave-cleared lettering: how many waves in a row were cleared with
 * no foe reaching the keep. A leak at any time since the last clear breaks the streak at the next
 * clear (waves can overlap when called early, so a leak is not pinned to one wave). Pure.
 */
/** The streak line shows from this many clean waves in a row. */
export const CLEAN_STREAK_SHOW = 3;

export class CleanStreak {
  private leaked = false;
  streak = 0;
  best = 0;

  leak(): void {
    this.leaked = true;
  }

  /** A wave was cleared: the streak after it (0 when something leaked since the last clear). */
  clear(): number {
    this.streak = this.leaked ? 0 : this.streak + 1;
    this.leaked = false;
    if (this.streak > this.best) this.best = this.streak;
    return this.streak;
  }

  reset(): void {
    this.leaked = false;
    this.streak = 0;
    this.best = 0;
  }
}
