import type { EnemyType, TargetingMode, TowerType } from '../core/types.ts';
import type { PurchasedSpecialization } from '../data/towers.ts';

export interface EnemyEntity {
  readonly poolIndex: number;
  active: boolean;
  uid: number;
  type: EnemyType;
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  reward: number;
  livesCost: number;
  flying: boolean;
  radius: number;
  height: number;

  dist: number;
  totalDist: number;
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  yaw: number;
  prevYaw: number;

  frozenTimer: number;
  slowTimer: number;
  slowRatio: number;
  hitFlashTimer: number;
  healTimer: number;
  walkPhase: number;
  bossPulseTimer: number;
  bossSummonedEscorts: boolean;
  scaleOverride: number;
  isSplitChild: boolean;

  /** Damage-absorbing barrier (Aegis Warden ward). Absorbs post-armor damage before HP. */
  shield: number;
  shieldMax: number;
  /** Burrower: underground (left out of the spatial hash → untargetable & immune). */
  burrowed: boolean;
  /** Generic per-archetype timer: burrow phase, blink charge, ward pulse, Sledge Warden calm time. */
  abilityTimer: number;
  /** Golem: seconds left of chill-cracked (brittle) armor. */
  armorBreakTimer: number;
  /** Armor to restore when brittleness wears off (includes elite bonus). */
  baseArmor: number;
  /** Empowered elite variant (more HP/armor/reward, gold aura). */
  elite: boolean;
  /** Wave and elite scaling inherited by raiders dropped by a Cloud Hauler. */
  cargoHpScale: number;
  /** Raider dropped by a Cloud Hauler. */
  isDropped: boolean;
  /** Ground lane index (0 = main path, 1.. = level.extraGroundPaths). Flyers are always 0. */
  lane: number;
  /**
   * Added to `dist` and `totalDist` when ranking path progress, so enemies on lanes of different
   * lengths compare by distance left to the shared goal (0 on the main road and for flyers).
   */
  laneProgressOffset: number;
  /** Phase-boss progress (Tempest Colossus: 0 → 1 Stormwall → 2 enraged). */
  bossPhase: number;
  /** Seconds the enemy stands still channelling (e.g. Stormwall). */
  channelTimer: number;
  /** Gloam Hexer: tower id being hexed while channelling (-1 = none). */
  hexTargetId: number;
  /**
   * Barracks soldiers in melee contact (written by SoldierSystem every tick it runs; read by the
   * enemy movement as a hold: speed x max(0, 1 - blockers / holdCost)). 0 = free.
   */
  blockers: number;
  /** Seconds until this enemy's next strike at a soldier holding it. */
  meleeTimer: number;
  /** Seconds the enemy is stunned (hero Shield Bash / Thunder Call). */
  stunTimer: number;
  /** Seconds left of Wren's Hunter's Mark vulnerability. */
  markTimer: number;
  /** Extra damage multiplier taken while `markTimer > 0` (0.35 = +35%). */
  markVuln: number;
  /** Hold units applied by a melee hero this tick (`HeroSystem`, combined with `blockers`). */
  heroBlockers: number;
  /** Melee damage reduction applied by Bran's Bulwark while blocked (`0..0.65`). */
  heroDamageReduction: number;
  /** Seconds until this enemy's next melee strike against a hero in contact. */
  heroMeleeTimer: number;
  /** Dusk Hound pack enrage: stacks (0..maxStacks, +30 % speed each) and seconds left of them. */
  enrageStacks: number;
  enrageTimer: number;
  /**
   * Chapter six links (0 = none): the uid of the foe this one belongs to — a Mirage's Mirage Dancer,
   * a Wyrm Coil's Dune Wyrm. `linkIndex` = a coil's place in the wyrm (1 = next to the head); on a Dune
   * Wyrm, the last coil index it has grown.
   */
  linkUid: number;
  linkIndex: number;
  /** On a Mirage Dancer / Dune Wyrm: its living Mirages / Wyrm Coils (refreshed every tick). */
  linkedAlive: number;
  /**
   * Scratch (not state, not hashed): the furthest a Wyrm Coil may walk this tick (its leader's
   * distance minus the spacing); -Infinity = its owner is gone (the coil crumbles / the mirage fades).
   */
  linkLimit: number;
  /** Internal monotonic segment hint for O(1) CompiledPath sampling (not part of gameplay state). */
  pathSeg: number;
  /** Internal integer dispatch tags set at spawn to avoid per-tick ENEMY_DEFS lookups. */
  pass1Kind: number;
  pass2Kind: number;
  holdCost: number;
}

export function createEnemyEntity(poolIndex: number): EnemyEntity {
  return {
    poolIndex,
    active: false,
    uid: 0,
    type: 'grunt',
    hp: 0,
    maxHp: 1,
    speed: 1,
    armor: 0,
    reward: 0,
    livesCost: 1,
    flying: false,
    radius: 0.4,
    height: 1,
    dist: 0,
    totalDist: 1,
    x: 0,
    y: 0,
    z: 0,
    prevX: 0,
    prevY: 0,
    prevZ: 0,
    yaw: 0,
    prevYaw: 0,
    frozenTimer: 0,
    slowTimer: 0,
    slowRatio: 0,
    hitFlashTimer: 0,
    healTimer: 0,
    walkPhase: 0,
    bossPulseTimer: 0,
    bossSummonedEscorts: false,
    scaleOverride: 1,
    isSplitChild: false,
    shield: 0,
    shieldMax: 0,
    burrowed: false,
    abilityTimer: 0,
    armorBreakTimer: 0,
    baseArmor: 0,
    elite: false,
    cargoHpScale: 1,
    isDropped: false,
    lane: 0,
    laneProgressOffset: 0,
    bossPhase: 0,
    channelTimer: 0,
    hexTargetId: -1,
    blockers: 0,
    meleeTimer: 0,
    stunTimer: 0,
    markTimer: 0,
    markVuln: 0,
    heroBlockers: 0,
    heroDamageReduction: 0,
    heroMeleeTimer: 0,
    enrageStacks: 0,
    enrageTimer: 0,
    linkUid: 0,
    linkIndex: 0,
    linkedAlive: 0,
    linkLimit: Infinity,
    pathSeg: 0,
    pass1Kind: 0,
    pass2Kind: 0,
    holdCost: 1,
  };
}

export interface TowerEntity {
  readonly id: number;
  readonly col: number;
  readonly row: number;
  readonly x: number;
  readonly z: number;
  readonly type: TowerType;
  /** Last linear tier. A chosen branch supplies the fourth tier through towerStats(). */
  tier: 1 | 2 | 3;
  specialization?: PurchasedSpecialization;
  totalInvested: number;
  targetingMode: TargetingMode;
  cooldownTimer: number;
  stunTimer: number;
  yaw: number;
  prevYaw: number;
  targetYaw: number;
  recoil: number;
  popAnimTimer: number;
  totalDamageDealt: number;
  kills: number;
  /** Fire-rate bonus received from nearby Beacons this tick (0 = none). */
  auraRate: number;
  /** Range bonus received from nearby Beacons this tick (0 = none). */
  auraRange: number;
  /** Shots fired so far; drives every-Nth-shot tier signatures (volley, overload). */
  shotCount: number;
  /** Fire-rate bonus received from Tobb's Tinker passive this tick (0 = none). */
  heroRateBonus?: number;
  /** Range bonus received from Tobb's upgraded Tinker passive this tick (0 = none). */
  heroRangeBonus?: number;
  /** Seconds remaining of Tobb's Overhaul active boost on this tower. */
  overhaulTimer?: number;
  /** Fire-rate bonus granted while `overhaulTimer > 0`. */
  overhaulRateBonus?: number;
  /**
   * Fire-rate penalty from a Rime Beetle frost patch covering this tower this tick (0 = none,
   * 0.3 = fires 30 % slower). Recomputed every tick by CombatSystem; patches never stack.
   */
  frostSlow?: number;
  /**
   * Seconds left of a Glacier Warden freeze (render: ice block). The freeze itself is `stunTimer`;
   * this never outlasts it, so Overcharge / Overhaul cleanses thaw it too.
   */
  frostLockTimer?: number;
  /**
   * Seconds left of a Veilcaster veil on this tower (its attack range is cut while > 0). Veils
   * never stack: a caster only picks a tower that is not veiled.
   */
  veilTimer?: number;
  /**
   * Share of attack range lost this tick (0 = none): veil and Eclipse Sovereign eclipse combined,
   * `1 - (1 - veil) * (1 - eclipse)`. Recomputed every tick by CombatSystem, firing towers only
   * (the barracks rally range and the Beacon aura are untouched).
   */
  rangeCut?: number;
  /** Sun Lens beam state; only Sun Lens towers ever get one (CombatSystem creates it on first use). */
  beam?: SunBeamState;
}

/**
 * The beams a Sun Lens holds. Slot 0 follows the tower's targeting mode; Prism Split's extra slots
 * take the foes nearest slot 0. A slot is empty when `uids[i] === 0`. `times[i]` is how many seconds
 * the beam has stayed on that foe (the ramp clock; 0 when it just locked on).
 */
export interface SunBeamState {
  readonly uids: number[];
  readonly poolIdx: number[];
  readonly times: number[];
  /** Seconds until Solar Flare may burst again. */
  flareTimer: number;
}

export function createSunBeamState(): SunBeamState {
  return { uids: [], poolIdx: [], times: [], flareTimer: 0 };
}

/** Drops every beam (stun, new targeting order): the next lock starts the ramp from zero. */
export function releaseSunBeams(beam: SunBeamState): void {
  for (let i = 0; i < beam.uids.length; i++) {
    beam.uids[i] = 0;
    beam.poolIdx[i] = -1;
    beam.times[i] = 0;
  }
}

export interface ProjectileEntity {
  readonly poolIndex: number;
  active: boolean;
  towerType: TowerType;
  towerId: number;
  targetUid: number;
  targetPoolIndex: number;
  damage: number;
  splashRadius: number;
  splashFalloffMin: number;
  slowRatio: number;
  slowDuration: number;
  parabolic: boolean;
  arcHeight: number;
  speed: number;
  armorPierce: number;
  pierceCount: number;
  pierceLength: number;
  pierceFalloff: number;
  brittle: number;
  clusterCount: number;
  clusterDamage: number;
  clusterRadius: number;
  clusterOffset: number;
  clusterSeed: number;
  burnDamage: number;
  burnRadius: number;
  burnDuration: number;
  /** True when fired by a ranged hero or hero gizmo turret rather than a tower. */
  fromHero: boolean;
  /** Overrides `TOWER_DEFS[towerType].hitsFlyers` when `fromHero` is true. */
  hitsFlyersOverride: boolean;

  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  progress: number;
  duration: number;

  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  yaw: number;
  prevYaw: number;
}

export function createProjectileEntity(poolIndex: number): ProjectileEntity {
  return {
    poolIndex,
    active: false,
    towerType: 'archer',
    towerId: 0,
    targetUid: 0,
    targetPoolIndex: -1,
    damage: 0,
    splashRadius: 0,
    splashFalloffMin: 1,
    slowRatio: 0,
    slowDuration: 0,
    parabolic: false,
    arcHeight: 0,
    speed: 10,
    armorPierce: 0,
    pierceCount: 0,
    pierceLength: 0,
    pierceFalloff: 1,
    brittle: 0,
    clusterCount: 0,
    clusterDamage: 0,
    clusterRadius: 0,
    clusterOffset: 0,
    clusterSeed: 0,
    burnDamage: 0,
    burnRadius: 0,
    burnDuration: 0,
    fromHero: false,
    hitsFlyersOverride: false,
    startX: 0,
    startY: 0,
    startZ: 0,
    endX: 0,
    endY: 0,
    endZ: 0,
    progress: 0,
    duration: 1,
    x: 0,
    y: 0,
    z: 0,
    prevX: 0,
    prevY: 0,
    prevZ: 0,
    yaw: 0,
    prevYaw: 0,
  };
}

// Pre-generalize V8 hidden classes (Smi -> Double) once at module load so pooled entities never
// trigger mid-run `wrong map` deoptimizations across EnemySystem / CombatSystem / SoldierSystem.
{
  const e = createEnemyEntity(0);
  e.active = true;
  e.type = 'boss';
  e.hp = 0.5;
  e.maxHp = 0.5;
  e.speed = 0.5;
  e.armor = 0.5;
  e.radius = 0.5;
  e.height = 0.5;
  e.dist = 0.5;
  e.totalDist = 0.5;
  e.x = 0.5;
  e.y = 0.5;
  e.z = 0.5;
  e.prevX = 0.5;
  e.prevY = 0.5;
  e.prevZ = 0.5;
  e.yaw = 0.5;
  e.prevYaw = 0.5;
  e.frozenTimer = 0.5;
  e.slowTimer = 0.5;
  e.slowRatio = 0.5;
  e.hitFlashTimer = 0.5;
  e.healTimer = 0.5;
  e.walkPhase = 0.5;
  e.bossPulseTimer = 0.5;
  e.bossSummonedEscorts = true;
  e.scaleOverride = 0.5;
  e.isSplitChild = true;
  e.shield = 0.5;
  e.shieldMax = 0.5;
  e.burrowed = true;
  e.abilityTimer = 0.5;
  e.armorBreakTimer = 0.5;
  e.baseArmor = 0.5;
  e.elite = true;
  e.cargoHpScale = 0.5;
  e.isDropped = true;
  e.laneProgressOffset = 0.5;
  e.channelTimer = 0.5;
  e.meleeTimer = 0.5;
  e.stunTimer = 0.5;
  e.markTimer = 0.5;
  e.markVuln = 0.5;
  e.heroDamageReduction = 0.5;
  e.heroMeleeTimer = 0.5;
  e.enrageTimer = 0.5;

  const p = createProjectileEntity(0);
  p.active = true;
  p.towerType = 'mortar';
  p.damage = 0.5;
  p.splashRadius = 0.5;
  p.splashFalloffMin = 0.5;
  p.slowRatio = 0.5;
  p.slowDuration = 0.5;
  p.parabolic = true;
  p.arcHeight = 0.5;
  p.speed = 0.5;
  p.armorPierce = 0.5;
  p.pierceLength = 0.5;
  p.pierceFalloff = 0.5;
  p.brittle = 0.5;
  p.clusterDamage = 0.5;
  p.clusterRadius = 0.5;
  p.clusterOffset = 0.5;
  p.burnDamage = 0.5;
  p.burnRadius = 0.5;
  p.burnDuration = 0.5;
  p.fromHero = true;
  p.hitsFlyersOverride = true;
  p.startX = 0.5;
  p.startY = 0.5;
  p.startZ = 0.5;
  p.endX = 0.5;
  p.endY = 0.5;
  p.endZ = 0.5;
  p.progress = 0.5;
  p.duration = 0.5;
  p.x = 0.5;
  p.y = 0.5;
  p.z = 0.5;
  p.prevX = 0.5;
  p.prevY = 0.5;
  p.prevZ = 0.5;
  p.yaw = 0.5;
  p.prevYaw = 0.5;
}
