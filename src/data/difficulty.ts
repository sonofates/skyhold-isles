import type { LevelDef } from './levels/types.ts';
import { MARKET_RULES } from './market.ts';
import { combineRunModifiers, type RunModifierPatch, type RunModifiers } from './runModifiers.ts';

/**
 * Difficulty: a layer ON TOP of each island's own tuning, applied in the sim like a challenge
 * (a deterministic RunModifiers patch). Normal has no global patch. Selected early campaign
 * islands have separate formation adjustments. Numbers and the sim pass behind
 * them: docs/difficulty.md (`npm run sim:difficulty`).
 *
 * Rewards: Normal and Hard earn stars as usual (a Hard win also earns the island's Hard ribbon);
 * an Easy win unlocks the next island but awards at most 1 star and no challenge badges, so
 * Easy is a way through, not a star farm. Daily Squall and Endless always run on Normal (their
 * records stay comparable).
 */
export type DifficultyId = 'easy' | 'normal' | 'hard';

/** Apply the island-specific Hard adjustment exactly once, after run modifiers. */
export function islandEnemyHp(id: DifficultyId, base: number, hardHp?: number): number {
  return base * (id === 'hard' && hardHp !== undefined && Number.isFinite(hardHp) && hardHp > 0 ? hardHp : 1);
}

export const DIFFICULTY_IDS: readonly DifficultyId[] = ['easy', 'normal', 'hard'];

export const DEFAULT_DIFFICULTY: DifficultyId = 'normal';

export interface DifficultyDef {
  readonly id: DifficultyId;
  /** Applied after Workshop upgrades and challenges (see `combineRunModifiers` stacking rules). */
  readonly patch: RunModifierPatch;
  /** Most stars a win on this difficulty awards (Easy: 1). */
  readonly maxStars: 1 | 2 | 3;
  /** Challenge switches can be combined with it (and their badges earned). */
  readonly allowsChallenges: boolean;
}

export const DIFFICULTIES: Readonly<Record<DifficultyId, DifficultyDef>> = {
  easy: {
    id: 'easy',
    patch: { marketDifficulty: 'easy', enemyHpMul: 0.65, enemySpeedMul: 0.92, startGoldMul: 1.25, bonusLives: 5 },
    maxStars: 1,
    allowsChallenges: false,
  },
  normal: {
    id: 'normal',
    patch: {},
    maxStars: 3,
    allowsChallenges: true,
  },
  hard: {
    id: 'hard',
    patch: {
      marketDifficulty: 'hard', itemUseCap: MARKET_RULES.useCap.hard,
      enemyHpMul: 1.09,
      startGoldMul: 0.87, startGoldBonus: -250, killGoldMul: 1.3,
    },
    maxStars: 3,
    allowsChallenges: true,
  },
};

// One-based wave numbers, as shown to the player. Preserve the opening waves,
// existing group multipliers, gold rewards and the shared island data.
const formations = (fromWave: number, mul: number): RunModifierPatch => ({ formationHp: { fromWave, mul } });
// Long Voyage v1 was calibrated against this pressure table. Keep it independent
// of Normal wave adjustments. All modes use the same tower definitions.
export const VOYAGE_V1_PRESSURE: Readonly<Partial<Record<string, RunModifierPatch>>> = {
  i03: formations(11, 0.68),
  i06: formations(12, 0.95),
  i08: formations(13, 0.9),
  i09: formations(12, 0.91),
  i11: formations(12, 0.82),
  i14: formations(11, 0.75),
  i15: formations(11, 0.68),
  i16: formations(15, 0.9),
  i30: formations(15, 0.92),
  i35: formations(17, 0.50),
  i36: formations(18, 0.50),
};
const campaignTuning: Record<DifficultyId, Readonly<Partial<Record<string, RunModifierPatch>>>> = {
  normal: {
    ...VOYAGE_V1_PRESSURE,
    // Match the opening route with earned campaign ranks. Keep the demo's
    // own kit, difficulty table and verification hashes independent.
    i02: formations(6, 0.91),
    i03: formations(5, 0.68),
    i05: formations(3, 0.66),
    i06: formations(6, 0.68),
    i07: formations(5, 0.64),
    i08: formations(4, 0.64),
    i09: formations(4, 0.61),
    // Normal story only. Retain the authored groups and boss beats after
    // the opening. Scale enemy health from the indicated wave onward.
    i10: formations(8, 0.69),
    i11: formations(8, 0.79),
    i12: formations(3, 0.54),
    i13: formations(3, 0.77),
    i14: formations(10, 0.62),
    i15: formations(7, 0.74),
    i16: formations(9, 0.74),
    i17: formations(11, 0.98),
    i18: formations(3, 0.60),
    i20: formations(3, 0.81),
    i23: formations(3, 0.78),
    i25: formations(5, 0.93),
    i26: formations(7, 0.89),
    i28: formations(13, 0.96),
    i29: formations(3, 0.72),
    i31: formations(10, 0.90),
    i32: formations(3, 0.76),
    i33: formations(13, 0.96),
    i43: formations(3, 0.55),
  },
  easy: {
    i10: formations(12, 0.8),
    i12: formations(12, 0.6),
    i25: formations(6, 0.55),
    i26: formations(6, 0.6),
    i16: formations(14, 0.75),
  },
  hard: {},
};

/** Apply once when starting an ordinary painted campaign run, after difficulty.
 * Replay playback uses its own recorded modifiers and never looks up this table. */
export function withCampaignTuning(base: RunModifiers, levelId: string): RunModifiers {
  const patch = campaignTuning[base.marketDifficulty][levelId];
  return patch ? combineRunModifiers(base, patch) : base;
}

// Pay for an early upgrade or split the opening between air and ground.
// Numbers are wave one and wave two counts. Only the named story islands
// change, so daily, custom, endless and Long Voyage use the authored levels.
type Opening = { bonus: number } | { flyers: readonly [number, number]; hp: number };
const openings: Readonly<Partial<Record<string, Opening>>> = {
  i10: { bonus: 50 },
  i11: { bonus: 35 },
  i12: { flyers: [12, 6], hp: 2.8 },
  i13: { flyers: [13, 3], hp: 2.3 },
  i15: { bonus: 35 },
  i16: { bonus: 35 },
  i18: { flyers: [13, 3], hp: 4 },
  i20: { flyers: [13, 3], hp: 3.3 },
  i23: { flyers: [14, 4], hp: 3 },
  i25: { bonus: 50 },
  i28: { bonus: 150 },
  i29: { flyers: [13, 5], hp: 2.3 },
  i32: { flyers: [12, 6], hp: 3 },
  i43: { flyers: [18, 0], hp: 2.3 },
};

function openingWaves(level: LevelDef, plan: Opening): LevelDef {
  return {
    ...level,
    waves: level.waves.map((wave, index) => {
      if ('bonus' in plan) return index === 0 ? { ...wave, clearBonus: wave.clearBonus + plan.bonus } : wave;
      const count = plan.flyers[index];
      if (!count) return wave;
      return {
        ...wave,
        groups: [
          ...wave.groups.map(g => ({ ...g, count: Math.ceil(g.count / 2) })),
          { enemyType: 'flyer' as const, count, startDelay: 1, spawnInterval: plan.flyers[1] ? 0.52 : 0.46, hpScale: plan.hp },
        ],
      };
    }),
  };
}

// Resolve after rhythm insertion. Keep the authored islands, other modes and
// the two existing final-wave modifiers intact. Wave numbers are one-based.
export function campaignLevel(level: LevelDef, difficulty: DifficultyId): LevelDef {
  if (difficulty !== 'normal') return level;
  const plan = openings[level.id];
  if (plan) return openingWaves(level, plan);
  if (level.id !== 'i35' && level.id !== 'i36') return level;
  const forge = level.id === 'i35';
  const first = forge ? 11 : 17;
  const last = forge ? 13 : 17;
  const hp = forge ? 0.78 : 0.55;
  return {
    ...level,
    waves: level.waves.map((wave, index) => {
      const n = index + 1;
      if (n < first || n > last || n === level.waves.length) return wave;
      return {
        ...wave,
        // A lighter pack alone still bankrupted the forge defense by wave 16.
        clearBonus: wave.clearBonus + (forge ? 150 : 0),
        groups: wave.groups.map(g => ({ ...g, hpScale: (g.hpScale ?? 1) * hp })),
      };
    }),
  };
}

export function isDifficultyId(v: unknown): v is DifficultyId {
  return v === 'easy' || v === 'normal' || v === 'hard';
}

/** URL / storage value → difficulty, null when it is not one (callers decide the fallback). */
export function parseDifficulty(raw: unknown): DifficultyId | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  return isDifficultyId(v) ? v : null;
}

export function difficultyPatch(id: DifficultyId): RunModifierPatch {
  return (DIFFICULTIES[id] ?? DIFFICULTIES.normal).patch;
}

/** Effective island starting gold on `id` (same rounding and ≥ 0 floor as SimWorld). */
export function startingGoldForDifficulty(baseGold: number, id: DifficultyId): number {
  const p = difficultyPatch(id);
  const mul = p.startGoldMul !== undefined && Number.isFinite(p.startGoldMul) ? p.startGoldMul : 1;
  const bonus = p.startGoldBonus !== undefined && Number.isFinite(p.startGoldBonus) ? Math.round(p.startGoldBonus) : 0;
  return Math.max(0, Math.round(baseGold * mul) + bonus);
}

/** Stacks the difficulty patch on already composed run modifiers (Normal returns `base` as is). */
export function withDifficulty(base: RunModifiers, id: DifficultyId): RunModifiers {
  if (!isDifficultyId(id) || id === 'normal') return base;
  return combineRunModifiers(base, DIFFICULTIES[id].patch);
}

/** Stars a win on `id` awards (the performance stars capped by the difficulty). */
export function starsAwarded(stars: number, id: DifficultyId): 1 | 2 | 3 {
  const s = Number.isFinite(stars) ? Math.max(1, Math.min(3, Math.round(stars))) : 1;
  const cap = (DIFFICULTIES[id] ?? DIFFICULTIES.normal).maxStars;
  return Math.min(s, cap) as 1 | 2 | 3;
}

/**
 * Per-island best stars awarded on each difficulty (0 = never won there). Saves from before
 * difficulty existed have no record: every win they hold was played on the island's tuning, so
 * they read as Normal wins (`difficultyWinsOf`).
 */
export type DifficultyWins = Record<DifficultyId, number[]>;

const clampStars = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(3, Math.floor(v))) : 0;

/** Sanitises a stored record onto `count` islands (null when `raw` is not a record at all). */
export function sanitizeDifficultyWins(raw: unknown, count: number): DifficultyWins | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const list = (v: unknown, cap: number): number[] =>
    Array.from({ length: n }, (_, i) => Math.min(cap, clampStars(Array.isArray(v) ? v[i] : 0)));
  return {
    easy: list(r.easy, DIFFICULTIES.easy.maxStars),
    normal: list(r.normal, 3),
    hard: list(r.hard, 3),
  };
}

/** The save's per-difficulty record, deriving it for a legacy save (all its wins = Normal). */
export function difficultyWinsOf(progress: {
  readonly bestStars: readonly number[];
  readonly difficultyWins?: unknown;
}): DifficultyWins {
  const n = progress.bestStars.length;
  return (
    sanitizeDifficultyWins(progress.difficultyWins, n) ?? {
      easy: new Array<number>(n).fill(0),
      normal: progress.bestStars.map(clampStars),
      hard: new Array<number>(n).fill(0),
    }
  );
}

/** Best of two records (merging saves): per island, per difficulty, the higher one. */
export function mergeDifficultyWins(a: DifficultyWins, b: DifficultyWins, count: number): DifficultyWins {
  const n = Math.max(0, Math.floor(count));
  const m = (x: readonly number[], y: readonly number[]): number[] =>
    Array.from({ length: n }, (_, i) => Math.max(clampStars(x[i]), clampStars(y[i])));
  return { easy: m(a.easy, b.easy).map((v) => Math.min(v, DIFFICULTIES.easy.maxStars)), normal: m(a.normal, b.normal), hard: m(a.hard, b.hard) };
}
