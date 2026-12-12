import type { TowerType } from '../core/types.ts';
import type { LevelDef } from './levels/types.ts';
import {
  combineRunModifiers,
  hasModifierEffectIn2D,
  type RunModifierPatch,
  type RunModifiers,
} from './runModifiers.ts';

/**
 * Island challenges: optional handicaps unlocked after an island's first clear. Winning with a
 * challenge toggled on earns its badge plus one bonus star (Workshop currency). Several can be
 * stacked in one run; each one won counts. A challenge win is still a normal win (stars, unlocks).
 */
export type ChallengeId =
  | 'thaw'
  | 'quietGuns'
  | 'bowless'
  | 'staticFree'
  | 'galeForce'
  | 'ironTide'
  | 'thinPurse'
  | 'glassSanctuary'
  | 'silentSkies'
  | 'championHost';

export interface ChallengeDef {
  readonly id: ChallengeId;
  readonly name: string;
  readonly description: string;
  /** Tower whose icon represents a ban (UI); absent for rule changes. */
  readonly bannedIcon?: TowerType;
  readonly patch: RunModifierPatch;
}

export const CHALLENGES: Readonly<Record<ChallengeId, ChallengeDef>> = {
  thaw: {
    id: 'thaw',
    name: 'Thaw',
    description: 'Frost Towers cannot be built',
    bannedIcon: 'frost',
    patch: { bannedTowers: ['frost'] },
  },
  quietGuns: {
    id: 'quietGuns',
    name: 'Quiet Guns',
    description: 'Cannons and Mortars cannot be built',
    bannedIcon: 'cannon',
    patch: { bannedTowers: ['cannon', 'mortar'] },
  },
  bowless: {
    id: 'bowless',
    name: 'Bowless',
    description: 'Archer Towers cannot be built',
    bannedIcon: 'archer',
    patch: { bannedTowers: ['archer'] },
  },
  staticFree: {
    id: 'staticFree',
    name: 'Still Air',
    description: 'Tesla Towers cannot be built',
    bannedIcon: 'tesla',
    patch: { bannedTowers: ['tesla'] },
  },
  galeForce: {
    id: 'galeForce',
    name: 'Gale Force',
    description: 'Foes move 12% faster',
    patch: { enemySpeedMul: 1.12 },
  },
  ironTide: {
    id: 'ironTide',
    name: 'Iron Tide',
    description: 'Foes have 12% more health',
    patch: { enemyHpMul: 1.12 },
  },
  thinPurse: {
    id: 'thinPurse',
    name: 'Thin Purse',
    description: '30% less starting gold, foes drop 15% less',
    patch: { startGoldMul: 0.7, killGoldMul: 0.85 },
  },
  glassSanctuary: {
    id: 'glassSanctuary',
    name: 'Glass Sanctuary',
    description: 'Only 8 lives (Workshop lives ignored)',
    patch: { maxLives: 8 },
  },
  silentSkies: {
    id: 'silentSkies',
    name: 'Silent Skies',
    description: 'Meteor Strike and Overcharge are disabled',
    patch: { abilitiesDisabled: true, itemsDisabled: true },
  },
  championHost: {
    id: 'championHost',
    name: 'Champion Host',
    description: 'The largest group of every wave arrives Empowered',
    patch: { championWaves: true },
  },
};

export const CHALLENGE_IDS = Object.keys(CHALLENGES) as ChallengeId[];

/**
 * Hand-picked pairs per island (keyed by level id so reordering never shuffles badges). Each pair
 * mixes a build restriction with a rule change that fits the island's theme.
 */
const CLASSIC_CHALLENGES: Readonly<Record<string, readonly ChallengeId[]>> = {
  'sunlit-meadow': ['bowless', 'glassSanctuary'],
  'twin-bridge-cay': ['quietGuns', 'galeForce'],
  'highland-citadel': ['thaw', 'thinPurse'],
  'emerald-stepping-stones': ['staticFree', 'ironTide'],
  'windmill-switchback': ['galeForce', 'silentSkies'],
  'crescent-lagoon': ['bowless', 'thinPurse'],
  'skybridge-gauntlet': ['quietGuns', 'glassSanctuary'],
  'sunken-bastion': ['thaw', 'silentSkies'],
  'grand-skyhold': ['ironTide', 'glassSanctuary'],
  'confluence-terraces': ['staticFree', 'galeForce'],
  'galewatch-spires': ['bowless', 'silentSkies'],
  'lanternfall-hollow': ['thaw', 'ironTide'],
  'stormcrown-citadel': ['quietGuns', 'thinPurse'],
  // Islands 14-16 (CONTENT branch, merged on integration-day). Picked from a per-challenge greedy
  // sweep on the merged levels (see PROGRESS-skyhold-day-campaign).
  'amberstone-mesa': ['bowless', 'galeForce'],
  'moonwell-crossing': ['silentSkies', 'glassSanctuary'],
  'emberglass-sanctum': ['thaw', 'ironTide'],
};

/** Level ids with a hand-picked pair (tests check they are real or known-pending islands). */
export const HAND_PICKED_CHALLENGE_ISLANDS: readonly string[] = Object.keys(CLASSIC_CHALLENGES);

/** Campaign ids are stable across chapter reorders. Each slot is checked separately
 * by scripts/qaChallengeSweep.ts, without changing the normal campaign bot. */
export const ISLAND_CHALLENGES: Readonly<Record<string, readonly [ChallengeId, ChallengeId]>> = {
  l1c: ['bowless', 'glassSanctuary'],
  i01: ['thaw', 'thinPurse'],
  i02: ['quietGuns', 'galeForce'],
  i03: ['thaw', 'thinPurse'],
  i04: ['staticFree', 'ironTide'],
  i05: ['galeForce', 'silentSkies'],
  i06: ['thaw', 'glassSanctuary'],
  i07: ['bowless', 'galeForce'],
  i08: ['staticFree', 'glassSanctuary'],
  i09: ['ironTide', 'championHost'],
  i10: ['staticFree', 'galeForce'],
  i11: ['galeForce', 'silentSkies'],
  i12: ['bowless', 'ironTide'],
  i13: ['thaw', 'championHost'],
  i14: ['bowless', 'galeForce'],
  i15: ['silentSkies', 'glassSanctuary'],
  i16: ['thinPurse', 'ironTide'],
  i17: ['staticFree', 'championHost'],
  i18: ['thaw', 'glassSanctuary'],
  i19: ['bowless', 'championHost'],
  i20: ['glassSanctuary', 'championHost'],
  i21: ['staticFree', 'galeForce'],
  i22: ['quietGuns', 'thinPurse'],
  i23: ['bowless', 'thinPurse'],
  i24: ['silentSkies', 'ironTide'],
  i25: ['staticFree', 'thinPurse'],
  i26: ['bowless', 'ironTide'],
  i27: ['quietGuns', 'championHost'],
  i28: ['quietGuns', 'thinPurse'],
  i29: ['staticFree', 'championHost'],
  i30: ['bowless', 'galeForce'],
  i31: ['quietGuns', 'ironTide'],
  i32: ['staticFree', 'ironTide'],
  i33: ['staticFree', 'championHost'],
  i34: ['bowless', 'staticFree'],
  i35: ['staticFree', 'ironTide'],
  i36: ['galeForce', 'championHost'],
  i37: ['bowless', 'ironTide'],
  i38: ['thaw', 'thinPurse'],
  i39: ['quietGuns', 'silentSkies'],
  i40: ['bowless', 'thinPurse'],
  i41: ['thaw', 'galeForce'],
  i42: ['quietGuns', 'ironTide'],
  i43: ['staticFree', 'championHost'],
  i44: ['quietGuns', 'championHost'],
  i45: ['silentSkies', 'championHost'],
  i46: ['bowless', 'silentSkies'],
  i47: ['quietGuns', 'galeForce'],
  i48: ['staticFree', 'championHost'],
  i49: ['bowless', 'staticFree'],
  i50: ['thinPurse', 'championHost'],
  i51: ['silentSkies', 'ironTide'],
  i52: ['quietGuns', 'galeForce'],
  i53: ['bowless', 'championHost'],
  i54: ['quietGuns', 'championHost'],
};

/** Fallback for islands without a hand-picked pair (e.g. islands added later), by difficulty. */
const DEFAULT_BY_DIFFICULTY: Readonly<Record<LevelDef['difficulty'], readonly ChallengeId[]>> = {
  Breezy: ['bowless', 'glassSanctuary'],
  Challenging: ['thaw', 'galeForce'],
  Heroic: ['quietGuns', 'thinPurse'],
  Master: ['silentSkies', 'ironTide'],
};

export function challengesForLevel(
  level: Pick<LevelDef, 'id' | 'difficulty'> & { readonly layout2d?: unknown },
): readonly ChallengeId[] {
  const offered = ISLAND_CHALLENGES[level.id] ?? CLASSIC_CHALLENGES[level.id] ?? DEFAULT_BY_DIFFICULTY[level.difficulty] ?? [];
  return level.layout2d ? offered.filter((id) => isChallengeEffectiveIn2D(CHALLENGES[id])) : offered;
}

// Preserve each complete set independently. Combining awards from unrelated sets
// would incorrectly grant a crown after a balance update.
const PREVIOUS_PAIRS: Readonly<Partial<Record<string, readonly [ChallengeId, ChallengeId]>>> = {
  i44: ['quietGuns', 'thinPurse'],
  i48: ['staticFree', 'thinPurse'],
  i53: ['staticFree', 'championHost'],
};

function retiredPairs(level: Pick<LevelDef, 'id' | 'difficulty'>): readonly (readonly ChallengeId[])[] {
  if (!ISLAND_CHALLENGES[level.id]) return [];
  const original = DEFAULT_BY_DIFFICULTY[level.difficulty];
  const previous = PREVIOUS_PAIRS[level.id];
  return previous ? [original, previous] : [original];
}

/** Pre-retune medals still count toward the logbook, feats and existing crowns.
 * Never grant a replacement badge or duplicate its Workshop star. */
export function legacyChallenges(level: Pick<LevelDef, 'id' | 'difficulty'>): readonly ChallengeId[] {
  return [...new Set(retiredPairs(level).flat())];
}

/** Old crowns were awarded for completing the old pair, not any mix of two ids. */
export function masteryChallenges(level: LevelDef, done: readonly string[]): readonly ChallengeId[] {
  return retiredPairs(level).find(pair => pair.every(id => done.includes(id))) ?? challengesForLevel(level);
}

/** The logbook tracks the best single pair, just like mastery. Keep every historical award on disk. */
export function earnedBadges(level: LevelDef, done: readonly string[]): number {
  const offered = challengesForLevel(level);
  const matches = (pair: readonly ChallengeId[]) => pair.filter(id => done.includes(id)).length;
  return Math.min(offered.length, Math.max(matches(offered), ...retiredPairs(level).map(matches)));
}

/**
 * Data-driven check for whether a challenge's modifier patch actually alters a 2D plot-map run
 * (abilities, economy, lives, enemy stats, champions, and bans/multipliers on existing 2D towers).
 */
export function isChallengeEffectiveIn2D(challenge: Pick<ChallengeDef, 'patch'>): boolean {
  return hasModifierEffectIn2D(challenge.patch);
}

/** Challenge IDs whose rules have a real gameplay effect in 2D (includes `silentSkies`). */
export const CHALLENGE_IDS_2D: readonly ChallengeId[] = CHALLENGE_IDS.filter((id) =>
  isChallengeEffectiveIn2D(CHALLENGES[id]),
);

export function isChallengeId(id: unknown): id is ChallengeId {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(CHALLENGES, id);
}

/** Only challenges offered on this island, deduplicated, in the island's order. */
export function sanitizeChallengeSelection(
  level: Pick<LevelDef, 'id' | 'difficulty'> & { readonly layout2d?: unknown },
  selected: readonly unknown[],
): ChallengeId[] {
  if (!Array.isArray(selected)) return [];
  const offered = challengesForLevel(level);
  return offered.filter((id) => selected.includes(id));
}

export function challengeModifiers(ids: readonly ChallengeId[]): RunModifiers {
  if (!Array.isArray(ids) || ids.length === 0) return combineRunModifiers();
  return combineRunModifiers({ itemsDisabled: ids.some(isChallengeId) }, ...ids.filter(isChallengeId).map((id) => CHALLENGES[id].patch));
}

/** Workshop upgrades + the run's challenges (challenges' `maxLives` overrides Workshop lives). */
export function runModifiersFor(
  workshop: RunModifiers,
  challenges: readonly ChallengeId[],
): RunModifiers {
  if (!Array.isArray(challenges) || challenges.length === 0) return workshop;
  const valid = challenges.filter(isChallengeId);
  if (valid.length === 0) return workshop;
  return combineRunModifiers(workshop, { itemsDisabled: valid.length > 0 }, ...valid.map((id) => CHALLENGES[id].patch));
}
