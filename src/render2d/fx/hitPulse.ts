/**
 * Hit pulse: a foe that takes a hit squashes a touch (wider, shorter) and springs back within the
 * sim's hit-flash window, on top of the warm tint the flash already gives. Pure, no Pixi;
 * enemyLayer.ts multiplies the body scale by `hitPulseX` / `hitPulseY` of the foe's `hitFlashTimer`.
 *
 * Off with Reduced motion (the tint flash stays). Bosses pulse at half strength so a big painted
 * figure under constant fire does not wobble.
 */
import { feelPrefsNow } from './feelPrefs.ts';

/** The sim's hit-flash length (EnemySystem sets `hitFlashTimer = 0.12` on a hit). */
export const HIT_FLASH_SEC = 0.12;
/** Peak squash: +7 % wide, −6 % tall, right on the hit. */
export const HIT_PULSE_WIDE = 0.07;
export const HIT_PULSE_SHORT = 0.06;

/** 0..1 pulse strength for a hit-flash timer (1 on the hit, eased out to 0); 0 with Reduced motion. */
export function hitPulseK(hitFlashTimer: number, boss = false): number {
  if (!(hitFlashTimer > 0) || feelPrefsNow().reducedMotion) return 0;
  const k = Math.min(1, hitFlashTimer / HIT_FLASH_SEC);
  return k * k * (boss ? 0.5 : 1);
}

/** Body x-scale factor for a pulse strength `k`. */
export function hitPulseX(k: number): number {
  return 1 + HIT_PULSE_WIDE * k;
}

/** Body y-scale factor for a pulse strength `k`. */
export function hitPulseY(k: number): number {
  return 1 - HIT_PULSE_SHORT * k;
}
