import type { DeathFx } from './manifest.ts';
import type { QualityTier } from './renderResolution.ts';

/**
 * Pure rules for the death-clip extras played by EnemyLayer (manifest `deathFx` / `deathBlend`).
 * Kept apart from the Pixi code so they can be unit-tested.
 */

/**
 * Particles to spawn for one burst. Like the other optional FX: none on the Low tier, scaled by the
 * FX density (tier × Settings → Effects) otherwise; with Reduced motion a light flare (`glow`) is
 * skipped and smoke / dust is halved.
 */
export function deathFxCount(f: Pick<DeathFx, 'kind' | 'n'>, tier: QualityTier, density: number, reducedMotion: boolean): number {
  if (tier === 'low') return 0;
  if (reducedMotion && f.kind === 'glow') return 0;
  let n = Math.max(1, Math.round(f.n * Math.min(1, density)));
  if (reducedMotion) n = Math.max(1, Math.floor(n / 2));
  return n;
}

/**
 * Crossfade alphas `blend` seconds long: the death clip eases in (fast at first, so the pair never
 * thins out much mid-fade) while the last walk frame fades out linearly.
 */
export function deathBlendAlphas(
  elapsed: number,
  blend: number,
  out?: { death: number; ghost: number },
): { death: number; ghost: number } {
  const dst = out ?? { death: 1, ghost: 0 };
  if (!(blend > 0)) {
    dst.death = 1;
    dst.ghost = 0;
    return dst;
  }
  const k = Math.max(0, Math.min(1, elapsed / blend));
  dst.death = k * (2 - k);
  dst.ghost = 1 - k;
  return dst;
}
