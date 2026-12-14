/**
 * World-map side of a 2D run (UI routing only): where the end panel's Next Isle / World Map go,
 * recording a win in the 2D save, and the story panels before an island's first play and after a
 * win. Used by main2d.ts.
 */
import { chapterOf } from '../../data/chapters.ts';
import { LEVELS_2D } from '../../data/levels2d/index.ts';
import type { LevelDef } from '../../data/levels/types.ts';
import type { WinRecord } from '../../game/progression.ts';
import { t } from '../../i18n/index.ts';
import { el, openSheet, plank } from './dom.ts';
import { islandMapUrl, type MapsManifest } from './islandArt.ts';
import { loadDifficultyPref } from './difficulty2d.ts';
export { endNoteFor } from './modeBits.ts';
import {
  indexOf2D,
  islandStates,
  isUnlocked2D,
  loadProgress2D,
  markStorySeen,
  recordRunResult2D,
  retryPendingRun2D,
  recordWin2D,
  storySeen,
  type RunOutcome2D,
  type RunResultRecord2D,
} from './progress2d.ts';
import { resolveStoryBeats } from '../../story/resolveStory.ts';
import { storyBeats, type StoryPart } from './storyBeats.ts';
import { showStory } from './storyPanels.ts';
import { navigateWithVeil } from './transition2d.ts';
import { showChapterTitle } from './chapterCards.ts';
import { chapterStates, titleBeforeNextIsland } from './chapterState.ts';
import { readCardsSeen, writeCardsSeen } from './chapterSeen.ts';

/** The island after `levelId` on the world map route (undefined at the end / off the list). */
export function nextIsland2D(levelId: string, levels: readonly LevelDef[] = LEVELS_2D): LevelDef | undefined {
  const i = indexOf2D(levelId, levels);
  return i >= 0 ? levels[i + 1] : undefined;
}

/**
 * End panel "Next Isle" target: the next island when it is open (or this run just won it open).
 * None across a chapter boundary (the Prologue's or a finale's win): the World Map comes first,
 * with its "Chapter complete" and title cards.
 */
export function nextIslandOpen(levelId: string, wonNow: boolean): LevelDef | undefined {
  const next = nextIsland2D(levelId);
  if (!next) return undefined;
  const here = chapterOf(levelId);
  const there = chapterOf(next.id);
  // A chapter boundary goes through the World Map (its chapter cards). The Prologue is drawn on
  // Chapter 1's page, so its win leads straight on to the first island like any other.
  if (here && there && here.id !== there.id && !(here.id === 'prologue' && there.n === 1)) return undefined;
  return wonNow || isUnlocked2D(loadProgress2D(), next.id) ? next : undefined;
}

export function worldMapHref(): string {
  return location.pathname;
}

/**
 * URL that plays an island (end panel Next Isle) on the player's remembered difficulty; `intro=1`
 * asks for its story panels when it was never won.
 */
export function islandHref(level: LevelDef): string {
  const p = loadProgress2D();
  const i = indexOf2D(level.id);
  const firstPlay = i >= 0 && (p.clears[i] ?? 0) === 0;
  const diff = loadDifficultyPref();
  return `${location.pathname}?level=${encodeURIComponent(level.id)}${diff !== 'normal' ? `&diff=${diff}` : ''}${firstPlay ? '&intro=1' : ''}`;
}

/** Keeps the Prologue's direct Next Isle while giving Chapter 1 the title the skipped map owes. */
export function goToNextIsland(from: LevelDef, next: LevelDef): void {
  const go = (): void => navigateWithVeil(islandHref(next));
  const seen = readCardsSeen();
  const title = titleBeforeNextIsland(from.id, next.id, chapterStates(islandStates(loadProgress2D())), seen);
  if (!title) {
    go();
    return;
  }
  // Like the map, mark a card when shown; do not consume any other pending chapter cards.
  writeCardsSeen({ ...seen, title: [...seen.title, title.id] });
  showChapterTitle(title, storyBeats(next, 'intro')[0]?.art ?? null, go);
}

export function recordRun(level: LevelDef, won: boolean, stars: number, lives: number): WinRecord | null {
  if (!won) return null;
  const s = Math.max(1, Math.min(3, Math.round(stars))) as 1 | 2 | 3;
  return recordWin2D(level.id, s, lives);
}

/** Is the island mastered in the 2D save (3 stars + all its challenge badges)? */
export function isMastered(levelId: string): boolean {
  const i = indexOf2D(levelId);
  return i >= 0 && (islandStates(loadProgress2D())[i]?.mastered ?? false);
}

/** Records a campaign, challenge, Daily Squall, or Endless run outcome into the 2D save. */
export function recordRunOutcome(outcome: RunOutcome2D): RunResultRecord2D {
  const record = recordRunResult2D(outcome);
  if (!retryPendingRun2D() && typeof document !== 'undefined') {
    const sheet = openSheet(t('save.pending'), {
      testid: 'pending-run', onClose: () => window.removeEventListener('focus', retry),
    });
    const status = el('p', '', { role: 'status' }, t('save.wait'));
    const button = plank(t('save.retryRun'), { kind: 'primary' });
    function retry(): void {
      if (!retryPendingRun2D()) {
        status.textContent = t('save.stillFull');
        return;
      }
      status.textContent = t('save.secured');
      button.remove();
      window.removeEventListener('focus', retry);
      window.setTimeout(sheet.close, 1200);
    }
    button.addEventListener('click', retry);
    window.addEventListener('focus', retry);
    sheet.body.append(status, button);
  }
  return record;
}

/**
 * The campaign was just completed (`RunResultRecord2D.campaignComplete`, the `campaignComplete`
 * hook): after the finale's outro (`afterStory`) or a short beat over the end board, the ending's
 * story beats and credits roll (ending2d.ts), then the world map with its "Campaign complete" card.
 */
export function playEndingAfterWin(manifest: MapsManifest | null, baseUrl: string, afterStory: boolean): void {
  window.setTimeout(() => {
    void import('./ending2d.ts').then((m) => m.playEnding(manifest, () => navigateWithVeil(worldMapHref()), { baseUrl }));
  }, afterStory ? 250 : 900);
}

/**
 * Shows the island's story beats for `part` once (unless `force`): resolves true when the card was
 * shown (after it closes), false when there was nothing to show.
 */
export async function playStoryOnce(level: LevelDef, part: StoryPart, manifest: MapsManifest | null, baseUrl: string, force = false): Promise<boolean> {
  if (!force && storySeen(level.id, part)) return false;
  // The build's story tier (src/story/storyTier.ts): the full scene on desktop, else the short beats.
  const beats = await resolveStoryBeats(level, part);
  if (beats.length === 0) return false;
  return new Promise((resolve) => {
    const map = islandMapUrl(manifest, level, baseUrl);
    const finish = () => {
      markStorySeen(level.id, part);
      resolve(true);
    };
    const readMore = () => showStory(level, part, beats, map, finish);
    if (!force && level.id === 'l1c' && part === 'intro') {
      const opening = { ...storyBeats(level, part)[0], text: t('story.opening') };
      showStory(level, part, [opening], map, finish, { readMore });
    } else readMore();
  });
}
