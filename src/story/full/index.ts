/**
 * The full story (Steam / desktop build only; loaded by `loadFullStory.ts`).
 *
 * EMPTY ON PURPOSE: the storyline (cast, chapter arcs, tone) is the owner's call. Until an island has
 * an entry here it shows its short beats in every build. To add one:
 *
 *   islands: {
 *     i01: {
 *       intro: [
 *         { speaker: 'pell', text: { en: '…', tr: '…' } },
 *         { text: { en: '…', tr: '…' }, art: '/art2d/story-full/i01-intro-2.webp' },
 *       ],
 *       outro: [ … ],
 *     },
 *   },
 *
 * Up to 8 beats per part (`FULL_MAX_BEATS`), shown one page at a time. Paintings go under
 * `public/art2d/story-full/`, which only the desktop build keeps (vite.config.ts strips it elsewhere).
 * See docs/story-tiers.md.
 */
import type { FullStoryData } from '../fullStory.ts';

export const FULL_STORY: FullStoryData = {
  version: 'skyhold-full-story-v0',
  cast: {
    pell: { name: { en: 'Warden Pell', tr: 'Muhafız Pell' }, portrait: '/art2d/ui/portrait-pell.webp' },
  },
  islands: {},
};
