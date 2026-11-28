/**
 * Big-screen growth of the UI (no imports: the title / world-map entry uses it too).
 *
 * `screenGrowth(w, h)` = how many times larger than the 1080p reference (1920x1080) the screen is,
 * by its tighter side — exactly 1 at or below 1080p (phones, tablets, 1366x768, 1920x1080,
 * 1920x1200 …), 4/3 at 2560x1440, ~2 at 3840x2160. Every 1080p size cap of the UI is multiplied by
 * it (the CSS unit `--s`, the HUD scale `uiScale`, the px caps written as `N * var(--ux)` in CSS,
 * the literal caps in the layout code), so a 4K screen at device scale 1 shows the 1080p layout at
 * 2x instead of stopping at 1080p sizes.
 *
 * The per-px factors are 1/1920 and 1/1080 rounded DOWN, so at exactly 1920 / 1080 the result is 1
 * (not 1.0000001) and 1080p stays pixel-identical. paintedUi.css mirrors them as `--ux`
 * (`max(1px, min(GROW_PER_W·100 vw, GROW_PER_H·100 vh))`); tests/render/ui4kScale.test.ts keeps the
 * CSS and these numbers in sync.
 */
export const GROW_PER_W = 0.00052083;
export const GROW_PER_H = 0.00092592;

export function screenGrowth(w: number, h: number): number {
  return Math.max(1, Math.min(w * GROW_PER_W, h * GROW_PER_H));
}

/** `screenGrowth` of the current window (1 outside a browser). */
export function windowGrowth(): number {
  return typeof window === 'undefined' ? 1 : screenGrowth(window.innerWidth, window.innerHeight);
}
