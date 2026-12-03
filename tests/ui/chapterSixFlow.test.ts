/**
 * Chapter 6 (Sunspire Dunes) flow (docs/sky6/sky6-foes.md): it opens after the Eclipse Throne (i45)
 * win, the ending still plays there first, then the "new horizon" title card leads into it. Old saves
 * that already won i45 find it open; the ending never plays again for Chapter 6's finale (i54).
 *
 * Chapter 6's islands are built on another branch: like tests/ui/ending.test.ts, unregistered slots
 * get stand-ins (copies of the last registered island), so these tests hold before and after they land.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { campaignFinaleId, CHAPTERS, chapterOf, freeIslandIds, isPastEnding, LEGACY_2D_ORDER, orderByChapters } from '../../src/data/chapters.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import type { LevelDef } from '../../src/data/levels/types.ts';
import type { ProgressData } from '../../src/core/types.ts';
import { applyWin } from '../../src/game/progression.ts';
import { PLAIN_RUN } from '../../src/game/runConfig.ts';
import { setLocale, t } from '../../src/i18n/index.ts';
import { EN } from '../../src/i18n/en.ts';
import { TR } from '../../src/i18n/tr.ts';
import { isUnlocked, FREE_ISLANDS } from '../../src/platform/iap.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';
import { cardsDue, chapterStates } from '../../src/render2d/ui/chapterState.ts';
import { campaignSummary } from '../../src/render2d/ui/ending2d.ts';
import { applyRunResult2D, isCampaignComplete, islandStates, remapProgress } from '../../src/render2d/ui/progress2d.ts';
import { storyBeats } from '../../src/render2d/ui/storyBeats.ts';

const ROSTER: LevelDef[] = (() => {
  const have = new Set(LEVELS_2D.map((l) => l.id));
  const base = LEVELS_2D[LEVELS_2D.length - 1];
  const extra = CHAPTERS.flatMap((c) => c.islands).filter((id) => !have.has(id)).map((id) => ({ ...base, id }));
  return orderByChapters([...LEVELS_2D, ...extra]);
})();
const SUNSPIRE = ['i46', 'i47', 'i48', 'i49', 'i50', 'i51', 'i52', 'i53', 'i54'];
/** The roster a save was written for before Chapter 6 existed. */
const BEFORE_CH6 = ROSTER.filter((l) => !SUNSPIRE.includes(l.id));
const at = (id: string, roster: readonly LevelDef[] = ROSTER): number => roster.findIndex((l) => l.id === id);

function wonUpTo(id: string, roster: readonly LevelDef[] = ROSTER): ProgressData {
  const p = createDefaultProgress(roster.length);
  for (let i = 0; i < at(id, roster); i++) applyWin(p, i, roster.length, 2, 10, []);
  return p;
}
const run = (p: ProgressData, levelId: string, roster: readonly LevelDef[] = ROSTER) =>
  applyRunResult2D(p, { levelId, won: true, stars: 3, livesRemaining: 12, waveReached: 20, runConfig: PLAIN_RUN }, roster);
const chapters = (p: ProgressData, roster: readonly LevelDef[] = ROSTER) => chapterStates(islandStates(p, roster));
const unlocked = (p: ProgressData, id: string, roster: readonly LevelDef[] = ROSTER) =>
  islandStates(p, roster).find((s) => s.level.id === id)!.unlocked;
/** Cards the player saw on the way through Chapters 1-5. */
const SEEN_TO_CH5 = { title: ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'], done: ['ch1', 'ch2', 'ch3', 'ch4'] };

describe('Chapter 6 opens after the ending', () => {
  it('the i45 win plays the ending (campaignComplete) and opens i46, not i47', () => {
    const p = wonUpTo('i45');
    expect(unlocked(p, 'i46')).toBe(false);
    const res = run(p, 'i45');
    expect(res.campaignComplete).toBe(true);
    expect(unlocked(p, 'i46')).toBe(true);
    expect(unlocked(p, 'i47')).toBe(false);
    const ch6 = chapters(p).find((c) => c.chapter.id === 'ch6')!;
    expect(ch6).toMatchObject({ opened: true, played: false, complete: false, total: 9 });
  });

  it('map cards: the campaign card first (in place of Chapter 5’s), then Chapter 6’s title card', () => {
    const p = wonUpTo('i45');
    run(p, 'i45');
    const due = cardsDue(chapters(p), SEEN_TO_CH5, isCampaignComplete(p, ROSTER));
    expect(due.campaign).toBe(true);
    expect(due.done).toBeNull();
    expect(due.title?.id).toBe('ch6');
    expect(isPastEnding(due.title!)).toBe(true);
    expect(due.seen.done).toContain('ch5');
    expect(due.seen.title).toContain('ch6');
    // Shown once.
    expect(cardsDue(chapters(p), due.seen, true)).toMatchObject({ campaign: false, done: null, title: null });
  });

  it('an old save that won i45 before Chapter 6 existed loads with Chapter 6 open (and no second ending)', () => {
    const old = wonUpTo('i45', BEFORE_CH6);
    expect(run(old, 'i45', BEFORE_CH6).campaignComplete).toBe(true);
    // Written for the pre-Chapter-6 roster, loaded with Chapter 6 registered.
    const raw = JSON.parse(JSON.stringify(old)) as unknown;
    const p = remapProgress(raw, BEFORE_CH6.map((l) => l.id), ROSTER);
    expect(p.campaignComplete).toBe(true);
    expect(unlocked(p, 'i45')).toBe(true);
    expect(unlocked(p, 'i46')).toBe(true);
    expect(unlocked(p, 'i47')).toBe(false);
    expect(p.clears[at('i45')]).toBeGreaterThan(0);
    // The ending was already seen: only the new horizon card is due.
    const due = cardsDue(chapters(p), { ...SEEN_TO_CH5, done: [...SEEN_TO_CH5.done, 'ch5'], campaign: true }, isCampaignComplete(p, ROSTER));
    expect(due).toMatchObject({ campaign: false, done: null, title: { id: 'ch6' } });
    // Replaying i45 or winning i46 never fires the ending again.
    expect(run(p, 'i45').campaignComplete).toBeUndefined();
    expect(run(p, 'i46').campaignComplete).toBeUndefined();
  });

  it('an old save from before the campaignComplete flag: the i45 win still counts, i46 opens', () => {
    const old = wonUpTo('i45', BEFORE_CH6);
    applyWin(old, at('i45', BEFORE_CH6), BEFORE_CH6.length, 3, 10, []);
    expect(old.campaignComplete).toBeUndefined();
    const p = remapProgress(JSON.parse(JSON.stringify(old)) as unknown, BEFORE_CH6.map((l) => l.id), ROSTER);
    expect(isCampaignComplete(p, ROSTER)).toBe(true);
    expect(unlocked(p, 'i46')).toBe(true);
  });

  it('winning Chapter 6’s finale (i54) shows its own "Chapter complete" card, never the ending', () => {
    const p = wonUpTo('i54');
    expect(isCampaignComplete(p, ROSTER)).toBe(true);
    const res = run(p, 'i54');
    expect(res.campaignComplete).toBeUndefined();
    expect(campaignFinaleId()).toBe('i45');
    const due = cardsDue(chapters(p), { title: CHAPTERS.map((c) => c.id), done: ['ch1', 'ch2', 'ch3', 'ch4', 'ch5'], campaign: true }, true);
    expect(due).toMatchObject({ campaign: false, done: { id: 'ch6' }, title: null });
  });

  it('the campaign tally covers the story campaign only (Chapter 6 is not counted against it)', () => {
    const p = wonUpTo('i45');
    run(p, 'i45');
    const s = campaignSummary(islandStates(p, ROSTER));
    expect(s.islands).toBe(ROSTER.length - SUNSPIRE.length);
    expect(s.islands).toBe(at('i45') + 1);
  });

  it('Chapter 6 is part of the full adventure (paid like Chapters 2-5; free scope unchanged)', () => {
    expect(freeIslandIds()).toEqual(['l1c', ...CHAPTERS[0].islands]);
    for (const id of SUNSPIRE) {
      expect(FREE_ISLANDS.includes(id), id).toBe(false);
      expect(isUnlocked(id, []), id).toBe(false);
      expect(isUnlocked(id, ['full_unlock']), id).toBe(true);
    }
    expect(LEGACY_2D_ORDER).not.toContain('i46');
  });
});

describe('Chapter 6 story', () => {
  it('every Sunspire island has an intro and an outro told by Pell in both languages', () => {
    for (const loc of ['en', 'tr'] as const) {
      setLocale(loc);
      for (const id of SUNSPIRE) {
        for (const part of ['intro', 'outro'] as const) {
          const beats = storyBeats({ id }, part);
          expect(beats, `${loc} ${id} ${part}`).toHaveLength(1);
          expect(beats[0].text.length, `${loc} ${id} ${part}`).toBeGreaterThan(40);
          expect(beats[0].speaker).toBe(t('story.pell'));
          // No painting yet: the panel frames the island's map.
          expect(beats[0].art).toBeUndefined();
        }
      }
    }
    setLocale('en');
    for (const id of SUNSPIRE) {
      for (const part of ['intro', 'outro']) {
        const k = `story.${id}.${part}` as keyof typeof EN;
        expect(EN[k], k).toBeTruthy();
        expect(TR[k], k).toBeTruthy();
        expect(TR[k], k).not.toBe(EN[k]);
      }
    }
    expect(chapterOf('i54')?.id).toBe('ch6');
  });
});

// --- DOM (happy-dom, dev-only) -------------------------------------------------------------------

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom'; // variable specifier: not a declared dependency
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

describe.skipIf(!WindowCtor)('Chapter 6 cards (DOM)', () => {
  beforeAll(() => {
    const win = new WindowCtor!() as unknown as Window & typeof globalThis;
    const g = globalThis as unknown as Record<string, unknown>;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle']) {
      g[k] = k === 'window' ? win : (win as unknown as Record<string, unknown>)[k];
    }
    g.requestAnimationFrame = () => 0;
    g.cancelAnimationFrame = () => undefined;
    setLocale('en');
  });
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });
  const q = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);

  it('Chapter 6’s title card opens as a new horizon; Chapter 5’s keeps the usual kicker', async () => {
    const { showChapterTitle } = await import('../../src/render2d/ui/chapterCards.ts');
    const ch6 = CHAPTERS.find((c) => c.id === 'ch6')!;
    showChapterTitle(ch6, null, () => undefined);
    const card = q('chapter2d-title')!;
    expect(q('chapter2d-name')?.textContent).toBe('Sunspire Dunes');
    expect(card.querySelector('[data-horizon]')?.textContent).toBe('A new horizon');
    document.body.innerHTML = '';
    showChapterTitle(CHAPTERS.find((c) => c.id === 'ch5')!, null, () => undefined);
    expect(q('chapter2d-title')!.querySelector('[data-horizon]')).toBeNull();
    expect(q('chapter2d-title')!.textContent).toContain(t('chapter.cardKicker'));
  });

  it('the campaign card points to the new horizon when Chapter 6 is open', async () => {
    const { showCampaignCard } = await import('../../src/render2d/ui/ending2d.ts');
    const summary = { islands: 46, stars: 101, maxStars: 138, mastered: 7, threeStar: 12, hardWon: 3, bestEndless: 0 };
    showCampaignCard({ summary, art: null, horizon: CHAPTERS.find((c) => c.id === 'ch6')!, onDone: () => undefined });
    const items = [...document.querySelectorAll<HTMLElement>('[data-testid="campaign2d-nudges"] li')];
    expect(items).toHaveLength(5);
    expect(items[0].dataset.nudge).toBe('horizon');
    expect(items[0].textContent).toBe('New horizon: Chapter 6, Sunspire Dunes, is open');
    document.body.innerHTML = '';
    showCampaignCard({ summary, art: null, onDone: () => undefined });
    expect(document.querySelector('[data-nudge="horizon"]')).toBeNull();
  });
});
