/**
 * Countdown ticks: between waves the horn's ring runs down and its seconds pulse red over the last
 * three, but the count was silent, so the next wave still landed out of nowhere for anyone not
 * watching the corner. Now the last three seconds tick softly ("3, 2, 1", the 1 a little higher)
 * straight into the wave-start horn triad.
 *
 * Only a real count: the countdown must run at least COUNT_MIN_SEC (the auto-wave 0.75 s gap stays
 * silent) and each number must follow the one before it (joining mid-count, a call-early or a
 * reload never ticks out of turn). Pure; one tick per change of the whole second.
 */

/** The numbers that tick. */
export const COUNT_FROM = 3;
/** A countdown shorter than this (s, its full length) does not count down aloud. */
export const COUNT_MIN_SEC = 4;

export class CountdownTicks {
  private last = 0;
  /** Ticks voiced so far (QA). */
  fired = 0;

  /**
   * `sec` = seconds left (0 = no countdown running), `max` = the countdown's full length, `live` =
   * voice it (battle running, not paused, not a bench scene). Returns the number to tick (3, 2, 1)
   * or 0.
   */
  observe(sec: number, max: number, live: boolean): number {
    const whole = sec > 0 ? Math.ceil(sec) : 0;
    if (whole === this.last) return 0;
    const prev = this.last;
    this.last = whole;
    if (!live || max < COUNT_MIN_SEC || whole < 1 || whole > COUNT_FROM || prev !== whole + 1) return 0;
    this.fired++;
    return whole;
  }

  reset(): void {
    this.last = 0;
    this.fired = 0;
  }
}
