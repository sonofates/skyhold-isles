import type { MarketSave } from '../game/market.ts';
export type TileType = 'empty' | 'grass' | 'decor' | 'path' | 'spawn' | 'goal';

export interface GridCoord {
  readonly col: number;
  readonly row: number;
}

export type TowerType =
  | 'archer'
  | 'cannon'
  | 'frost'
  | 'tesla'
  | 'mortar'
  | 'ballista'
  | 'beacon'
  /** Soldier tower (2D plot maps only; hidden from the 3D build bar via TowerDef.only2d). */
  | 'barracks'
  /** Sun Lens beam tower (chapter six on, 2D only; see towerUnlock.ts). */
  | 'sunlens';

export type EnemyType =
  | 'grunt'
  | 'runner'
  | 'brute'
  | 'flyer'
  | 'healer'
  | 'splitter'
  | 'warden'
  | 'burrower'
  | 'carrier'
  | 'blinker'
  | 'golem'
  | 'mite'
  | 'hexer'
  /** Chapter two (i17–i24): see CHAPTER_ENEMY_DEFS in src/data/enemies.ts. */
  | 'bellrunner'
  | 'kilnback'
  | 'reedpiper'
  | 'draftwing'
  /** Chapter four (i28–i36): see CHAPTER4_ENEMY_DEFS in src/data/enemies.ts. */
  | 'rimebeetle'
  | 'sledguard'
  | 'glacier_warden'
  /**
   * Chapter five (i37–i45): see CHAPTER5_ENEMY_DEFS in src/data/enemies.ts. `eclipse_shade` is a
   * Shadow Half — only ever spawned by the Eclipse Sovereign's split, no codex entry of its own.
   */
  | 'duskhound'
  | 'veilcaster'
  | 'eclipse_sovereign'
  | 'eclipse_shade'
  /**
   * Chapter six (i46–i54): see CHAPTER6_ENEMY_DEFS in src/data/enemies.ts. `mirage_double` (cast by
   * the Mirage Dancer) and `wyrm_coil` (the Dune Wyrm's coils) are parts, no codex entries of their own.
   */
  | 'mirage'
  | 'glasswing'
  | 'dune_wyrm'
  | 'mirage_double'
  | 'wyrm_coil'
  | 'tempest'
  | 'boss';

export type AbilityId = 'meteor' | 'overcharge';

export type HeroId = 'bran' | 'wren' | 'mira' | 'tobb' | 'sela';

/** Active hero skill slot: 0 = Active 1, 1 = Active 2. */
export type HeroSkillSlot = 0 | 1;

export interface HeroProgressEntry {
  xp: number;
  skills: string[];
}

export interface HeroSaveData {
  selectedHero: HeroId;
  roster: Partial<Record<HeroId, HeroProgressEntry>>;
}

export type TargetingMode = 'first' | 'last' | 'strongest' | 'closest';

export type GameScreen = 'menu' | 'levelSelect' | 'playing' | 'won' | 'lost';

export type SpeedMultiplier = 1 | 2 | 3;

/** Quality setting chosen by the player; 'auto' lets the frame-time governor pick a tier. */
export type QualityLevel = 'auto' | 'high' | 'medium' | 'low';
/** Concrete rendering tier applied to the renderer. */
export type QualityTier = Exclude<QualityLevel, 'auto'>;

export interface TowerMvpSummary {
  readonly name: string;
  readonly type: TowerType;
  readonly tier: 1 | 2 | 3;
  readonly damageDealt: number;
  readonly kills: number;
}

export interface GameSettings {
  masterVolume: number;
  muted: boolean;
  cameraShake: boolean;
  damageNumbers: boolean;
  quality: QualityLevel;
  /** Vibrate on touch devices for taps, placement and hits (navigator.vibrate). */
  haptics: boolean;
}

/**
 * Campaign save (localStorage `skyhold_isles_progress_v1` key; the format version lives in
 * `version`). v1 saves had only the first three fields; `loadProgress` migrates them in place.
 * Arrays are indexed by island index (islands are only ever appended).
 */
export interface ProgressData {
  market?: MarketSave;
  /** Save format version (see PROGRESS_SAVE_VERSION in platform/storage.ts). */
  version: number;
  unlockedLevelIndex: number;
  bestStars: number[];
  bestEndlessWaves: number[];
  /** Most lives left on a win per island (0 = no recorded win). */
  bestLives: number[];
  /** Number of wins per island. */
  clears: number[];
  /** Workshop upgrade ranks bought with stars (upgrade id -> rank). */
  workshop: Record<string, number>;
  /** Challenge ids completed per island (each one is worth a bonus star). */
  challengeClears: string[][];
  /** Daily Squall record (see src/data/daily.ts). */
  daily: { lastDay: number; streak: number; bestStreak: number; total: number };
  /** Persistent 2D hero roster XP, unlocked skill-tree nodes, and last-selected hero. */
  heroes?: HeroSaveData;
  /**
   * 2D: best stars awarded per island on each difficulty (src/data/difficulty.ts). Absent on saves
   * from before difficulty existed: read it through `difficultyWinsOf` (their wins count as Normal).
   */
  difficultyWins?: { easy: number[]; normal: number[]; hard: number[] };
  /**
   * Distinct challenge ids won outside an island's two offered badges (e.g. Daily Squall pairs or
   * challenges like `staticFree` not offered on default 2D islands). Never grants Workshop stars;
   * unlocks `CHALLENGE_*` Steam achievements.
   */
  wonChallenges?: string[];
  /**
   * 2D: the last chapter's finale was won (the campaign is complete, docs/handoff-ending.md). Only
   * ever `true` or absent; a save written before the flag reads it from the finale's win.
   */
  campaignComplete?: true;
  expedition?: import('../data/expedition.ts').Expedition;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}
