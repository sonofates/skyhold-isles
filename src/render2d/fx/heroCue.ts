/**
 * When to sound the hero's "in danger" warning: the hit that drops the hero's health *into* the
 * low band (below `HERO_DANGER_FRAC` of max). Not again while it stays low; re-armed only once the
 * hero has healed back above `HERO_SAFE_FRAC` (regen, a heal, or a respawn). The gap between the
 * two marks keeps small heals around the line from re-firing the cue. Pure.
 */
export const HERO_DANGER_FRAC = 0.3;
export const HERO_SAFE_FRAC = 0.6;

export class HeroDangerCue {
  private armed = true;
  fired = 0;

  /**
   * Feed every `heroHit` (`hp` after the blow, `damage` = the blow). Regen between hits emits no
   * event, so the health *before* the blow (`hp + damage`) is what re-arms the cue. True when this
   * hit takes the hero into the low band and it still stands.
   */
  hit(hp: number, maxHp: number, damage: number): boolean {
    if (!(maxHp > 0)) return false;
    if ((hp + Math.max(0, damage)) / maxHp >= HERO_SAFE_FRAC) this.armed = true;
    if (!this.armed || hp <= 0 || hp / maxHp >= HERO_DANGER_FRAC) return false;
    this.armed = false;
    this.fired++;
    return true;
  }

  /** The hero respawned (full health): arm again. */
  reset(): void {
    this.armed = true;
  }
}
