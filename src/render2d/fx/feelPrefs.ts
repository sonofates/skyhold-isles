/**
 * Game-feel preferences (pure, no Pixi): how strong the screen shake is and whether the battle's
 * "moments" (the final blow's slow-motion beat, boss arrival and castle-hit nudges) play.
 *
 * The choices live in Settings → Graphics (ui/graphicsSettings.ts `shakeStrength` / `moments`);
 * battle2d.ts pushes them here with `setFeelPrefs` like fxLayer.ts `setFxPrefs`. Rules:
 *  - Screen shake off (the shared `cameraShake` toggle) or Reduced motion → no shake at all.
 *  - Phones on the Low quality tier never shake (a struggling phone must not also jitter).
 *  - Default strength is Gentle: the kicks the game always had, scaled down.
 *  - Reduced motion also turns every moment off (no slow motion, no nudges).
 */
import type { QualityTier } from '../renderResolution.ts';

export type ShakeStrength = 'gentle' | 'strong';

export const SHAKE_STRENGTHS: readonly ShakeStrength[] = ['gentle', 'strong'];

/** Multiplier on every shake kick per strength (Strong = the game's original amplitudes). */
export const SHAKE_STRENGTH_MUL: Readonly<Record<ShakeStrength, number>> = { gentle: 0.55, strong: 1 };

export interface FeelPrefs {
  readonly shakeStrength: ShakeStrength;
  /** Slow-motion final blow, boss-arrival and castle-hit emphasis. */
  readonly moments: boolean;
  readonly reducedMotion: boolean;
}

export const DEFAULT_FEEL_PREFS: FeelPrefs = { shakeStrength: 'gentle', moments: true, reducedMotion: false };

let current: FeelPrefs = DEFAULT_FEEL_PREFS;

export function setFeelPrefs(p: Partial<FeelPrefs>): void {
  current = {
    shakeStrength: p.shakeStrength === 'strong' || p.shakeStrength === 'gentle' ? p.shakeStrength : current.shakeStrength,
    moments: typeof p.moments === 'boolean' ? p.moments : current.moments,
    reducedMotion: typeof p.reducedMotion === 'boolean' ? p.reducedMotion : current.reducedMotion,
  };
}

export function feelPrefsNow(): FeelPrefs {
  return current;
}

export function parseShakeStrength(v: unknown): ShakeStrength {
  return v === 'strong' ? 'strong' : 'gentle';
}

export interface ShakeContext {
  /** The shared Screen shake toggle (GameSettings.cameraShake). */
  readonly cameraShake: boolean;
  readonly tier: QualityTier;
  /** A phone / tablet client (not a desktop browser or the PC shell). */
  readonly phone: boolean;
  /** Reduced motion as the page shows it (the `pu-reduce-motion` class), on top of the prefs. */
  readonly reducedMotion?: boolean;
}

/** What one shake kick is multiplied by: 0 = no shake. */
export function shakeMultiplier(p: FeelPrefs, ctx: ShakeContext): number {
  if (!ctx.cameraShake || p.reducedMotion || ctx.reducedMotion) return 0;
  if (ctx.phone && ctx.tier === 'low') return 0;
  return SHAKE_STRENGTH_MUL[p.shakeStrength];
}

/** Do the battle's moments (slow-motion final blow, arrival / castle emphasis) play? */
export function momentsEnabled(p: FeelPrefs, reducedMotion = false): boolean {
  return p.moments && !p.reducedMotion && !reducedMotion;
}
