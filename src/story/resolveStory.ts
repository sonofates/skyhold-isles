/**
 * The beats a storybook card shows for this build's story tier (storyTier.ts): the island's full
 * scene when the full story is compiled in, chosen, and written for it; otherwise its short beats.
 *
 * Only the card itself (inGame.ts `playStoryOnce`) goes through here. Thumbnails and chapter title
 * art keep calling the synchronous short `storyBeats()`.
 */
import { getLocale, type Locale } from '../i18n/index.ts';
import { storyBeats, type StoryBeat, type StoryLevel, type StoryPart } from '../render2d/ui/storyBeats.ts';
import { fullStoryBeats, type FullStoryData } from './fullStory.ts';
import { storyTier, type StoryTier } from './storyTier.ts';

declare const __STORY_FULL__: boolean;

let pending: Promise<FullStoryData | null> | null = null;

/** The full story data, or null when this build does not carry it (web / mobile). */
export function loadFullStory(): Promise<FullStoryData | null> {
  // A literal constant in the build: with it false the dynamic import below is dead code, so web
  // and mobile bundles carry no full-story chunk.
  if (!__STORY_FULL__) return Promise.resolve(null);
  pending ??= import('./full/index.ts').then(
    (m) => m.FULL_STORY,
    () => null,
  );
  return pending;
}

export interface ResolveStoryDeps {
  readonly tier: () => StoryTier;
  readonly load: () => Promise<FullStoryData | null>;
  readonly locale: () => Locale;
}

const DEFAULT_DEPS: ResolveStoryDeps = { tier: storyTier, load: loadFullStory, locale: getLocale };

export async function resolveStoryBeats(level: StoryLevel, part: StoryPart, deps: ResolveStoryDeps = DEFAULT_DEPS): Promise<StoryBeat[]> {
  if (deps.tier() === 'full') {
    const data = await deps.load();
    if (data) {
      const full = fullStoryBeats(data, level.id, part, deps.locale());
      if (full.length > 0) return full;
    }
  }
  return storyBeats(level, part);
}
