/**
 * The full (Steam / desktop) story's data shape and how it becomes storybook beats.
 *
 * The words live inline in both languages (not in `en.ts` / `tr.ts`), so the shared dictionaries
 * that ship to web and mobile never carry them. Speakers are cast ids (`cast`), so a name and its
 * portrait are written once.
 */
import type { Locale } from '../i18n/index.ts';
import type { StoryBeat, StoryPart } from '../render2d/ui/storyBeats.ts';
import { FULL_MAX_BEATS } from './storyTier.ts';

/** One line in every shipped language. */
export interface StoryLine {
  readonly en: string;
  readonly tr: string;
}

export interface CastMember {
  readonly name: StoryLine;
  /** Round portrait URL (the storybook caption). */
  readonly portrait?: string;
}

export interface FullStoryBeat {
  readonly text: StoryLine;
  /** Cast id (`FullStoryData.cast`); omitted = narration without a speaker. */
  readonly speaker?: string;
  /** Painted panel URL, under `/art2d/story-full/` (shipped in the desktop build only). */
  readonly art?: string;
  /** Reuse the illustration of this exact island and part from the short edition. */
  readonly useIslandPainting?: boolean;
  /** Vignette centre on the island map when there is no `art` (fractions of the map image). */
  readonly focus?: readonly [number, number];
}

export interface FullStoryData {
  readonly version: string;
  readonly cast: Readonly<Record<string, CastMember>>;
  /** Island id → its scenes. A missing island or part falls back to the short story. */
  readonly islands: Readonly<Record<string, Partial<Record<StoryPart, readonly FullStoryBeat[]>>>>;
  /**
   * Chapter id → the scene that plays once after the chapter's title card (chapterCards.ts
   * `playChapterInterlude`). The short tier has no interludes.
   */
  readonly interludes?: Readonly<Record<string, readonly FullStoryBeat[]>>;
  /** The epilogue (ending2d.ts). Missing = the short ending's beats. */
  readonly ending?: readonly FullStoryBeat[];
}

/** The island part's full beats in `locale` (at most `FULL_MAX_BEATS`); empty when none are written. */
export function fullStoryBeats(data: FullStoryData, levelId: string, part: StoryPart, locale: Locale): StoryBeat[] {
  const source = data.islands[levelId]?.[part] ?? [];
  const illustrated = source.map((beat) => beat.useIslandPainting && !beat.art
    ? { ...beat, art: `/art2d/ui/story-${levelId}-${part}-1.webp` }
    : beat);
  return fullSceneBeats(data, illustrated, locale);
}

/** A chapter's interlude in `locale`; empty when none is written. */
export function fullInterludeBeats(data: FullStoryData, chapterId: string, locale: Locale): StoryBeat[] {
  return fullSceneBeats(data, data.interludes?.[chapterId] ?? [], locale);
}

/** The full epilogue in `locale`; empty when none is written. */
export function fullEndingBeats(data: FullStoryData, locale: Locale): StoryBeat[] {
  return fullSceneBeats(data, data.ending ?? [], locale);
}

/**
 * Gives every beat without a painting one of `art`, spread in order over the scene (beat k of n
 * gets `art[floor(k * art.length / n)]`). Scenes with no island map behind them (the epilogue, the
 * chapter interludes) would otherwise show an empty panel.
 */
export function spreadArt(beats: readonly StoryBeat[], art: readonly string[]): StoryBeat[] {
  if (art.length === 0) return [...beats];
  return beats.map((b, k) => (b.art ? b : { ...b, art: art[Math.min(art.length - 1, Math.floor((k * art.length) / beats.length))] }));
}

/** Raw full beats → storybook beats in `locale` (cast names and portraits, empty lines skipped, capped). */
export function fullSceneBeats(data: FullStoryData, raw: readonly FullStoryBeat[], locale: Locale): StoryBeat[] {
  const out: StoryBeat[] = [];
  for (const b of raw) {
    const text = (b.text[locale] || b.text.en || '').trim();
    if (!text) continue;
    const who = b.speaker ? data.cast[b.speaker] : undefined;
    const speaker = who ? (who.name[locale] || who.name.en) : undefined;
    out.push({
      text,
      ...(b.art ? { art: b.art } : {}),
      ...(speaker ? { speaker } : {}),
      ...(who?.portrait ? { portrait: who.portrait } : {}),
      ...(b.focus ? { focus: b.focus } : {}),
    });
    if (out.length === FULL_MAX_BEATS) break;
  }
  return out;
}
