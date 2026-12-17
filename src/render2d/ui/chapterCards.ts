/**
 * Chapter cards on the world map, in the storybook card's style (storyPanels.ts, one-beat "book
 * spread": the painting on the left page, the words on the right):
 * - the title card when a chapter first opens (the painting of its first island's intro story),
 * - "Chapter complete" after its finale is won (the finale's outro painting, the chapter's stars,
 *   and the next chapter button, or the "coming soon" line before chapters 4-5 exist; the last
 *   chapter's card says the voyage ends and offers only the map).
 * Which card is due is decided in chapterState.ts (`cardsDue`). On the full story tier (desktop) a
 * chapter's title card is followed by its interlude (`playChapterInterlude`).
 */
import { isPastEnding, type ChapterDef } from '../../data/chapters.ts';
import { t } from '../../i18n/index.ts';
import { spreadArt } from '../../story/fullStory.ts';
import { resolveInterludeBeats } from '../../story/resolveStory.ts';
import { storyTier } from '../../story/storyTier.ts';
import { el, openSheet, plank, starsRow } from './dom.ts';
import { showStory } from './storyPanels.ts';
import './chapterCards.css';

export interface ChapterCard {
  close(): void;
}

function chapterHeading(sheet: HTMLElement): HTMLElement {
  const title = sheet.querySelector<HTMLElement>('.pu-sheet-title')!;
  title.className = 'pu-chapter-heading pu-ink';
  return title;
}

export function spread(art: string | null, accent: string, ...words: (HTMLElement | null)[]): HTMLElement {
  const v = el('div', 'pu-vignette pu-chapter-art');
  if (art) v.style.background = `center / cover no-repeat url("${art}")`;
  const text = el('div', 'pu-panel-text pu-chapter-words', {}, ...words);
  const panel = el('div', 'pu-panel pu-card current pu-chapter-panel', {}, v, text);
  panel.style.setProperty('--chapter-accent', accent);
  return el('div', 'pu-story-strip', {}, panel);
}

/**
 * The title card of a chapter that just opened. `art` = its first island's story painting. A chapter
 * past the ending (Chapter 6) opens as a "new horizon" (it follows the ending and the campaign card).
 */
export function showChapterTitle(chapter: ChapterDef, art: string | null, onDone: () => void): ChapterCard {
  const label = t('chapter.label', { n: chapter.n });
  const sheet = openSheet(label, { cls: 'pu-story pu-chapter-card', testid: 'chapter2d-title', onClose: onDone, modal: true, closeButton: false });
  const horizon = isPastEnding(chapter);
  const kicker = el('div', 'pu-story-kicker pu-ink-soft', horizon ? { 'data-horizon': '' } : {}, t(horizon ? 'chapter.cardKickerHorizon' : 'chapter.cardKicker'));
  const name = el('div', 'pu-chapter-name pu-letter', { 'data-testid': 'chapter2d-name' }, t(chapter.nameKey));
  const blurb = el('div', 'pu-chapter-blurb', {}, t(chapter.blurbKey));
  const go = plank(t('chapter.cardGo'), { kind: 'primary', icon: 'play', testid: 'chapter2d-go' });
  go.dataset.navDefault = '';
  go.addEventListener('click', () => sheet.close());
  sheet.body.append(spread(art, chapter.accent, chapterHeading(sheet.sheet), kicker, name, blurb,
    el('div', 'pu-story-actions pu-chapter-actions', {}, go)));
  return { close: () => sheet.close() };
}

export interface ChapterDoneOptions {
  readonly chapter: ChapterDef;
  /** The finale's outro painting. */
  readonly art: string | null;
  readonly stars: number;
  readonly maxStars: number;
  readonly cleared: number;
  readonly total: number;
  /** The chapter after this one (null after the last). */
  readonly next: ChapterDef | null;
  /** Pressed the next chapter button (only offered when `next` is playable). */
  readonly onNext: () => void;
  /** Closed (after `onNext` when that was the button). */
  readonly onDone: () => void;
}

/** "Chapter complete": the chapter's stars, its islands, then on to the next chapter. */
export function showChapterDone(o: ChapterDoneOptions): ChapterCard {
  let next = false;
  const sheet = openSheet(t('chapter.doneTitle'), {
    cls: 'pu-story pu-chapter-card done',
    testid: 'chapter2d-done',
    onClose: () => {
      if (next) o.onNext();
      o.onDone();
    },
    modal: true,
    closeButton: false,
  });
  const kicker = el('div', 'pu-story-kicker pu-ink-soft', {}, t('chapter.label', { n: o.chapter.n }));
  const name = el('div', 'pu-chapter-name pu-letter', {}, t(o.chapter.nameKey));
  // Stars as a ratio of three-star stamps (full / partial), then the exact tally.
  const share = o.maxStars > 0 ? o.stars / o.maxStars : 0;
  const row = starsRow(share >= 0.999 ? 3 : share >= 0.66 ? 2 : share > 0 ? 1 : 0, 'pu-stars pu-chapter-stars');
  const tally = el(
    'div',
    'pu-chapter-tally pu-ink',
    { 'data-testid': 'chapter2d-stars', 'aria-label': t('chapter.doneStarsAria', { n: o.stars, max: o.maxStars }) },
    el('b', '', {}, String(o.stars)),
    el('small', '', {}, `/ ${o.maxStars}`),
  );
  const islands = el('div', 'pu-chapter-blurb', {}, t('chapter.doneIslands', { done: o.cleared, total: o.total }));
  // The last chapter promises nothing further: it closes the voyage.
  const soon = o.next && o.next.status === 'soon'
    ? el('div', 'pu-chapter-blurb soon', {}, t('chapter.doneSoon', { n: o.next.n }))
    : !o.next ? el('div', 'pu-chapter-blurb soon', { 'data-testid': 'chapter2d-final' }, t('chapter.doneFinal')) : null;
  const playable = o.next && o.next.status === 'playable';
  const main = playable && o.next
    ? plank(t('chapter.doneNext', { n: o.next.n }), { kind: 'primary', icon: 'next', testid: 'chapter2d-next' })
    : plank(t('chapter.doneMap'), { kind: 'primary', icon: 'islands', testid: 'chapter2d-map' });
  main.dataset.navDefault = '';
  main.addEventListener('click', () => {
    next = !!playable;
    sheet.close();
  });
  sheet.body.append(spread(o.art, o.chapter.accent, chapterHeading(sheet.sheet), kicker,
    name, el('div', 'pu-chapter-starline', {}, row, tally), islands, soon,
    el('div', 'pu-story-actions pu-chapter-actions', {}, main)));
  return { close: () => sheet.close() };
}

/**
 * The chapter's interlude (full story tier only, src/story/): a short paged scene after its title
 * card. `art` = paintings of the chapter's islands, spread over the beats. Calls `onDone` at once
 * when the tier is short or no interlude is written.
 */
export function playChapterInterlude(chapter: ChapterDef, art: readonly string[], onDone: () => void): void {
  if (storyTier() !== 'full') return onDone();
  void resolveInterludeBeats(chapter.id).then((beats) => {
    if (beats.length === 0) return onDone();
    showStory(null, 'intro', spreadArt(beats, art), null, onDone, {
      title: t(chapter.nameKey),
      kicker: t('chapter.label', { n: chapter.n }),
      lastLabel: t('chapter.cardGo'),
      testid: 'interlude2d',
    });
  });
}
