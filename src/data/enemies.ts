import type { EnemyType } from '../core/types.ts';
import type { MeleeProfile } from './soldiers.ts';

export const CHAPTER_ENEMY_TYPES = ['bellrunner', 'kilnback', 'reedpiper', 'draftwing'] as const;
export type ChapterEnemyType = typeof CHAPTER_ENEMY_TYPES[number];

type ChapterAbility =
  | { kind: 'momentum'; runUpSec: number; speedBonus: number }
  | { kind: 'ceramic'; chip: number; resetSec: number }
  | { kind: 'refrain'; radius: number; interval: number; channelSec: number }
  | { kind: 'draft'; reach: number; spacing: number; coastSec: number; speedBonus: number }
  /** Rime Beetle: leaves a frost patch on death; towers inside fire at `rateMul` for `patchSec`. */
  | { kind: 'rime'; patchRadius: number; patchSec: number; rateMul: number }
  /** Sledge Warden: own shield pool (fraction of max HP), full refill after `regenSec` unhurt. */
  | { kind: 'guard'; shieldFrac: number; regenSec: number; breakerMul: number }
  /** Glacier Warden: at each HP threshold freezes the nearest tower and summons Rime Beetles. */
  | { kind: 'glacier'; thresholds: readonly [number, number]; freezeSec: number; summonCount: number }
  /**
   * Dusk Hound: when a hound dies (not a leak), every other hound within `radius` world units gets
   * one enrage stack (+`speedBonus` each, at most `maxStacks`) for `enrageSec`, refreshed per death.
   */
  | { kind: 'pack'; radius: number; speedBonus: number; enrageSec: number; maxStacks: number }
  /**
   * Veilcaster: every `interval` s veils the nearest un-veiled firing tower within `reach`: its
   * attack range is cut by `rangeCut` for `veilSec` (never stacks on one tower).
   */
  | { kind: 'veil'; reach: number; interval: number; firstSec: number; veilSec: number; rangeCut: number }
  /**
   * Eclipse Sovereign: at `eclipseAt` the sky darkens and every firing tower loses `eclipseCut` of
   * its attack range for `eclipseSec`; at `splitAt` it splits into two Shadow Halves (`eclipse_shade`)
   * with `splitHpFrac` of its remaining HP each, and summons `summonCount` Dusk Hounds.
   */
  | {
    kind: 'sovereign';
    eclipseAt: number;
    eclipseSec: number;
    eclipseCut: number;
    splitAt: number;
    splitHpFrac: number;
    summonCount: number;
  }
  /**
   * Mirage Dancer: every `interval` s (first after `firstSec`) it casts a Mirage (`mirage_double`)
   * `ahead` world units ahead on its lane: `doubleHpFrac` of its HP, no armor, no reward, no lives.
   * A Mirage fades after `doubleSec`, at the goal, or when its dancer falls; at most `maxDoubles`.
   */
  | { kind: 'mirage'; interval: number; firstSec: number; ahead: number; doubleSec: number; doubleHpFrac: number; maxDoubles: number }
  /** Glasswing: no single hit takes more than `capFrac` of its max HP (after armor). */
  | { kind: 'glass'; capFrac: number }
  /**
   * Dune Wyrm: arrives with `coils` Wyrm Coils (`wyrm_coil`) trailing `coilSpacing` apart; the head
   * takes `coilGuard` less damage per living coil. At `moltAt` HP it molts once: regrows one broken
   * coil and calls `summonCount` Mirage Dancers. When the head is gone its coils crumble.
   */
  | { kind: 'wyrm'; coils: number; coilSpacing: number; coilGuard: number; moltAt: number; summonCount: number };

export interface EnemyDef<T extends EnemyType | ChapterEnemyType = EnemyType> {
  readonly type: T;
  readonly ability?: ChapterAbility;
  readonly name: string;
  readonly description: string;
  readonly maxHp: number;
  readonly speed: number;
  readonly armor: number;
  readonly reward: number;
  readonly livesCost: number;
  readonly flying: boolean;
  readonly radius: number;
  readonly height: number;
  readonly healAmount?: number;
  readonly healRadius?: number;
  readonly healInterval?: number;
  /** Aegis Warden: barrier pulse radius / interval (s) / shield HP per ally at hp scale 1. */
  readonly wardRadius?: number;
  readonly wardInterval?: number;
  readonly wardShield?: number;
  /** Burrower: seconds surfaced, seconds underground, speed multiplier while underground. */
  readonly burrowSurfaceSec?: number;
  readonly burrowDiveSec?: number;
  readonly burrowSpeedMul?: number;
  /** Cloud Hauler: raiders dropped on death and their HP fraction of a scaled grunt. */
  readonly dropCount?: number;
  readonly dropHpFrac?: number;
  /** Rift Blinker: charge time (s) and forward teleport distance (world units). */
  readonly blinkInterval?: number;
  readonly blinkDistance?: number;
  /** Golem: armor while chill-cracked and how long a chill keeps it cracked. */
  readonly brittleArmor?: number;
  readonly brittleDuration?: number;
  /** Gloam Hexer: hex reach (world units), seconds between hexes, telegraph channel, tower stun. */
  readonly hexRadius?: number;
  readonly hexInterval?: number;
  readonly hexChannelSec?: number;
  readonly hexStunSec?: number;
  /** Boss-class: bigger hit numbers, camera shake, boss HP bar. */
  readonly isBoss?: boolean;
  /** Tempest Colossus phase thresholds (fraction of max HP) and phase tuning. */
  readonly phaseThresholds?: readonly [number, number];
  readonly stormwallSelfFrac?: number;
  readonly stormwallAllyFrac?: number;
  readonly stormwallRadius?: number;
  readonly stormwallChannelSec?: number;
  readonly enrageSpeedMul?: number;
  readonly enrageSummonCount?: number;
  readonly jamInterval?: number;
  readonly jamRadius?: number;
  /** Short counterplay hint shown in tooltips / codex. */
  readonly counterHint?: string;
  /**
   * A form of another foe (the Eclipse Sovereign's Shadow Halves): spawned only by that foe, no
   * codex tile or first-sighting card of its own.
   */
  readonly partOf?: EnemyType;
}

// Chapter-two roster (i17–i24). Spread into ENEMY_DEFS / ENEMY_TYPES below and into ENEMY_MELEE.
export const CHAPTER_ENEMY_DEFS = {
  bellrunner: {
    type: 'bellrunner', name: 'Belfry Hare',
    description: 'The bells on its harness ring faster as it gathers speed on the open road.',
    counterHint: 'Block or slow the hare to break its sprint. It needs a clear road to build up speed again.',
    maxHp: 84, speed: 2.35, armor: 0, reward: 5, livesCost: 1,
    flying: false, radius: 0.37, height: 1.08,
    ability: { kind: 'momentum', runUpSec: 2.4, speedBonus: 0.85 },
  },
  kilnback: {
    type: 'kilnback', name: 'Kilnback Tortoise',
    description: 'Each hit that reaches its shell loosens a fired-clay plate. The plates settle back into place during a lull.',
    counterHint: 'Use quick shots to strip its shell, then land a heavy hit before the plates settle.',
    maxHp: 285, speed: 1.48, armor: 11, reward: 9, livesCost: 2,
    flying: false, radius: 0.57, height: 1.16,
    ability: { kind: 'ceramic', chip: 3, resetSec: 1.45 },
  },
  reedpiper: {
    type: 'reedpiper', name: 'Reed Piper',
    description: 'Stops to play a reed flute. The last note lifts frost from nearby ground troops.',
    counterHint: 'Stun the piper during its phrase, or wait for the last note before applying frost.',
    maxHp: 138, speed: 1.95, armor: 1, reward: 7, livesCost: 2,
    flying: false, radius: 0.42, height: 1.18,
    ability: { kind: 'refrain', radius: 3.2, interval: 4.2, channelSec: 0.85 },
  },
  draftwing: {
    type: 'draftwing', name: 'Slipstream Moth',
    description: 'Follows the wingbeats of another moth ahead on the sky lane, closing the gap in its wake.',
    counterHint: 'Use chain lightning on the flock. Once the last moth ahead is out of reach, the follower loses its extra speed over 1.4 seconds.',
    maxHp: 47, speed: 2.5, armor: 0, reward: 3, livesCost: 1,
    flying: true, radius: 0.36, height: 0.84,
    ability: { kind: 'draft', reach: 3, spacing: 0.35, coastSec: 1.4, speedBonus: 0.65 },
  },
} as const satisfies { [T in ChapterEnemyType]: EnemyDef<T> };

export const CHAPTER_ENEMY_MELEE = {
  bellrunner: { block: 'block', holdCost: 1, damage: 5, rate: 1.25 },
  kilnback: { block: 'block', holdCost: 2, damage: 18, rate: 0.75 },
  reedpiper: { block: 'block', holdCost: 1, damage: 4, rate: 0.85 },
  draftwing: { block: 'ignore', holdCost: 1, damage: 0, rate: 0 },
} as const satisfies Record<ChapterEnemyType, MeleeProfile>;

// Chapter-four roster (i28–i36, Frostveil Archipelago; docs/chapter4-plan.md). Spread after the
// chapter-two roster into ENEMY_DEFS / ENEMY_TYPES and into ENEMY_MELEE. Numbers: docs/handoff-ch4-foes.md.
export const CHAPTER4_ENEMY_TYPES = ['rimebeetle', 'sledguard', 'glacier_warden'] as const;
export type Chapter4EnemyType = typeof CHAPTER4_ENEMY_TYPES[number];

export const CHAPTER4_ENEMY_DEFS = {
  rimebeetle: {
    type: 'rimebeetle', name: 'Rime Beetle',
    description: 'A frost-shelled beetle. When it falls, its shell bursts into a patch of rime: towers inside fire 40% slower for a few seconds.',
    counterHint: 'Kill it before it reaches your tower cluster. Long-reach towers such as the ballista and mortar fire from outside the frost.',
    maxHp: 150, speed: 1.9, armor: 3, reward: 7, livesCost: 1,
    flying: false, radius: 0.44, height: 0.92,
    ability: { kind: 'rime', patchRadius: 4, patchSec: 3.75, rateMul: 0.6 },
  },
  sledguard: {
    type: 'sledguard', name: 'Sledge Warden',
    description: 'Hauls an ice-plated sledge shield. The shield takes every hit first and freezes back together after a few quiet seconds.',
    counterHint: 'Keep up steady damage so the shield never refreezes. Tesla chains and mortar blasts crack the shield twice as fast.',
    maxHp: 270, speed: 1.4, armor: 4, reward: 11, livesCost: 2,
    flying: false, radius: 0.55, height: 1.3,
    ability: { kind: 'guard', shieldFrac: 0.4, regenSec: 4, breakerMul: 2 },
  },
  glacier_warden: {
    type: 'glacier_warden', name: 'Glacier Warden',
    description:
      'Keeper of the Frostveil citadel. At two-thirds and one-third health it freezes the nearest tower solid and wakes three Rime Beetles from the ice.',
    counterHint: 'Spread towers along both sides of the road and save the hero and abilities for each phase. Overcharge thaws a frozen tower.',
    maxHp: 1800, speed: 0.95, armor: 8, reward: 60, livesCost: 6,
    flying: false, radius: 0.9, height: 2.15,
    isBoss: true,
    phaseThresholds: [0.66, 0.33],
    ability: { kind: 'glacier', thresholds: [0.66, 0.33], freezeSec: 4, summonCount: 3 },
  },
} as const satisfies { [T in Chapter4EnemyType]: EnemyDef<T> };

export const CHAPTER4_ENEMY_MELEE = {
  rimebeetle: { block: 'block', holdCost: 1, damage: 9, rate: 1.0 },
  sledguard: { block: 'block', holdCost: 2, damage: 20, rate: 0.75 },
  glacier_warden: { block: 'block', holdCost: 3, damage: 42, rate: 0.75, sweep: true },
} as const satisfies Record<Chapter4EnemyType, MeleeProfile>;

// Chapter-five roster (i37–i45, Eclipse Skies; docs/chapter5-plan.md). Spread after the chapter-four
// roster into ENEMY_DEFS / ENEMY_TYPES and into ENEMY_MELEE. Numbers: docs/handoff-ch5-foes.md.
// `eclipse_shade` (Shadow Half) is part of the Sovereign: only its split spawns it, it has no codex
// tile of its own (`partOf`) and story waves never list it.
export const CHAPTER5_ENEMY_TYPES = ['duskhound', 'veilcaster', 'eclipse_sovereign', 'eclipse_shade'] as const;
export type Chapter5EnemyType = typeof CHAPTER5_ENEMY_TYPES[number];

export const CHAPTER5_ENEMY_DEFS = {
  duskhound: {
    type: 'duskhound', name: 'Dusk Hound',
    description: 'Hunts in packs of four to six. When one hound falls, the rest of the pack nearby howls and runs faster for a few seconds.',
    counterHint: 'Hit the whole pack at once with mortar splash or tesla chains, or slow it. Picking hounds off one by one makes the rest faster.',
    maxHp: 95, speed: 2.6, armor: 1, reward: 4, livesCost: 1,
    flying: false, radius: 0.42, height: 0.95,
    // 5 tiles = 10 world units (one tile is 2 units).
    ability: { kind: 'pack', radius: 10, speedBonus: 0.3, enrageSec: 4, maxStacks: 2 },
  },
  veilcaster: {
    type: 'veilcaster', name: 'Veilcaster',
    description: 'Every few seconds it throws a dark veil over the nearest tower in reach. A veiled tower sees 30% less far for a moment.',
    counterHint: 'Make it your first target. Long-reach towers such as the ballista and mortar, or the hero, hit it from outside its reach.',
    maxHp: 165, speed: 1.75, armor: 2, reward: 9, livesCost: 2,
    flying: false, radius: 0.45, height: 1.4,
    ability: { kind: 'veil', reach: 4.4, interval: 6, firstSec: 2, veilSec: 4, rangeCut: 0.3 },
  },
  eclipse_sovereign: {
    type: 'eclipse_sovereign', name: 'Eclipse Sovereign',
    description:
      'The last lord of the darkened sky. At two-thirds health it eclipses the sun and every tower sees less far; at two-fifths it splits into two Shadow Halves and calls a pack of Dusk Hounds.',
    counterHint: 'Save burst damage for the split, spread towers along the road and keep Overcharge for the eclipse. Both halves must fall.',
    // `reward` is paid by the two halves (half each); the Sovereign itself always splits.
    maxHp: 2400, speed: 0.9, armor: 9, reward: 80, livesCost: 8,
    flying: false, radius: 0.95, height: 2.3,
    isBoss: true,
    phaseThresholds: [0.66, 0.4],
    ability: {
      kind: 'sovereign',
      eclipseAt: 0.66,
      eclipseSec: 8,
      eclipseCut: 0.2,
      splitAt: 0.4,
      splitHpFrac: 0.55,
      summonCount: 4,
    },
  },
  eclipse_shade: {
    type: 'eclipse_shade', name: 'Shadow Half',
    description: 'One half of the split Eclipse Sovereign. The fight is not over until both halves fall.',
    counterHint: 'Focus one half at a time; both cost lives like a boss if they reach the sanctuary.',
    // Nominal HP = 55% of the Sovereign's 40% (a split spawns each half with 55% of what was left).
    maxHp: 528, speed: 1.05, armor: 7, reward: 40, livesCost: 4,
    flying: false, radius: 0.75, height: 1.85,
    isBoss: true,
    partOf: 'eclipse_sovereign',
  },
} as const satisfies { [T in Chapter5EnemyType]: EnemyDef<T> };

export const CHAPTER5_ENEMY_MELEE = {
  duskhound: { block: 'block', holdCost: 1, damage: 7, rate: 1.15 },
  veilcaster: { block: 'block', holdCost: 1, damage: 6, rate: 0.8 },
  eclipse_sovereign: { block: 'block', holdCost: 3, damage: 46, rate: 0.75, sweep: true },
  eclipse_shade: { block: 'block', holdCost: 3, damage: 30, rate: 0.8, sweep: true },
} as const satisfies Record<Chapter5EnemyType, MeleeProfile>;

// Chapter-six roster (i46–i54, Sunspire Dunes; docs/sky6/sky6-foes.md). Spread after the chapter-five
// roster into ENEMY_DEFS / ENEMY_TYPES and into ENEMY_MELEE. `mirage_double` (Mirage) and `wyrm_coil`
// (Wyrm Coil) are parts of the Mirage Dancer / Dune Wyrm: only those spawn them, they have no codex
// tile of their own (`partOf`) and story waves never list them.
export const CHAPTER6_ENEMY_TYPES = ['mirage', 'glasswing', 'dune_wyrm', 'mirage_double', 'wyrm_coil'] as const;
export type Chapter6EnemyType = typeof CHAPTER6_ENEMY_TYPES[number];

export const CHAPTER6_ENEMY_DEFS = {
  mirage: {
    type: 'mirage', name: 'Mirage Dancer',
    description: 'Dances a shimmering double onto the road ahead of itself every few seconds. Towers waste their shots on the mirage until it fades.',
    counterHint: 'Splash and chains hit the dancer and its mirage together. When the dancer falls, its mirages fade with it.',
    maxHp: 150, speed: 2.0, armor: 1, reward: 8, livesCost: 2,
    flying: false, radius: 0.44, height: 1.3,
    ability: { kind: 'mirage', interval: 6, firstSec: 2.5, ahead: 1.8, doubleSec: 4, doubleHpFrac: 0.35, maxDoubles: 2 },
  },
  glasswing: {
    type: 'glasswing', name: 'Glasswing',
    description: 'A sky kite with wings of desert glass. Heavy shots glance off: no single hit takes more than a tenth of its health.',
    counterHint: 'Use quick, steady shots and beams. Ballista bolts and other big single hits are mostly wasted on it.',
    maxHp: 130, speed: 2.2, armor: 0, reward: 7, livesCost: 1,
    flying: true, radius: 0.5, height: 0.95,
    ability: { kind: 'glass', capFrac: 0.1 },
  },
  dune_wyrm: {
    type: 'dune_wyrm', name: 'Dune Wyrm',
    description:
      'A sand wyrm armoured by three trailing coils: each living coil turns aside a quarter of every hit on the head. At half health it molts, grows a coil back and calls Mirage Dancers.',
    counterHint: 'Break the coils first, then burst the head. Keep some damage for the molt, when a coil grows back.',
    maxHp: 2800, speed: 0.8, armor: 8, reward: 90, livesCost: 8,
    flying: false, radius: 1.0, height: 1.7,
    isBoss: true,
    ability: { kind: 'wyrm', coils: 3, coilSpacing: 1.3, coilGuard: 0.25, moltAt: 0.5, summonCount: 2 },
  },
  mirage_double: {
    type: 'mirage_double', name: 'Mirage',
    description: 'A shimmering double of a Mirage Dancer. It is not really there: it fades in a few seconds, pays nothing and costs no lives.',
    counterHint: 'Ignore it if you can. Strike the dancer and its mirages fade.',
    // Nominal HP = 35 % of the dancer's (a cast copies 35 % of the dancer's scaled max HP).
    maxHp: 52, speed: 2.0, armor: 0, reward: 0, livesCost: 0,
    flying: false, radius: 0.44, height: 1.3,
    partOf: 'mirage',
  },
  wyrm_coil: {
    type: 'wyrm_coil', name: 'Wyrm Coil',
    description: 'One armoured coil of the Dune Wyrm. While it lives, the head shrugs off a quarter of every hit.',
    counterHint: 'Break the coils to expose the head.',
    maxHp: 420, speed: 0.92, armor: 6, reward: 12, livesCost: 1,
    flying: false, radius: 0.78, height: 1.15,
    partOf: 'dune_wyrm',
  },
} as const satisfies { [T in Chapter6EnemyType]: EnemyDef<T> };

export const CHAPTER6_ENEMY_MELEE = {
  mirage: { block: 'block', holdCost: 1, damage: 7, rate: 1.0 },
  glasswing: { block: 'ignore', holdCost: 1, damage: 0, rate: 0 },
  dune_wyrm: { block: 'block', holdCost: 3, damage: 48, rate: 0.7, sweep: true },
  // A mirage can be held (soldiers fall for it too) but its blows are only shimmer.
  mirage_double: { block: 'block', holdCost: 1, damage: 0, rate: 1.0 },
  wyrm_coil: { block: 'block', holdCost: 2, damage: 14, rate: 0.8 },
} as const satisfies Record<Chapter6EnemyType, MeleeProfile>;

/** Empowered elite variant multipliers (wave groups with `elite: true`). */
export const ELITE_MODIFIERS = {
  hpMul: 1.75,
  armorBonus: 1,
  rewardMul: 1.6,
  scaleMul: 1.14,
} as const;

export const ENEMY_DEFS: Record<EnemyType, EnemyDef> = {
  grunt: {
    type: 'grunt',
    name: 'Raider Grunt',
    description: 'Balanced foot soldier marching steadily along the road.',
    maxHp: 75,
    speed: 2.3,
    armor: 0,
    reward: 4,
    livesCost: 1,
    flying: false,
    radius: 0.42,
    height: 1.05,
  },
  runner: {
    type: 'runner',
    name: 'Zephyr Runner',
    description: 'Swift scout with light health that sprints past slow turrets.',
    maxHp: 46,
    speed: 4.0,
    armor: 0,
    reward: 3,
    livesCost: 1,
    flying: false,
    radius: 0.36,
    height: 0.95,
  },
  brute: {
    type: 'brute',
    name: 'Iron Brute',
    description: 'Heavily armored juggernaut. Reduces flat damage from every hit.',
    maxHp: 260,
    speed: 1.45,
    armor: 6,
    reward: 7,
    livesCost: 2,
    flying: false,
    radius: 0.56,
    height: 1.35,
  },
  flyer: {
    type: 'flyer',
    name: 'Sky Skimmer',
    description: 'Soars over terrain along aerial lanes. Only anti-air towers can hit it.',
    maxHp: 54,
    speed: 2.3,
    armor: 0,
    reward: 4,
    livesCost: 1,
    flying: true,
    radius: 0.44,
    height: 0.9,
  },
  healer: {
    type: 'healer',
    name: 'Grove Mender',
    description: 'Periodically emits a restorative aura that heals nearby allies.',
    maxHp: 120,
    speed: 1.95,
    armor: 1,
    reward: 6,
    livesCost: 2,
    flying: false,
    radius: 0.45,
    height: 1.2,
    healAmount: 22,
    healRadius: 3.8,
    healInterval: 2.6,
  },
  splitter: {
    type: 'splitter',
    name: 'Cinder Splitling',
    description: 'Volatile ember construct that fractures into two swift hatchlings on death.',
    maxHp: 118,
    speed: 2.0,
    armor: 1,
    reward: 5,
    livesCost: 1,
    flying: false,
    radius: 0.46,
    height: 1.08,
  },
  warden: {
    type: 'warden',
    name: 'Aegis Warden',
    description: 'Raises a shimmering barrier on nearby allies every few seconds. Shields soak damage before health.',
    counterHint: 'Focus it first; splash and chains pop many shields at once.',
    maxHp: 150,
    speed: 1.8,
    armor: 2,
    reward: 8,
    livesCost: 2,
    flying: false,
    radius: 0.5,
    height: 1.35,
    wardRadius: 3.4,
    wardInterval: 4.0,
    wardShield: 26,
  },
  burrower: {
    type: 'burrower',
    name: 'Loam Burrower',
    description: 'Tunnels beneath the road in bursts — untargetable and faster while underground.',
    counterHint: 'Cover the whole road; splash where it resurfaces.',
    maxHp: 140,
    speed: 1.9,
    armor: 2,
    reward: 6,
    livesCost: 1,
    flying: false,
    radius: 0.48,
    height: 0.95,
    burrowSurfaceSec: 2.8,
    burrowDiveSec: 1.6,
    burrowSpeedMul: 1.6,
  },
  carrier: {
    type: 'carrier',
    name: 'Cloud Hauler',
    description: 'Lumbering sky barge on the aerial lane. Drops two raiders onto the road when shot down.',
    counterHint: 'Down it early — late kills drop raiders near the sanctuary.',
    maxHp: 150,
    speed: 1.55,
    armor: 1,
    reward: 8,
    livesCost: 2,
    flying: true,
    radius: 0.6,
    height: 1.1,
    dropCount: 2,
    dropHpFrac: 0.6,
  },
  blinker: {
    type: 'blinker',
    name: 'Rift Blinker',
    description: 'Charges a rift and blinks forward along the road. Chill slows its charge.',
    counterHint: 'Frost delays every blink; burst it before the jump.',
    maxHp: 95,
    speed: 2.1,
    armor: 0,
    reward: 6,
    livesCost: 1,
    flying: false,
    radius: 0.4,
    height: 1.05,
    blinkInterval: 3.4,
    blinkDistance: 4.5,
  },
  golem: {
    type: 'golem',
    name: 'Basalt Golem',
    description: 'A walking mass of basalt. Slowing hits crack its armored shell.',
    counterHint: 'Slow the golem to drop its armor to 3. Fast attacks can then cut through the cracked shell.',
    maxHp: 340,
    speed: 1.25,
    armor: 12,
    reward: 10,
    livesCost: 3,
    flying: false,
    radius: 0.62,
    height: 1.45,
    brittleArmor: 3,
    brittleDuration: 2.6,
  },
  mite: {
    type: 'mite',
    name: 'Scuttle Mite',
    description: 'Tiny skittering pest that arrives in dense swarms.',
    counterHint: 'Splash and chain lightning shred swarms.',
    maxHp: 22,
    speed: 3.5,
    armor: 0,
    reward: 1,
    livesCost: 1,
    flying: false,
    radius: 0.26,
    height: 0.5,
  },
  hexer: {
    type: 'hexer',
    name: 'Gloam Hexer',
    description:
      'Lantern-bearing hexcaster. When a tower stands close to the road it stops, raises its lantern and hexes that tower silent for a moment.',
    counterHint: 'Kill it before it reaches your towers — towers 2 tiles off the road are out of its reach; Overcharge lifts hexes.',
    maxHp: 120,
    speed: 1.9,
    armor: 1,
    reward: 7,
    livesCost: 2,
    flying: false,
    radius: 0.42,
    height: 1.3,
    hexRadius: 3.6,
    hexInterval: 5.5,
    hexChannelSec: 0.7,
    hexStunSec: 2.4,
  },
  tempest: {
    type: 'tempest',
    name: 'Tempest Colossus',
    description:
      'Storm-forged titan. At two-thirds health it raises a Stormwall over itself and nearby allies; at one-third it enrages, striding faster and jamming towers with thunderclaps.',
    counterHint: 'Save burst for each phase; Overcharge clears the jams.',
    maxHp: 1500,
    speed: 1.0,
    armor: 8,
    reward: 50,
    livesCost: 6,
    flying: false,
    radius: 0.86,
    height: 2.05,
    isBoss: true,
    phaseThresholds: [0.66, 0.33],
    stormwallSelfFrac: 0.2,
    stormwallAllyFrac: 0.6,
    stormwallRadius: 5.0,
    stormwallChannelSec: 1.3,
    enrageSpeedMul: 1.35,
    enrageSummonCount: 6,
    jamInterval: 6.0,
    jamRadius: 7.6,
  },
  boss: {
    type: 'boss',
    name: 'Skyhold Dreadnought',
    description: 'Colossal armored warlord. Calls escorts at half health and pulses to jam nearby towers. Costs 5 lives if it reaches the sanctuary.',
    maxHp: 1150,
    speed: 1.15,
    armor: 8,
    reward: 35,
    livesCost: 5,
    flying: false,
    radius: 0.78,
    height: 1.85,
    isBoss: true,
  },
  // Chapter two. Kept last so key order matches the pre-integration roster + appended chapter.
  ...CHAPTER_ENEMY_DEFS,
  // Chapter four, appended after chapter two for the same reason.
  ...CHAPTER4_ENEMY_DEFS,
  // Chapter five, appended after chapter four for the same reason.
  ...CHAPTER5_ENEMY_DEFS,
  // Chapter six, appended last for the same reason.
  ...CHAPTER6_ENEMY_DEFS,
};

export const ENEMY_TYPES: readonly EnemyType[] = [
  'grunt',
  'runner',
  'brute',
  'flyer',
  'healer',
  'splitter',
  'warden',
  'burrower',
  'carrier',
  'blinker',
  'golem',
  'mite',
  'hexer',
  ...CHAPTER_ENEMY_TYPES,
  'rimebeetle',
  'sledguard',
  'duskhound',
  'veilcaster',
  'mirage',
  'mirage_double',
  'glasswing',
  'tempest',
  'glacier_warden',
  'eclipse_sovereign',
  'eclipse_shade',
  'dune_wyrm',
  'wyrm_coil',
  'boss',
];
