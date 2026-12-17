/**
 * Storybook card: 2-3 painted panels (a vignette of the island's map + a line of story each),
 * revealed one at a time. "Next" reveals the next panel, the last one closes; "Skip" closes at once.
 */
import type { LevelDef } from '../../data/levels/types.ts';
import { islandName } from '../../i18n/data.ts';
import { t } from '../../i18n/index.ts';
import { el, img, openSheet, plank } from './dom.ts';
import { vignetteStyle } from './islandArt.ts';
import { SHORT_MAX_BEATS } from '../../story/storyTier.ts';
import { defaultFocus, type StoryBeat, type StoryPart } from './storyBeats.ts';

export interface StoryCard {
  close(): void;
  /** Panels revealed so far (QA). */
  revealed(): number;
}

/** Words of a storybook card that is not an island's (the ending, ending2d.ts). */
export interface StoryCardOptions {
  readonly title?: string;
  readonly kicker?: string;
  /** Label of the button on the last panel. */
  readonly lastLabel?: string;
  readonly testid?: string;
  /** On a one-page introduction the secondary button opens the original scene. */
  readonly readMore?: () => void;
}

export function showStory(
  level: LevelDef | null,
  part: StoryPart,
  beats: readonly StoryBeat[],
  mapUrl: string | null,
  onDone: () => void,
  opts: StoryCardOptions = {},
): StoryCard {
  const testid = opts.testid ?? 'story2d';
  const title = opts.title ?? (level ? islandName(level) : '');
  let optional = false;
  let ro: ResizeObserver | null = null;
  let frameRequest = 0;
  const sheet = openSheet(title, {
    cls: 'pu-story', testid, modal: true, closeButton: false,
    onClose: () => {
      ro?.disconnect();
      cancelAnimationFrame(frameRequest);
      if (optional && opts.readMore) opts.readMore();
      else onDone();
    },
  });
  const kicker = el('div', 'pu-story-kicker pu-ink-soft', {}, opts.kicker ?? (part === 'intro' ? t('story.before') : t('story.after')));
  // A full-tier scene (more beats than the short card's 2-3 panels, src/story/) turns one page at a
  // time: only the current beat shows, laid out like a single-beat spread, with a page counter.
  const paged = beats.length > SHORT_MAX_BEATS;
  const strip = el('div', paged ? 'pu-story-strip pu-story-paged' : 'pu-story-strip');
  const panels: HTMLDivElement[] = [];
  const vignettes: HTMLDivElement[] = [];
  beats.forEach((b, i) => {
    const p = el('div', 'pu-panel pu-card pending', { 'data-beat': i });
    const v = el('div', 'pu-vignette');
    if (b.art) v.style.background = `center / cover no-repeat url("${b.art}")`;
    else if (mapUrl) v.style.backgroundImage = `url("${mapUrl}")`;
    v.append(el('span', 'pu-vignette-num pu-letter', {}, String(i + 1)));
    // Caption: the speaker's round portrait (when the beat has one) left of the name and line.
    const words = el('div', 'pu-panel-words');
    if (b.speaker) words.append(el('b', '', {}, b.speaker));
    words.append(b.text);
    const text = el('div', `pu-panel-text${b.portrait ? ' has-portrait' : ''}`);
    if (b.portrait) text.append(img(b.portrait, '', 'pu-portrait'));
    text.append(words);
    p.append(v, text);
    strip.append(p);
    panels.push(p);
    vignettes.push(v);
  });
  const skip = plank(opts.readMore ? t('story.more') : t('story.skip'), { kind: 'small', testid: `${testid}-skip` });
  const next = plank(t('story.next'), { kind: 'primary', icon: 'play', testid: `${testid}-next` });
  const page = paged ? el('span', 'pu-story-page pu-ink-soft', { 'data-testid': `${testid}-page` }) : null;
  const actions = page ? el('div', 'pu-story-actions', {}, skip, page, next) : el('div', 'pu-story-actions', {}, skip, next);
  if (paged || panels.length === 1) {
    // The heading and kicker belong to the text page. Leave the fold clear.
    sheet.sheet.classList.add('pu-story-spread');
    const heading = sheet.sheet.querySelector<HTMLElement>('.pu-sheet-title')!;
    heading.className = 'pu-story-heading pu-ink';
    sheet.body.append(el('div', 'pu-story-header', {}, heading, kicker));
  } else {
    sheet.body.append(kicker);
  }
  sheet.body.append(strip, actions);

  const imageSize = level?.layout2d?.imageSize ?? ([1846, 852] as const);
  const frame = (): void => {
    vignettes.forEach((v, i) => {
      // Layout size (not getBoundingClientRect: the card pops in with a scale transform).
      const bw = v.clientWidth;
      const bh = v.clientHeight;
      if (beats[i].art || bw < 2 || !mapUrl) return;
      const st = vignetteStyle(imageSize, beats[i].focus ?? defaultFocus(i, beats.length), bw, bh);
      v.style.backgroundSize = st.size;
      v.style.backgroundPosition = st.position;
    });
  };
  let shown = 0;
  const reveal = (): void => {
    panels.forEach((p, i) => {
      p.classList.toggle('pending', i >= shown);
      p.classList.toggle('current', i === shown - 1);
    });
    if (page) page.textContent = `${shown} / ${panels.length}`;
    const last = shown >= panels.length;
    next.querySelector('span:last-child')!.textContent = last ? (opts.lastLabel ?? (part === 'intro' ? t('story.toBattle') : t('story.onward'))) : t('story.next');
  };
  const advance = (): void => {
    if (shown >= panels.length) {
      sheet.close();
      return;
    }
    shown++;
    reveal();
    // A tall touch panel may have been read down to its last line. Start the next beat at its
    // painting and first sentence instead of leaving the reader at the previous scroll offset.
    strip.scrollTop = 0;
  };
  skip.addEventListener('click', () => { optional = !!opts.readMore; sheet.close(); });
  next.addEventListener('click', advance);
  // Tapping a panel area also turns the page.
  strip.addEventListener('click', advance);
  ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(frame) : null;
  for (const v of vignettes) ro?.observe(v);
  frameRequest = requestAnimationFrame(frame);
  advance();
  return {
    close: () => sheet.close(),
    revealed: () => shown,
  };
}
