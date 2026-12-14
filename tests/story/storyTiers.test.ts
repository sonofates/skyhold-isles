/** Story tiers (src/story/): short everywhere, the full story only where the desktop build carries it. */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAMPAIGN_ORDER, CHAPTERS } from '../../src/data/chapters.ts';
import { storyBeats } from '../../src/render2d/ui/storyBeats.ts';
import { FULL_STORY } from '../../src/story/full/index.ts';
import { fullStoryBeats, spreadArt, type FullStoryBeat, type FullStoryData } from '../../src/story/fullStory.ts';
import { loadFullStory, resolveEndingBeats, resolveInterludeBeats, resolveStoryBeats, type ResolveStoryDeps } from '../../src/story/resolveStory.ts';
import { FULL_MAX_BEATS, FULL_STORY_BUILD, parseStoryPref, resolveStoryTier } from '../../src/story/storyTier.ts';

const FIXTURE: FullStoryData = {
  version: 'test',
  cast: {
    pell: { name: { en: 'Warden Pell', tr: 'Muhafız Pell' }, portrait: '/art2d/ui/portrait-pell.webp' },
  },
  islands: {
    i01: {
      intro: [
        { speaker: 'pell', text: { en: 'Hold the bridge.', tr: 'Köprüyü tut.' } },
        { text: { en: 'The fog lifts.', tr: 'Sis dağılıyor.' }, art: '/art2d/story-full/i01-intro-2.webp' },
        { speaker: 'nobody', text: { en: 'An unknown voice.', tr: '' } },
        { text: { en: '   ', tr: '   ' } },
      ],
    },
    i02: {
      intro: Array.from({ length: 12 }, (_, i) => ({ text: { en: `Beat ${i + 1}`, tr: `Sahne ${i + 1}` } })),
    },
  },
  interludes: {
    ch2: [{ speaker: 'pell', text: { en: 'North we go.', tr: 'Kuzeye gidiyoruz.' } }, { text: { en: 'Snow at noon.', tr: 'Öğlen kar.' } }],
  },
  ending: [{ text: { en: 'The sun returns.', tr: 'Güneş dönüyor.' } }],
};

const deps = (tier: 'short' | 'full', data: FullStoryData | null = FIXTURE, locale: 'en' | 'tr' = 'en'): ResolveStoryDeps => ({
  tier: () => tier,
  load: () => Promise.resolve(data),
  locale: () => locale,
});

describe('story tier choice', () => {
  it('is always short without the full story compiled in', () => {
    for (const pref of ['auto', 'short', 'full'] as const) {
      expect(resolveStoryTier(false, pref)).toBe('short');
      expect(resolveStoryTier(false, pref, 'full')).toBe('short');
    }
  });

  it('defaults to full where it is compiled in; the player and QA can pick short', () => {
    expect(resolveStoryTier(true, 'auto')).toBe('full');
    expect(resolveStoryTier(true, 'full')).toBe('full');
    expect(resolveStoryTier(true, 'short')).toBe('short');
    expect(resolveStoryTier(true, 'full', 'short')).toBe('short');
    expect(resolveStoryTier(true, 'short', 'full')).toBe('full');
    expect(resolveStoryTier(true, 'short', 'bogus')).toBe('short');
  });

  it('repairs a stored preference', () => {
    expect(parseStoryPref('full')).toBe('full');
    expect(parseStoryPref('short')).toBe('short');
    for (const v of [null, undefined, '', 'FULL', 3, {}]) expect(parseStoryPref(v)).toBe('auto');
  });

  it('the test build (like web and mobile) carries no full story', async () => {
    expect(FULL_STORY_BUILD).toBe(false);
    await expect(loadFullStory()).resolves.toBeNull();
  });
});

describe('full story beats', () => {
  it('reads the locale, resolves cast names and portraits, skips empty lines', () => {
    const tr = fullStoryBeats(FIXTURE, 'i01', 'intro', 'tr');
    expect(tr.map((b) => b.text)).toEqual(['Köprüyü tut.', 'Sis dağılıyor.', 'An unknown voice.']);
    expect(tr[0]).toMatchObject({ speaker: 'Muhafız Pell', portrait: '/art2d/ui/portrait-pell.webp' });
    expect(tr[1]).toMatchObject({ art: '/art2d/story-full/i01-intro-2.webp' });
    expect(tr[1].speaker).toBeUndefined();
    // An unknown cast id is narration, not a broken name.
    expect(tr[2].speaker).toBeUndefined();
  });

  it(`caps a part at ${FULL_MAX_BEATS} beats`, () => {
    expect(fullStoryBeats(FIXTURE, 'i02', 'intro', 'en')).toHaveLength(FULL_MAX_BEATS);
  });

  it('resolves the full scene on the full tier and the short beats otherwise', async () => {
    const level = { id: 'i01', name: 'Test Isle', subtitle: 'A test' };
    const short = storyBeats(level, 'intro');
    expect(short.length).toBeGreaterThan(0);
    expect(await resolveStoryBeats(level, 'intro', deps('full'))).toHaveLength(3);
    expect(await resolveStoryBeats(level, 'intro', deps('short'))).toEqual(short);
    // No full entry for this part / island, or no data in the build: the short beats.
    expect(await resolveStoryBeats(level, 'outro', deps('full'))).toEqual(storyBeats(level, 'outro'));
    expect(await resolveStoryBeats({ id: 'l1c' }, 'intro', deps('full'))).toEqual(storyBeats({ id: 'l1c' }, 'intro'));
    expect(await resolveStoryBeats(level, 'intro', deps('full', null))).toEqual(short);
  });
});

describe('interludes and the epilogue', () => {
  const short = [{ text: 'Short ending', speaker: 'Warden Pell' }];

  it('interludes play on the full tier only, when written', async () => {
    expect(await resolveInterludeBeats('ch2', deps('full', FIXTURE, 'tr'))).toMatchObject([
      { text: 'Kuzeye gidiyoruz.', speaker: 'Muhafız Pell' },
      { text: 'Öğlen kar.' },
    ]);
    expect(await resolveInterludeBeats('ch2', deps('short'))).toEqual([]);
    expect(await resolveInterludeBeats('ch3', deps('full'))).toEqual([]);
    expect(await resolveInterludeBeats('ch2', deps('full', null))).toEqual([]);
  });

  it('the epilogue is the full one on the full tier, the short one otherwise', async () => {
    expect(await resolveEndingBeats(short, deps('full'))).toEqual([{ text: 'The sun returns.' }]);
    expect(await resolveEndingBeats(short, deps('short'))).toEqual(short);
    expect(await resolveEndingBeats(short, deps('full', { ...FIXTURE, ending: [] }))).toEqual(short);
    expect(await resolveEndingBeats(short, deps('full', null))).toEqual(short);
  });

  it('spreads paintings over beats that have none, in order', () => {
    const beats = Array.from({ length: 8 }, (_, i) => ({ text: `b${i}`, ...(i === 1 ? { art: 'own' } : {}) }));
    expect(spreadArt(beats, ['a', 'b', 'c']).map((b) => b.art)).toEqual(['a', 'own', 'a', 'b', 'b', 'b', 'c', 'c']);
    expect(spreadArt(beats, [])).toEqual(beats);
  });
});

const checkBeats = (where: string, beats: readonly FullStoryBeat[]): void => {
  expect(beats.length, `${where} length`).toBeLessThanOrEqual(FULL_MAX_BEATS);
  for (const b of beats) {
    expect(b.text.en.trim(), `${where} en`).not.toBe('');
    expect(b.text.tr.trim(), `${where} tr`).not.toBe('');
    if (b.speaker) expect(FULL_STORY.cast, `${where} speaker`).toHaveProperty(b.speaker);
    if (b.art) expect(b.art.startsWith('/art2d/story-full/'), `${where} art`).toBe(true);
  }
};

describe('the shipped full-story registry', () => {
  it('interludes name real chapters; the epilogue is written', () => {
    const ids = CHAPTERS.map((c) => c.id);
    for (const [id, beats] of Object.entries(FULL_STORY.interludes ?? {})) {
      expect(ids).toContain(id);
      expect(beats.length).toBeGreaterThan(0);
      checkBeats(`interlude ${id}`, beats);
    }
    expect(FULL_STORY.ending?.length ?? 0).toBeGreaterThan(0);
    checkBeats('ending', FULL_STORY.ending ?? []);
  });

  it('names only campaign islands, known speakers and both languages', () => {
    for (const [id, parts] of Object.entries(FULL_STORY.islands)) {
      expect(CAMPAIGN_ORDER).toContain(id);
      for (const beats of Object.values(parts)) {
        expect(beats!.length).toBeLessThanOrEqual(FULL_MAX_BEATS);
        for (const b of beats!) {
          expect(b.text.en.trim(), `${id} en`).not.toBe('');
          expect(b.text.tr.trim(), `${id} tr`).not.toBe('');
          if (b.speaker) expect(FULL_STORY.cast, `${id} speaker`).toHaveProperty(b.speaker);
          if (b.art) expect(b.art.startsWith('/art2d/story-full/'), `${id} art`).toBe(true);
        }
      }
    }
  });

  it('every cast member has a portrait file on disk', () => {
    for (const [id, c] of Object.entries(FULL_STORY.cast)) {
      expect(c.portrait, `${id} portrait`).toBeTruthy();
      expect(existsSync(resolve(process.cwd(), 'public', c.portrait!.slice(1))), `${id} ${c.portrait}`).toBe(true);
    }
  });
});

it('uses the matching short painting for selected scenes and a desktop-only cart scene', () => {
  for (const locale of ['tr', 'en'] as const) {
    for (const [part, ids] of [
      ['intro', ['i01', 'i02', 'i04', 'i05', 'i08', 'i10']],
      ['outro', ['i03', 'i06', 'i08', 'i12', 'i14']],
    ] as const) {
      for (const id of ids) {
        const art = storyBeats({ id }, part)[0].art;
        expect(art).toBe(`/art2d/ui/story-${id}-${part}-1.webp`);
        expect(fullStoryBeats(FULL_STORY, id, part, locale).map((beat) => beat.art)).toContain(art);
      }
    }
    expect(fullStoryBeats(FULL_STORY, 'l1c', 'intro', locale)[1].art).toBe('/art2d/story-full/odo-cart.webp');
  }
});
