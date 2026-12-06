/**
 * Story beats for the storybook panels shown before an island's first play and after a win.
 *
 * Source of truth is the level data: a `story` field on the island's `LevelDef` (not in the type
 * yet — the content owner adds it), in any of these shapes:
 *
 *   story: { intro: StoryBeat[] | string[], outro: StoryBeat[] | string[] }
 *
 * where a beat is `{ text, speaker?, portrait?, art?, focus?: [fx, fy] }` (`focus` = where the panel's
 * vignette looks on the island's painted map, as fractions of the map image; default: spread across
 * the map; `portrait` = URL of the speaker's round portrait, shown left of the caption).
 *
 * Until the data carries stories, two placeholder tables below fill in, and level data always wins:
 * - `PLACEHOLDER_STORY`: hand-written beats for the P0 island (l1c), 3 intro + 2 outro paintings.
 * - `GENERIC_STORY_ISLANDS`: every campaign island with a painted intro / outro (`story-<id>-intro-1`,
 *   `story-<id>-outro-1` in `public/art2d/ui/`). One beat per part, a neutral caption built from
 *   the island's own name and subtitle (`story.generic.*` in the i18n dictionaries).
 *   REAL COPY GOES HERE: give the island a `story` in its level data (or an entry in
 *   `PLACEHOLDER_STORY`) and the generic caption is no longer used for it.
 */
import type { LevelDef } from '../../data/levels/types.ts';
import { islandName, islandSubtitle } from '../../i18n/data.ts';
import { t, type MsgKey, type Params } from '../../i18n/index.ts';

export type StoryPart = 'intro' | 'outro';

export interface StoryBeat {
  /** URL of a painted panel illustration. */
  readonly art?: string;
  readonly text: string;
  readonly speaker?: string;
  /** URL of the speaker's round portrait (left of the caption). */
  readonly portrait?: string;
  /** Vignette centre on the island map, fractions of the image (0..1). */
  readonly focus?: readonly [number, number];
}

/**
 * Placeholder copy (original, short) until the level data has its own `story`. The words live in
 * the i18n dictionaries (story.<island>.*), so the placeholder reads in the player's language.
 */
interface PlaceholderBeat {
  readonly art?: string;
  readonly key: MsgKey;
  readonly params?: Params;
  readonly speaker?: MsgKey;
  readonly portrait?: string;
  readonly focus?: readonly [number, number];
}

/** The recurring narrator of the placeholder beats. */
const PELL = { speaker: 'story.pell', portrait: '/art2d/ui/portrait-pell.webp' } as const;
const PLACEHOLDER_STORY: Readonly<Record<string, Partial<Record<StoryPart, readonly PlaceholderBeat[]>>>> = {
  i25: {
    intro: [{ ...PELL, key: 'story.i25.intro', art: '/art2d/ui/story-i25-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i25.outro', art: '/art2d/ui/story-i25-outro-1.webp' }],
  },
  i26: {
    intro: [{ ...PELL, key: 'story.i26.intro', art: '/art2d/ui/story-i26-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i26.outro', art: '/art2d/ui/story-i26-outro-1.webp' }],
  },
  i27: {
    intro: [{ ...PELL, key: 'story.i27.intro', art: '/art2d/ui/story-i27-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i27.outro', art: '/art2d/ui/story-i27-outro-1.webp' }],
  },
  i28: {
    intro: [{ ...PELL, key: 'story.i28.intro', art: '/art2d/ui/story-i28-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i28.outro', art: '/art2d/ui/story-i28-outro-1.webp' }],
  },
  i29: {
    intro: [{ ...PELL, key: 'story.i29.intro', art: '/art2d/ui/story-i29-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i29.outro', art: '/art2d/ui/story-i29-outro-1.webp' }],
  },
  i30: {
    intro: [{ ...PELL, key: 'story.i30.intro', art: '/art2d/ui/story-i30-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i30.outro', art: '/art2d/ui/story-i30-outro-1.webp' }],
  },
  i31: {
    intro: [{ ...PELL, key: 'story.i31.intro', art: '/art2d/ui/story-i31-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i31.outro', art: '/art2d/ui/story-i31-outro-1.webp' }],
  },
  i32: {
    intro: [{ ...PELL, key: 'story.i32.intro', art: '/art2d/ui/story-i32-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i32.outro', art: '/art2d/ui/story-i32-outro-1.webp' }],
  },
  i33: {
    intro: [{ ...PELL, key: 'story.i33.intro', art: '/art2d/ui/story-i33-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i33.outro', art: '/art2d/ui/story-i33-outro-1.webp' }],
  },
  i34: {
    intro: [{ ...PELL, key: 'story.i34.intro', art: '/art2d/ui/story-i34-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i34.outro', art: '/art2d/ui/story-i34-outro-1.webp' }],
  },
  i35: {
    intro: [{ ...PELL, key: 'story.i35.intro', art: '/art2d/ui/story-i35-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i35.outro', art: '/art2d/ui/story-i35-outro-1.webp' }],
  },
  i36: {
    intro: [{ ...PELL, key: 'story.i36.intro', art: '/art2d/ui/story-i36-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i36.outro', art: '/art2d/ui/story-i36-outro-1.webp' }],
  },
  i37: {
    intro: [{ ...PELL, key: 'story.i37.intro', art: '/art2d/ui/story-i37-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i37.outro', art: '/art2d/ui/story-i37-outro-1.webp' }],
  },
  i38: {
    intro: [{ ...PELL, key: 'story.i38.intro', art: '/art2d/ui/story-i38-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i38.outro', art: '/art2d/ui/story-i38-outro-1.webp' }],
  },
  i39: {
    intro: [{ ...PELL, key: 'story.i39.intro', art: '/art2d/ui/story-i39-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i39.outro', art: '/art2d/ui/story-i39-outro-1.webp' }],
  },
  i40: {
    intro: [{ ...PELL, key: 'story.i40.intro', art: '/art2d/ui/story-i40-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i40.outro', art: '/art2d/ui/story-i40-outro-1.webp' }],
  },
  i41: {
    intro: [{ ...PELL, key: 'story.i41.intro', art: '/art2d/ui/story-i41-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i41.outro', art: '/art2d/ui/story-i41-outro-1.webp' }],
  },
  i42: {
    intro: [{ ...PELL, key: 'story.i42.intro', art: '/art2d/ui/story-i42-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i42.outro', art: '/art2d/ui/story-i42-outro-1.webp' }],
  },
  i43: {
    intro: [{ ...PELL, key: 'story.i43.intro', art: '/art2d/ui/story-i43-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i43.outro', art: '/art2d/ui/story-i43-outro-1.webp' }],
  },
  i44: {
    intro: [{ ...PELL, key: 'story.i44.intro', art: '/art2d/ui/story-i44-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i44.outro', art: '/art2d/ui/story-i44-outro-1.webp' }],
  },
  i45: {
    intro: [{ ...PELL, key: 'story.i45.intro', art: '/art2d/ui/story-i45-intro-1.webp' }],
    outro: [{ ...PELL, key: 'story.i45.outro', art: '/art2d/ui/story-i45-outro-1.webp' }],
  },
  // [sky6-foes] Chapter 6 (Sunspire Dunes). No paintings yet: the panels frame the island's map until
  // `story-<id>-intro-1` / `-outro-1` are painted (add `art:` here then; docs/sky6/sky6-foes.md).
  i46: {
    intro: [{ ...PELL, key: 'story.i46.intro' }],
    outro: [{ ...PELL, key: 'story.i46.outro' }],
  },
  i47: {
    intro: [{ ...PELL, key: 'story.i47.intro' }],
    outro: [{ ...PELL, key: 'story.i47.outro' }],
  },
  i48: {
    intro: [{ ...PELL, key: 'story.i48.intro' }],
    outro: [{ ...PELL, key: 'story.i48.outro' }],
  },
  i49: {
    intro: [{ ...PELL, key: 'story.i49.intro' }],
    outro: [{ ...PELL, key: 'story.i49.outro' }],
  },
  i50: {
    intro: [{ ...PELL, key: 'story.i50.intro' }],
    outro: [{ ...PELL, key: 'story.i50.outro' }],
  },
  i51: {
    intro: [{ ...PELL, key: 'story.i51.intro' }],
    outro: [{ ...PELL, key: 'story.i51.outro' }],
  },
  i52: {
    intro: [{ ...PELL, key: 'story.i52.intro' }],
    outro: [{ ...PELL, key: 'story.i52.outro' }],
  },
  i53: {
    intro: [{ ...PELL, key: 'story.i53.intro' }],
    outro: [{ ...PELL, key: 'story.i53.outro' }],
  },
  i54: {
    intro: [{ ...PELL, key: 'story.i54.intro' }],
    outro: [{ ...PELL, key: 'story.i54.outro' }],
  },
  l1c: {
    intro: [
      { ...PELL, key: 'story.l1c.intro.1', art: '/art2d/ui/story-l1c-intro-1.webp', focus: [0.12, 0.25] },
      { ...PELL, key: 'story.l1c.intro.2', art: '/art2d/ui/story-l1c-intro-2.webp', focus: [0.45, 0.6] },
      { ...PELL, key: 'story.l1c.intro.3', art: '/art2d/ui/story-l1c-intro-3.webp', focus: [0.85, 0.55] },
    ],
    outro: [
      { ...PELL, key: 'story.l1c.outro.1', art: '/art2d/ui/story-l1c-outro-1.webp', focus: [0.87, 0.24] },
      { ...PELL, key: 'story.l1c.outro.2', art: '/art2d/ui/story-l1c-outro-2.webp', focus: [0.15, 0.45] },
    ],
  },
};

/** Campaign islands that have a painted intro and outro but no written story yet. */
export const GENERIC_STORY_ISLANDS: readonly string[] = Array.from({ length: 24 }, (_, i) => `i${String(i + 1).padStart(2, '0')}`);

/** One beat per part: the island's painting and a neutral caption from its name and subtitle. */
function genericBeats(level: StoryLevel, part: StoryPart): PlaceholderBeat[] {
  if (!GENERIC_STORY_ISLANDS.includes(level.id)) return [];
  const name = level.name ? islandName({ id: level.id, name: level.name }) : '';
  const sub = level.subtitle ? islandSubtitle({ id: level.id, subtitle: level.subtitle }).replace(/[.!…\s]+$/u, '') : '';
  if (!name) return [];
  const key: MsgKey = part === 'intro' ? (sub ? 'story.generic.intro' : 'story.generic.introShort') : 'story.generic.outro';
  return [{ ...PELL, key, params: { name, subtitle: sub }, art: `/art2d/ui/story-${level.id}-${part}-1.webp` }];
}

const placeholderBeats = (beats: readonly PlaceholderBeat[]): StoryBeat[] =>
  beats.map((b) => ({
    text: t(b.key, b.params),
    ...(b.art ? { art: b.art } : {}),
    ...(b.speaker ? { speaker: t(b.speaker) } : {}),
    ...(b.portrait ? { portrait: b.portrait } : {}),
    ...(b.focus ? { focus: b.focus } : {}),
  }));

function normBeat(v: unknown): StoryBeat | null {
  if (typeof v === 'string') return v.trim() ? { text: v.trim() } : null;
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const text = typeof o.text === 'string' ? o.text.trim() : '';
  if (!text) return null;
  const speaker = typeof o.speaker === 'string' && o.speaker.trim() ? o.speaker.trim() : undefined;
  const f = o.focus;
  const focus =
    Array.isArray(f) && f.length === 2 && f.every((n) => typeof n === 'number' && Number.isFinite(n))
      ? ([Math.max(0, Math.min(1, f[0] as number)), Math.max(0, Math.min(1, f[1] as number))] as const)
      : undefined;
  const portrait = typeof o.portrait === 'string' && o.portrait ? o.portrait : undefined;
  return { text, ...(typeof o.art === 'string' && o.art ? { art: o.art } : {}), ...(speaker ? { speaker } : {}), ...(portrait ? { portrait } : {}), ...(focus ? { focus } : {}) };
}

/**
 * Normalises any accepted shape to at most `max` beats: 3 for the short story (the storybook card's
 * 2-3 panels); the full story (src/story/) passes more and the card turns one page at a time.
 */
export function normalizeBeats(raw: unknown, max = 3): StoryBeat[] {
  if (!Array.isArray(raw)) return [];
  const out: StoryBeat[] = [];
  for (const v of raw) {
    const b = normBeat(v);
    if (b) out.push(b);
    if (out.length === max) break;
  }
  return out;
}

/** What the story lookup reads from a level (name / subtitle feed the generic captions). */
export type StoryLevel = Pick<LevelDef, 'id'> & Partial<Pick<LevelDef, 'name' | 'subtitle'>>;

/**
 * The island's beats for a part: level data first, then the hand-written placeholder table, then
 * the generic painted beat (islands in `GENERIC_STORY_ISLANDS`), else none.
 */
export function storyBeats(level: StoryLevel, part: StoryPart): StoryBeat[] {
  const story = (level as { story?: unknown }).story;
  if (story && typeof story === 'object') {
    const fromData = normalizeBeats((story as Record<string, unknown>)[part]);
    if (fromData.length > 0) return fromData;
  }
  const written = PLACEHOLDER_STORY[level.id]?.[part];
  return normalizeBeats(placeholderBeats(written && written.length > 0 ? written : genericBeats(level, part)));
}

/** Default vignette centres when beats carry no `focus`: left, middle, right of the map. */
export function defaultFocus(i: number, n: number): readonly [number, number] {
  if (n <= 1) return [0.5, 0.5];
  const fx = 0.18 + (0.64 * i) / (n - 1);
  return [fx, i % 2 === 0 ? 0.4 : 0.6];
}
