/**
 * Chapter progress on the world map (pure, no DOM): which chapters are open, complete, their star
 * tallies, and which chapter cards (title card / "Chapter complete") are due on this map visit.
 *
 * Unlocking stays the campaign's single frontier over `LEVELS_2D` (progress2d.ts): the islands run
 * in chapter order and each chapter's finale is its last island, so winning a finale is exactly
 * what opens the next chapter's first island. A chapter counts as open as soon as any of its own
 * islands is unlocked; nothing here can lock an island the save already reached.
 */
import { chapterOf, chapterPages, nextChapter, storyEndingFinaleId, type ChapterDef, type ChapterPage } from '../../data/chapters.ts';
import type { IslandState } from './progress2d.ts';

export interface ChapterState {
  readonly chapter: ChapterDef;
  readonly page: ChapterPage;
  /** Any of the chapter's own islands is unlocked (always false for a "coming soon" chapter). */
  readonly opened: boolean;
  /** The finale was won. */
  readonly complete: boolean;
  /** Any of its own islands was won at least once. */
  readonly played: boolean;
  /** Own islands won at least once / registered own islands. */
  readonly cleared: number;
  readonly total: number;
  readonly stars: number;
  readonly maxStars: number;
  /**
   * Stars of every island drawn on the chapter's page (Chapter 1's page also holds the Prologue):
   * what the map's chapter bar shows, so the bars add up to the header's campaign tally.
   */
  readonly pageStars: number;
  readonly pageMaxStars: number;
  /** The frontier island (where the ship is) is on this chapter's page. */
  readonly frontier: boolean;
}

export function chapterStates(states: readonly IslandState[]): ChapterState[] {
  const pages = chapterPages(states.map((s) => s.level.id));
  return pages.map((page) => {
    const chapter = page.chapter;
    const own = page.own.map((i) => states[i]).filter((s): s is IslandState => !!s);
    const finale = own.find((s) => s.level.id === chapter.finale);
    return {
      chapter,
      page,
      opened: chapter.status === 'playable' && own.some((s) => s.unlocked),
      complete: !!finale && finale.clears > 0,
      played: own.some((s) => s.clears > 0),
      cleared: own.filter((s) => s.clears > 0).length,
      total: own.length,
      stars: own.reduce((a, s) => a + s.stars, 0),
      maxStars: own.length * 3,
      pageStars: page.indexes.reduce((a, i) => a + (states[i]?.stars ?? 0), 0),
      pageMaxStars: page.indexes.filter((i) => !!states[i]).length * 3,
      frontier: page.indexes.some((i) => states[i]?.frontier),
    };
  });
}

/** The page the map opens on: the frontier's chapter (Chapter 1 while the Prologue is the frontier). */
export function frontierPage(chapters: readonly ChapterState[]): number {
  const i = chapters.findIndex((c) => c.frontier);
  return i < 0 ? 0 : i;
}

/** Chapter cards already shown (localStorage), by chapter id. */
export interface CardsSeen {
  readonly title: readonly string[];
  readonly done: readonly string[];
  /** The original ending's campaign card was shown or superseded by a continuation chapter. */
  readonly campaign?: boolean;
}

export interface CardsDue {
  /** Show "Chapter complete" for this chapter first (null: none). */
  readonly done: ChapterDef | null;
  /** Then the title card of this chapter (null: none). */
  readonly title: ChapterDef | null;
  /**
   * Show the original ending's "Campaign complete" card only when no playable chapter follows.
   * A continuation goes directly to its title card after the ending.
   */
  readonly campaign: boolean;
  /** What to store as seen (everything due now, plus cards skipped silently). */
  readonly seen: CardsSeen;
}

/**
 * Which chapter cards to show on this map visit, at most one of each kind:
 * - "Chapter complete" for a chapter whose finale is won, once, and only while the next chapter
 *   is untouched (just finished). An old save that is already further along marks it seen silently.
 * - The title card of an open chapter none of whose islands was won yet (just opened), once.
 *   Chapters a save already plays in are marked seen silently: no stack of cards after an update.
 * - The legacy `campaignComplete` milestone belongs to the Eclipse ending. If another playable
 *   chapter follows it, consume that milestone's card silently and show the continuation title.
 */
export function cardsDue(chapters: readonly ChapterState[], seen: CardsSeen, campaignComplete = false): CardsDue {
  const title = new Set(seen.title);
  const done = new Set(seen.done);
  let showDone: ChapterDef | null = null;
  let showTitle: ChapterDef | null = null;
  for (const c of chapters) {
    const id = c.chapter.id;
    if (c.complete && !done.has(id)) {
      done.add(id);
      const next = nextChapter(c.chapter);
      const nextState = next ? chapters.find((x) => x.chapter.id === next.id) : undefined;
      if (!nextState?.played) showDone = c.chapter;
    }
    if (c.opened && !title.has(id)) {
      title.add(id);
      if (!c.played) showTitle = c.chapter;
    }
  }
  const endingChapter = chapters.find((c) => c.chapter.finale === storyEndingFinaleId())?.chapter;
  const continues = endingChapter ? nextChapter(endingChapter)?.status === 'playable' : false;
  const campaign = campaignComplete && seen.campaign !== true && !continues;
  // Credits already close the Eclipse chapter. A later finale still gets its own completion card.
  if (campaignComplete && showDone?.id === endingChapter?.id) showDone = null;
  // Only the latest of each kind (a fresh update could find two "just opened" chapters).
  return {
    done: showDone,
    title: showTitle,
    campaign,
    seen: { title: [...title], done: [...done], ...(campaignComplete || seen.campaign ? { campaign: true } : {}) },
  };
}

/** The Prologue's Next Isle skips the map, so show its newly opened chapter title before sailing. */
export function titleBeforeNextIsland(from: string, to: string, chapters: readonly ChapterState[], seen: CardsSeen): ChapterDef | null {
  if (chapterOf(from)?.id !== 'prologue' || chapterOf(to)?.n !== 1) return null;
  const title = cardsDue(chapters, seen).title;
  return title?.id === chapterOf(to)?.id ? title : null;
}

export function parseCardsSeen(raw: string | null): CardsSeen | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<CardsSeen> | null;
    const list = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
    return v && typeof v === 'object' ? { title: list(v.title), done: list(v.done), ...(v.campaign === true ? { campaign: true } : {}) } : null;
  } catch {
    return null;
  }
}

/** The first island of a chapter (for its title card painting). */
export function firstIsland(c: ChapterState, states: readonly IslandState[]): IslandState | undefined {
  return states[c.page.own[0] ?? -1];
}
