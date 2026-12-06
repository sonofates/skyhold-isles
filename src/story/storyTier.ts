/**
 * Story tiers: one game, two depths of story between islands (owner decision 2026-12-06).
 *
 * - `short`: what the game always had: one or two lines before and after each island
 *   (`storyBeats.ts`, words in the shared i18n dictionaries). Web and mobile builds only have this.
 * - `full`: the Steam / desktop story: scenes of several beats with speakers and portraits, per
 *   island (`src/story/full/`). It is compiled in only by `npm run build:desktop`
 *   (`vite build --mode desktop`, define `__STORY_FULL__`), so its text and art never ship in the
 *   web or mobile bundle. An island without a full entry falls back to its short beats.
 *
 * The tier is presentation only: it never enters `RunModifiers`, replays, saves or hashes, so the
 * sims, determinism and old saves are untouched. The player's choice (Settings → General, desktop
 * builds only) lives under its own storage key, so `saveSettings()` cannot drop it.
 */

/** Set by vite.config.ts / vitest.config.ts: true only in the desktop build (`--mode desktop`). */
declare const __STORY_FULL__: boolean;

export type StoryTier = 'short' | 'full';
/** `auto` = the build's default (full where it is compiled in). */
export type StoryPref = 'auto' | StoryTier;

/** True when this build carries the full story (desktop / Steam). */
export const FULL_STORY_BUILD: boolean = __STORY_FULL__;

export const STORY_PREF_KEY = 'skyhold_isles_story_v1';

/** Short tier: the storybook card's 2-3 panels. */
export const SHORT_MAX_BEATS = 3;
/** Full tier: a scene turns one page at a time, up to this many beats per island part. */
export const FULL_MAX_BEATS = 8;

export function parseStoryPref(v: unknown): StoryPref {
  return v === 'short' || v === 'full' ? v : 'auto';
}

/**
 * The tier a build shows. Without the full story compiled in it is always `short`. Otherwise a QA
 * override (`?storytier=short|full`) wins, then the player's pick; `auto` means full.
 */
export function resolveStoryTier(compiled: boolean, pref: StoryPref, qa: string | null = null): StoryTier {
  if (!compiled) return 'short';
  if (qa === 'short' || qa === 'full') return qa;
  return pref === 'short' ? 'short' : 'full';
}

export function loadStoryPref(): StoryPref {
  try {
    return parseStoryPref(localStorage.getItem(STORY_PREF_KEY));
  } catch {
    return 'auto';
  }
}

export function saveStoryPref(pref: StoryPref): void {
  try {
    if (pref === 'auto') localStorage.removeItem(STORY_PREF_KEY);
    else localStorage.setItem(STORY_PREF_KEY, pref);
  } catch {
    // private mode: the default applies next time
  }
}

function qaStoryParam(): string | null {
  try {
    return typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('storytier');
  } catch {
    return null;
  }
}

/** The tier this run shows (build, QA override, player's pick). */
export function storyTier(): StoryTier {
  return resolveStoryTier(FULL_STORY_BUILD, loadStoryPref(), qaStoryParam());
}
