/**
 * Pure mode, challenge, Daily Squall, Endless, and run-modifier helpers for the 2D front end.
 *
 * Reuses the 3D build's data and composition functions (`workshopModifiers`, `runModifiersFor`,
 * `challengesForLevel`, `dailyChallengeFor`, `utcDayNumber`) without forking any math.
 */
import type { ProgressData } from '../../core/types.ts';
import {
  CHALLENGE_IDS_2D,
  CHALLENGES,
  challengesForLevel,
  isChallengeEffectiveIn2D,
  isChallengeId,
  runModifiersFor,
  type ChallengeDef,
  type ChallengeId,
} from '../../data/challenges.ts';
import { dailyChallengeFor, utcDayNumber, type DailyChallenge } from '../../data/daily.ts';
import { campaignLevel, DIFFICULTIES, parseDifficulty, withCampaignTuning, withDifficulty, type DifficultyId } from '../../data/difficulty.ts';
import { getLevelById, LEVELS_2D } from '../../data/levels2d/index.ts';
import type { LevelDef } from '../../data/levels/types.ts';
import { isNeutralRun, NEUTRAL_RUN_MODIFIERS, runStartingGold, type RunModifiers } from '../../data/runModifiers.ts';
import { sanitizeRanks, workshopModifiers, type WorkshopRanks } from '../../data/workshop.ts';
import type { RunConfig } from '../../game/runConfig.ts';
import { indexOf2D } from './progress2d.ts';

export { audioSettings2d, type AudioSettings2D } from '../settings2d.ts';

export interface AvailableChallenge2D extends ChallengeDef {
  /** Whether the player has already earned this challenge's badge on the island. */
  readonly completed: boolean;
}

export interface Daily2D extends DailyChallenge {
  readonly levelId: string;
  readonly level: LevelDef;
}

export interface ResolvedRun2D {
  readonly levelId: string;
  readonly level: LevelDef | null;
  readonly runConfig: RunConfig;
  readonly modifiers: RunModifiers;
}

export interface ResolveQueryOptions2D {
  readonly nowMs?: number;
  readonly levels?: readonly LevelDef[];
  readonly lookupLevel?: (id: string) => LevelDef | null;
  readonly warn?: (msg: string) => void;
  /** Include saved Workshop upgrades in `modifiers` (true in normal play, false in debug scenes). */
  readonly applySaveModifiers?: boolean;
}

function isPosFinite(val: unknown): boolean {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

function isIslandCleared(progress: ProgressData, index: number): boolean {
  const rawDw = progress.difficultyWins ?? (progress as unknown as { readonly dw?: unknown }).dw;
  const dw =
    rawDw && typeof rawDw === 'object' && !Array.isArray(rawDw)
      ? (rawDw as Partial<
          Record<'easy' | 'normal' | 'hard' | 'e' | 'n' | 'h', readonly unknown[] | undefined>
        >)
      : undefined;
  return (
    isPosFinite(progress.clears?.[index]) ||
    isPosFinite(progress.bestStars?.[index]) ||
    isPosFinite(dw?.easy?.[index]) ||
    isPosFinite(dw?.e?.[index]) ||
    isPosFinite(dw?.normal?.[index]) ||
    isPosFinite(dw?.n?.[index]) ||
    isPosFinite(dw?.hard?.[index]) ||
    isPosFinite(dw?.h?.[index])
  );
}

/**
 * Island challenges offered on `levelId` for the briefing card.
 * Locked (returns `[]`) until the island has been cleared at least once, matching the 3D briefing.
 */
export function availableChallenges(
  levelId: string,
  progress: ProgressData,
  levels: readonly LevelDef[] = LEVELS_2D,
): AvailableChallenge2D[] {
  const i = indexOf2D(levelId, levels);
  if (i < 0 || !isIslandCleared(progress, i)) return [];
  const rawDone = Array.isArray(progress.challengeClears) ? progress.challengeClears[i] : undefined;
  const done = Array.isArray(rawDone) ? rawDone : [];
  return challengesForLevel(levels[i]).map((id) => ({
    ...CHALLENGES[id],
    completed: done.includes(id),
  }));
}

/**
 * The Daily island pinned for a UTC day: the island the day first showed and the islands cleared
 * then. The pick hashes over the cleared list, so without the pin clearing one more island during
 * the day would move today's Daily (a free re-roll, and an open Daily link would play a plain run).
 */
interface DailyPin2D {
  readonly day: number;
  readonly levelId: string;
  readonly cleared: readonly string[];
}

export const DAILY_PIN_2D_KEY = 'skyhold2d_daily_pin_v1';
/** Two pinned days: a new Daily and its adjacent day, for the UTC midnight grace. */
const DAILY_PIN_DAYS = 2;
let dailyPins: DailyPin2D[] | null = null;

function pinStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function loadDailyPins(): DailyPin2D[] {
  if (dailyPins) return dailyPins;
  dailyPins = [];
  try {
    const raw = pinStorage()?.getItem(DAILY_PIN_2D_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) {
      for (const p of parsed as unknown[]) {
        if (!p || typeof p !== 'object') continue;
        const r = p as Record<string, unknown>;
        if (
          typeof r.day === 'number' && Number.isFinite(r.day) &&
          typeof r.levelId === 'string' &&
          Array.isArray(r.cleared) && r.cleared.every((c) => typeof c === 'string')
        ) {
          dailyPins.push({ day: r.day, levelId: r.levelId, cleared: r.cleared as string[] });
        }
      }
    }
  } catch {
    // Corrupt pin: the Daily falls back to the plain pick.
  }
  return dailyPins;
}

function saveDailyPin(pin: DailyPin2D): void {
  const pins = loadDailyPins().filter((p) => p.day !== pin.day);
  // Always keep the requested date after a clock correction. Prefer its previous day for grace,
  // or its next day when resolving yesterday after midnight; this also survives another rollover.
  const adjacent = pins.find((p) => p.day === pin.day - 1) ?? pins.find((p) => p.day === pin.day + 1);
  dailyPins = [pin, ...(adjacent ? [adjacent] : pins)].slice(0, DAILY_PIN_DAYS);
  try {
    pinStorage()?.setItem(DAILY_PIN_2D_KEY, JSON.stringify(dailyPins));
  } catch {
    // Storage full / blocked: the in-memory pin still holds for this session.
  }
}

/** Forgets every pinned Daily (progress reset, tests). */
export function clearDailyPins2D(): void {
  dailyPins = [];
  try {
    pinStorage()?.removeItem(DAILY_PIN_2D_KEY);
  } catch {
    // ignore
  }
}

/**
 * Deterministic Daily Squall for `date` (UTC day) over the 2D island list.
 * - When `progress` is passed, picks only among cleared islands (returns `null` until one is cleared).
 *   The island is pinned for the day: islands cleared later that day do not move it (the pin holds
 *   while every island cleared when it was set is still cleared, so a reset or another save drops it).
 * - When `progress` is omitted, picks deterministically across all `levels` (pure date lookup).
 */
export function dailyForToday(
  date: Date | number,
  progress?: ProgressData,
  levels: readonly LevelDef[] = LEVELS_2D,
): Daily2D | null {
  const ms = date instanceof Date ? date.getTime() : date;
  if (typeof ms !== 'number' || !Number.isFinite(ms) || levels.length === 0) return null;
  const cleared: number[] = [];
  if (progress) {
    levels.forEach((_, i) => {
      if (isIslandCleared(progress, i)) cleared.push(i);
    });
  } else {
    levels.forEach((_, i) => cleared.push(i));
  }
  const day = utcDayNumber(ms);
  const dc = dailyChallengeFor(day, cleared, CHALLENGE_IDS_2D);
  if (!dc) return null;
  let levelIndex = dc.levelIndex;
  if (progress) {
    const clearedIds = cleared.map((i) => levels[i].id);
    const pin = loadDailyPins().find((p) => p.day === day);
    const pinnedIndex = pin ? levels.findIndex((l) => l.id === pin.levelId) : -1;
    if (pin && pinnedIndex >= 0 && cleared.includes(pinnedIndex) && pin.cleared.every((id) => clearedIds.includes(id))) {
      levelIndex = pinnedIndex;
    } else if (levels[levelIndex]) {
      saveDailyPin({ day, levelId: levels[levelIndex].id, cleared: clearedIds });
    }
  }
  const level = levels[levelIndex];
  if (!level) return null;
  return { ...dc, levelIndex, levelId: level.id, level };
}

/**
 * Whether Endless mode can be started from `levelId`'s briefing card.
 * Unlocks once the island has been cleared at least once.
 */
export function canPlayEndless(
  levelId: string,
  progress: ProgressData,
  levels: readonly LevelDef[] = LEVELS_2D,
): boolean {
  const i = indexOf2D(levelId, levels);
  return i >= 0 && isIslandCleared(progress, i);
}

/**
 * Composes Workshop ranks + active challenges into `RunModifiers`, using the exact 3D functions
 * (`GameSession.buildRunModifiers` = `runModifiersFor(workshopModifiers(workshop), challenges)`),
 * then stacks the difficulty patch on top (Normal adds nothing).
 */
export function composeRunModifiers2D(
  workshop: WorkshopRanks,
  challenges: readonly ChallengeId[] = [],
  difficulty: DifficultyId = 'normal',
): RunModifiers {
  return withDifficulty(runModifiersFor(workshopModifiers(workshop), challenges), difficulty);
}

/**
 * Starting gold the island briefing shows for a choice: the same composed run modifiers the run
 * gets (Workshop ranks, challenges, difficulty), so Sky Treasury and Thin Purse are included.
 */
export function briefingStartGold2D(
  baseGold: number,
  workshop: WorkshopRanks,
  challenges: readonly ChallengeId[],
  difficulty: DifficultyId,
): number {
  return runStartingGold(baseGold, composeRunModifiers2D(sanitizeRanks(workshop), challenges, difficulty));
}

/**
 * URL builder for 2D runs (`?level=<id>` plus optional `challenge`, `daily=1`, `endless=1`,
 * `diff=easy|hard`, `intro=1`). Normal difficulty is the default and is left out; Daily and
 * Endless never carry one.
 */
export function buildRunHref2D(
  levelId: string,
  opts: {
    readonly challenges?: readonly ChallengeId[];
    readonly daily?: boolean;
    /** UTC day shown by the Daily sheet, so crossing midnight preserves its rules. */
    readonly dailyDay?: number;
    readonly endless?: boolean;
    readonly difficulty?: DifficultyId;
    readonly intro?: boolean;
    readonly pathname?: string;
  } = {},
): string {
  const base = opts.pathname ?? (typeof location !== 'undefined' ? location.pathname : '/2d.html');
  const params: string[] = [`level=${encodeURIComponent(levelId)}`];
  if (opts.daily) {
    params.push('daily=1');
    if (Number.isSafeInteger(opts.dailyDay)) params.push(`dailyDay=${opts.dailyDay}`);
  } else if (opts.endless) {
    params.push('endless=1');
  } else {
    const diff = opts.difficulty && DIFFICULTIES[opts.difficulty] ? opts.difficulty : 'normal';
    if (opts.challenges && opts.challenges.length > 0 && DIFFICULTIES[diff].allowsChallenges) {
      for (const id of opts.challenges) params.push(`challenge=${encodeURIComponent(id)}`);
    }
    if (diff !== 'normal') params.push(`diff=${diff}`);
  }
  if (opts.intro) params.push('intro=1');
  return `${base}?${params.join('&')}`;
}

/** URL that launches the Daily shown by a sheet; its UTC day survives the midnight grace period. */
export function dailyHref2D(levelId: string, pathname?: string, day?: number): string {
  return buildRunHref2D(levelId, { daily: true, dailyDay: day, pathname });
}

const DAY_MS = 86_400_000;
/** How long after UTC midnight a Daily link for yesterday's island still opens yesterday's Daily. */
export const DAILY_LINK_GRACE_MS = 30 * 60_000;

/**
 * Resolves URL query params (`?level=`, `?challenge=<id>`, `?daily=1`, `?endless=1`,
 * `?diff=easy|normal|hard`) and the 2D save's Workshop upgrades into the level, `RunConfig`, and
 * `RunModifiers` for `Game2D`. Unknown ids / values are ignored with `warn(...)`. Daily and Endless
 * runs are always Normal; Easy runs carry no challenges.
 */
export function resolveQueryRun2D(
  q: URLSearchParams,
  progress: ProgressData,
  opts: ResolveQueryOptions2D = {},
): ResolvedRun2D {
  const nowMs = typeof opts.nowMs === 'number' && Number.isFinite(opts.nowMs) ? opts.nowMs : Date.now();
  const levels = opts.levels ?? LEVELS_2D;
  const lookup = opts.lookupLevel ?? getLevelById;
  const warn = opts.warn ?? ((msg: string): void => console.warn(msg));
  const applySaveModifiers = opts.applySaveModifiers ?? true;

  let endlessReq = false;
  if (q.has('endless')) {
    const raw = q.get('endless');
    if (raw === '1') endlessReq = true;
    else if (raw !== '0') warn(`[skyhold-2d] Unknown ?endless=${String(raw)}; expected 1.`);
  }

  let dailyReq = false;
  if (q.has('daily')) {
    const raw = q.get('daily');
    if (raw === '1') dailyReq = true;
    else if (raw !== '0') warn(`[skyhold-2d] Unknown ?daily=${String(raw)}; expected 1.`);
  }

  const challengesReq: ChallengeId[] = [];
  if (q.has('challenge')) {
    for (const rawVal of q.getAll('challenge')) {
      for (const part of rawVal.split(',')) {
        const token = part.trim();
        if (!token) {
          warn('[skyhold-2d] Empty ?challenge= parameter ignored.');
          continue;
        }
        if (!isChallengeId(token)) {
          warn(`[skyhold-2d] Unknown challenge id "${token}" ignored.`);
          continue;
        }
        if (!isChallengeEffectiveIn2D(CHALLENGES[token])) {
          warn(`[skyhold-2d] Challenge "${token}" has no effect in 2D; ignored.`);
          continue;
        }
        if (!challengesReq.includes(token)) challengesReq.push(token);
      }
    }
  }

  let diffReq: DifficultyId = 'normal';
  if (q.has('diff')) {
    const raw = q.get('diff');
    const parsed = parseDifficulty(raw);
    if (parsed) diffReq = parsed;
    else warn(`[skyhold-2d] Unknown ?diff=${String(raw)}; expected easy, normal or hard. Playing Normal.`);
  }

  const today = utcDayNumber(nowMs);
  const inDailyGrace = nowMs - today * DAY_MS < DAILY_LINK_GRACE_MS;
  let dailyMs = nowMs;
  if (dailyReq && q.has('dailyDay')) {
    const raw = q.get('dailyDay') ?? '';
    const day = raw.trim() ? Number(raw) : NaN;
    if (Number.isSafeInteger(day) && (day === today || (day === today - 1 && inDailyGrace))) {
      dailyMs = day * DAY_MS;
    } else {
      warn('[skyhold-2d] Expired or invalid Daily date; playing the island without Daily rules.');
      dailyReq = false;
    }
  }
  let dailyToday = dailyReq ? dailyForToday(dailyMs, progress, levels) : null;
  // The Daily sheet picks its island when it opens; a link opened just after UTC midnight would
  // otherwise fall back to a plain run with no Daily rules. Yesterday's Daily still counts
  // (applyDailyWin's one-day grace), so play that one when the link names its island.
  if (dailyToday && !q.has('dailyDay') && q.has('level') && q.get('level') !== dailyToday.levelId && inDailyGrace) {
    const yesterday = dailyForToday(nowMs - DAY_MS, progress, levels);
    if (yesterday && yesterday.levelId === q.get('level')) dailyToday = yesterday;
  }

  let levelId: string;
  let level: LevelDef | null;
  if (q.has('level')) {
    levelId = q.get('level') ?? '';
    const found = lookup(levelId);
    if (!found?.layout2d) {
      warn(`[skyhold-2d] Unknown 2D island "${levelId}".`);
      return {
        levelId,
        level: null,
        runConfig: { endless: false, challenges: [], daily: null },
        modifiers: NEUTRAL_RUN_MODIFIERS,
      };
    }
    level = found;
    levelId = found.id;
  } else if (dailyReq && !endlessReq) {
    if (dailyToday) {
      level = dailyToday.level;
      levelId = dailyToday.levelId;
    } else {
      warn('[skyhold-2d] Daily Squall requires at least one cleared island; falling back to l1c.');
      dailyReq = false;
      level = lookup('l1c');
      levelId = 'l1c';
    }
  } else {
    level = lookup('l1c');
    levelId = 'l1c';
  }

  if (!level?.layout2d) {
    return {
      levelId,
      level: null,
      runConfig: { endless: false, challenges: [], daily: null },
      modifiers: NEUTRAL_RUN_MODIFIERS,
    };
  }

  let runConfig: RunConfig;
  if (endlessReq) {
    if (dailyReq || challengesReq.length > 0) {
      warn('[skyhold-2d] ?endless=1 runs without daily or challenge modifiers; extra params ignored.');
    }
    runConfig = { endless: true, challenges: [], daily: null };
  } else if (dailyReq) {
    if (!dailyToday) {
      warn('[skyhold-2d] Daily Squall requires at least one cleared island; ignoring ?daily=1.');
      runConfig = { endless: false, challenges: [], daily: null };
    } else if (q.has('level') && level.id !== dailyToday.levelId) {
      warn(`[skyhold-2d] Today's Daily Squall is on "${dailyToday.levelId}", not "${level.id}"; ignoring ?daily=1.`);
      runConfig = { endless: false, challenges: [], daily: null };
    } else {
      if (challengesReq.length > 0) {
        warn('[skyhold-2d] ?daily=1 uses today\'s fixed challenge pair; ignoring extra ?challenge= params.');
      }
      runConfig = { endless: false, challenges: [...dailyToday.challenges], daily: dailyToday.day };
    }
  } else {
    runConfig = { endless: false, challenges: challengesReq, daily: null };
  }
  if (diffReq !== 'normal') {
    if (runConfig.endless || runConfig.daily !== null) {
      warn(`[skyhold-2d] ${runConfig.endless ? 'Endless' : 'Daily Squall'} runs are always Normal; ignoring ?diff=${diffReq}.`);
    } else {
      if (!DIFFICULTIES[diffReq].allowsChallenges && runConfig.challenges.length > 0) {
        warn(`[skyhold-2d] Challenges cannot be played on ${diffReq}; ignoring ?challenge= params.`);
        runConfig = { ...runConfig, challenges: [] };
      }
      runConfig = { ...runConfig, difficulty: diffReq };
    }
  }
  const difficulty = runConfig.difficulty ?? 'normal';

  const workshop = applySaveModifiers ? sanitizeRanks(progress.workshop) : {};
  const hasWorkshop = Object.keys(workshop).length > 0;
  const composed =
    !hasWorkshop && runConfig.challenges.length === 0 && difficulty === 'normal'
      ? NEUTRAL_RUN_MODIFIERS
      : composeRunModifiers2D(workshop, runConfig.challenges, difficulty);
  const competitive = runConfig.endless || runConfig.daily !== null || runConfig.challenges.length > 0;
  const modifiers = competitive ? { ...composed, itemsDisabled: true }
    : !applySaveModifiers ? composed : withCampaignTuning(isNeutralRun(composed) ? NEUTRAL_RUN_MODIFIERS : composed, level.id);

  const battle = competitive || !applySaveModifiers ? level : campaignLevel(level, difficulty);
  return { levelId, level: battle, runConfig, modifiers };
}
