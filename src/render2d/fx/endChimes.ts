/**
 * Sounds for the painted end board: a rising bell each time one of its stars stamps in (the 3D
 * board already had `playStarChime`; the 2D one was silent) and a short fanfare when the hero's
 * XP bar bursts into a new level. Feed the board's state once per frame; returns the star index
 * (0..2) that just landed, `END_LEVEL_UP` when the level burst just started, or -1. At most one
 * per frame (stars land 0.28 s apart). The board closing (stars back to 0) re-arms. Pure.
 */
export const END_LEVEL_UP = 3;

export class EndChimes {
  private stars = 0;
  private level = false;
  count = 0;

  observe(starsLanded: number, levelBurst: boolean): number {
    let out = -1;
    if (starsLanded > this.stars) out = this.stars;
    else if (levelBurst && !this.level) out = END_LEVEL_UP;
    // A star landed this frame: take one; the next frame reports the next.
    this.stars = out >= 0 && out < END_LEVEL_UP ? this.stars + 1 : starsLanded;
    if (out === END_LEVEL_UP || !levelBurst) this.level = levelBurst;
    if (out >= 0) this.count++;
    return out;
  }
}
