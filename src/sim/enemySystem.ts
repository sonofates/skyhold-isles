import type { EventBus } from '../core/eventBus.ts';
import type { ObjectPool } from '../core/pool.ts';
import type { EnemyType } from '../core/types.ts';
import { BALANCE } from '../data/balance.ts';
import { ELITE_MODIFIERS, ENEMY_DEFS } from '../data/enemies.ts';
import { ENEMY_MELEE } from '../data/soldiers.ts';
import { TOWER_DEFS } from '../data/towers.ts';
import type { EnemyEntity, TowerEntity } from './entities.ts';
import type { CompiledPath } from './path.ts';
import type { SpatialHashGrid } from './spatialHash.ts';
import { SunspireFoes } from './sunspireFoes.ts';

const _sampleVec = { x: 0, y: 0, z: 0 };
const _samplePose = { x: 0, y: 0, z: 0, yaw: 0 };
const _dmgOut = { actualDamage: 0, killed: false };
let _healCandidates = new Int32Array(Math.max(512, BALANCE.pools.maxEnemies));

function ensureHealCandidates(cap: number): Int32Array {
  if (_healCandidates.length < cap) {
    _healCandidates = new Int32Array(cap);
  }
  return _healCandidates;
}
const _blinkFrom = { x: 0, y: 0, z: 0 };
/** Scratch copy of a downed Cloud Hauler (its pool slot is released before raiders spawn). */
const _wreck = { x: 0, y: 0, z: 0, hpScale: 1 };
/** Where Dusk Hounds died this tick (pack enrage is applied after the movement pass). */
const _packDeaths: { x: number; y: number; z: number }[] = [];
let _packDeathCount = 0;
/** Scratch copy of a splitting Eclipse Sovereign (its pool slot is freed before the halves spawn). */
const _sovereign = { uid: 0, lane: 0, dist: 0, x: 0, y: 0, z: 0, hp: 0, speed: 0, reward: 0, elite: false };
/** Blinkers never teleport to within this path distance of the goal. */
const BLINK_GOAL_MARGIN = 2.0;
/** Hauler raiders never land closer than this to the goal. */
const DROP_GOAL_MARGIN = 3.0;
/**
 * Burrowers must be surfaced for at least this last stretch before the goal: a dive that would end
 * inside it is not started, and a burrower that still reaches it underground pops up at once.
 */
const BURROW_GOAL_MARGIN = 3.0;
/** First burrow dive happens this long after spawning (so it's seen surfaced at the spawn). */
const BURROW_FIRST_SURFACE_SEC = 1.6;
const BURROW_SPEED_MUL = ENEMY_DEFS.burrower.burrowSpeedMul ?? 1.6;
const TEMPEST_T1 = ENEMY_DEFS.tempest.phaseThresholds?.[0] ?? 0.66;
const TEMPEST_T2 = ENEMY_DEFS.tempest.phaseThresholds?.[1] ?? 0.33;
const TEMPEST_STORMWALL_RADIUS = ENEMY_DEFS.tempest.stormwallRadius ?? 5;
const HEALER_INTERVAL = ENEMY_DEFS.healer.healInterval ?? 2.6;
const HEALER_RADIUS = ENEMY_DEFS.healer.healRadius ?? 3.8;
const HEALER_RADIUS_SQ = HEALER_RADIUS * HEALER_RADIUS;
const HEALER_AMOUNT = ENEMY_DEFS.healer.healAmount ?? 22;
const WARDEN_INTERVAL = ENEMY_DEFS.warden.wardInterval ?? 4;
const WARDEN_RADIUS = ENEMY_DEFS.warden.wardRadius ?? 3.4;
const WARDEN_RADIUS_SQ = WARDEN_RADIUS * WARDEN_RADIUS;
const WARDEN_SHIELD = ENEMY_DEFS.warden.wardShield ?? 26;
const _bossPulseOut = { count: 0, id1: -1, id2: -1 };
const BOSS_PULSE_RADIUS = 7.6;
const BOSS_PULSE_INTERVAL = 7.0;
const BOSS_PULSE_RETRY_INTERVAL = 0.75;
const BOSS_PULSE_INITIAL_DELAY = 4.2;
const BOSS_STUN_DURATION = 2.65;
/** Gloam Hexer: first hex can start this soon after spawning; retry cadence when nothing is in reach. */
const HEX_FIRST_DELAY = 1.0;
const HEX_RETRY_INTERVAL = 0.4;
/** A locked hex still lands if the tower is within reach × this when the channel ends. */
const HEX_LEASH = 1.25;
/** Rime Beetle frost patches alive at once (a full set replaces the one closest to melting). */
const FROST_PATCH_CAP = 24;
/** Glacier Warden: summoned Rime Beetles land this far behind it, spaced by the step. */
const GLACIER_SUMMON_BACK = 0.9;
const GLACIER_SUMMON_STEP = 0.45;
/** Gold per Rime Beetle the Glacier Warden summons (a story beetle pays its full 7). */
const GLACIER_SUMMON_REWARD = 3;
/** Radius reported with the Glacier Warden's `bossPhase` event (FX ring only). */
const GLACIER_PHASE_RADIUS = 3.2;
/** Veilcaster: retry cadence when no un-veiled tower stands in reach. */
const VEIL_RETRY_INTERVAL = 0.4;
/** Eclipse Sovereign: the second Shadow Half lands this far behind the first (two bodies, not one). */
const SHADE_STEP = 1.2;
/** Eclipse Sovereign: summoned Dusk Hounds land this far behind the split, spaced by the step. */
const SOVEREIGN_SUMMON_BACK = 0.9;
const SOVEREIGN_SUMMON_STEP = 0.45;
/** Gold per Dusk Hound the Sovereign summons (a story hound pays its full 4). */
const SOVEREIGN_SUMMON_REWARD = 2;
/** Radius reported with the Sovereign's `bossPhase` events (FX ring only). */
const SOVEREIGN_PHASE_RADIUS = 4.2;
/** Power-of-two capacity for deferred mid-wave spawns queued when the enemy pool is full (360/360). */
const MAX_DEFERRED_SPAWNS = 512;

interface DeferredMidWaveSpawn {
  type: EnemyType;
  lane: number;
  dist: number;
  maxHp: number;
  speed: number;
  reward: number;
  livesCost: number;
  scaleOverride: number;
  isSplitChild: boolean;
  rawSpeed: boolean;
  elite: boolean;
  isDropped: boolean;
  bossPhase: number;
}

const PASS1_NONE = 0;
const PASS1_BURROWER = 1;
const PASS1_BLINKER = 2;
const PASS1_MOMENTUM = 3;
const PASS1_DRAFT = 4;
const PASS1_PACK = 5;
const PASS1_SOVEREIGN = 6;

const PASS2_NONE = 0;
const PASS2_REFRAIN = 1;
const PASS2_DRAFT = 2;
const PASS2_GUARD = 3;
const PASS2_GLACIER = 4;
const PASS2_VEIL = 5;
const PASS2_HEALER = 6;
const PASS2_WARDEN = 7;
const PASS2_HEXER = 8;
const PASS2_TEMPEST = 9;
const PASS2_BOSS = 10;
const PASS2_MIRAGE = 11;

function computePass1Kind(type: EnemyType): number {
  if (type === 'eclipse_sovereign') return PASS1_SOVEREIGN;
  if (type === 'burrower') return PASS1_BURROWER;
  if (type === 'blinker') return PASS1_BLINKER;
  const kind = ENEMY_DEFS[type].ability?.kind;
  if (kind === 'momentum') return PASS1_MOMENTUM;
  if (kind === 'draft') return PASS1_DRAFT;
  if (kind === 'pack') return PASS1_PACK;
  return PASS1_NONE;
}

function computePass2Kind(type: EnemyType): number {
  const kind = ENEMY_DEFS[type].ability?.kind;
  if (kind === 'refrain') return PASS2_REFRAIN;
  if (kind === 'draft') return PASS2_DRAFT;
  if (kind === 'guard') return PASS2_GUARD;
  if (kind === 'glacier') return PASS2_GLACIER;
  if (kind === 'veil') return PASS2_VEIL;
  if (kind === 'mirage') return PASS2_MIRAGE;
  if (type === 'healer') return PASS2_HEALER;
  if (type === 'warden') return PASS2_WARDEN;
  if (type === 'hexer') return PASS2_HEXER;
  if (type === 'tempest') return PASS2_TEMPEST;
  if (type === 'boss') return PASS2_BOSS;
  return PASS2_NONE;
}

/** A Rime Beetle frost patch: towers within `radius` fire at `rateMul` while `timeLeft > 0`. */
export interface FrostPatch {
  active: boolean;
  x: number;
  z: number;
  radius: number;
  timeLeft: number;
  duration: number;
  rateMul: number;
}

export class EnemySystem {
  private nextUid = 1;
  private readonly pool: ObjectPool<EnemyEntity>;
  /** Main ground lane (lane 0). */
  private readonly groundPath: CompiledPath;
  /** All ground lanes: [main, ...extra spawn lanes]. Every lane ends at the same goal. */
  private readonly groundPaths: readonly CompiledPath[];
  private readonly flightPath: CompiledPath;
  private readonly hexRadius: number;
  private readonly spatialHash: SpatialHashGrid;
  private readonly events: EventBus;
  /** Rime Beetle frost patches (fixed slots, `active` marks the live ones). Read by CombatSystem. */
  readonly frostPatches: FrostPatch[] = [];
  /** Cached count of live frost patches (maintained by addFrostPatch/tickFrostPatches/clearFrostPatches). */
  activeFrostPatchCount = 0;
  private pass2Actors: Int32Array;
  private pass2Count = 0;
  /** Ring buffer for mid-wave spawns (splits, drops, boss summons) deferred while the enemy pool is full. */
  private deferredRing: DeferredMidWaveSpawn[] | null = null;
  private deferredHead = 0;
  private deferredCount = 0;
  /**
   * Eclipse Sovereign eclipse: seconds left (0 = clear sky), its full length and the attack-range
   * share every firing tower loses while it lasts. Read by CombatSystem and the renderer.
   */
  eclipseTimer = 0;
  eclipseDuration = 0;
  eclipseCut = 0;
  /** Chapter six foes: Mirage Dancer casts, Glasswing cap, Dune Wyrm coils (sunspireFoes.ts). */
  readonly sunspire: SunspireFoes;

  constructor(
    pool: ObjectPool<EnemyEntity>,
    groundPath: CompiledPath,
    flightPath: CompiledPath,
    spatialHash: SpatialHashGrid,
    events: EventBus,
    extraGroundPaths: readonly CompiledPath[] = [],
    hexRadius = ENEMY_DEFS.hexer.hexRadius ?? 3.6,
  ) {
    this.pool = pool;
    this.groundPath = groundPath;
    this.groundPaths = [groundPath, ...extraGroundPaths];
    this.flightPath = flightPath;
    this.hexRadius = hexRadius;
    this.spatialHash = spatialHash;
    this.events = events;
    this.sunspire = new SunspireFoes({
      pool,
      events,
      spawn: (type, lane, dist, maxHp, speed, reward, livesCost, scale, rawSpeed) =>
        this.initEnemyAt(type, lane, dist, maxHp, speed, reward, livesCost, scale, false, rawSpeed),
      scaleReward: (base) => this.scaleReward(base),
      insertHash: (e) => this.spatialHash.insert(e.poolIndex, e.x, e.z),
    });
    this.pass2Actors = new Int32Array(Math.max(64, pool.items.length));
    for (let i = 0; i < FROST_PATCH_CAP; i++) {
      this.frostPatches.push({ active: false, x: 0, z: 0, radius: 0, timeLeft: 0, duration: 0, rateMul: 1 });
    }
  }

  /** Number of live frost patches (QA / tests). */
  get frostPatchCount(): number {
    if (this.activeFrostPatchCount > 0) return this.activeFrostPatchCount;
    if (!this.frostPatches[0].active) return 0;
    let n = 0;
    for (let i = 0; i < this.frostPatches.length; i++) if (this.frostPatches[i].active) n++;
    this.activeFrostPatchCount = n;
    return n;
  }

  /** Number of mid-wave spawns (split children, carrier raiders, boss summons) waiting for a pool slot. */
  get pendingSpawnCount(): number {
    return this.deferredCount;
  }

  /** Drops any deferred mid-wave spawns (run end, skip, dispose). */
  clearDeferredSpawns(): void {
    this.deferredHead = 0;
    this.deferredCount = 0;
  }

  private enqueueDeferredSpawn(
    type: EnemyType,
    lane: number,
    dist: number,
    maxHp: number,
    speed: number,
    reward: number,
    livesCost: number,
    scaleOverride: number,
    isSplitChild: boolean,
    rawSpeed: boolean,
    elite: boolean,
    isDropped: boolean,
    bossPhase: number,
  ): boolean {
    if (this.deferredCount >= MAX_DEFERRED_SPAWNS) return false;
    let ring = this.deferredRing;
    if (ring === null) {
      ring = new Array<DeferredMidWaveSpawn>(MAX_DEFERRED_SPAWNS);
      this.deferredRing = ring;
    }
    const slotIdx = (this.deferredHead + this.deferredCount) & (MAX_DEFERRED_SPAWNS - 1);
    let slot = ring[slotIdx];
    if (!slot) {
      slot = {
        type,
        lane,
        dist,
        maxHp,
        speed,
        reward,
        livesCost,
        scaleOverride,
        isSplitChild,
        rawSpeed,
        elite,
        isDropped,
        bossPhase,
      };
      ring[slotIdx] = slot;
    } else {
      slot.type = type;
      slot.lane = lane;
      slot.dist = dist;
      slot.maxHp = maxHp;
      slot.speed = speed;
      slot.reward = reward;
      slot.livesCost = livesCost;
      slot.scaleOverride = scaleOverride;
      slot.isSplitChild = isSplitChild;
      slot.rawSpeed = rawSpeed;
      slot.elite = elite;
      slot.isDropped = isDropped;
      slot.bossPhase = bossPhase;
    }
    this.deferredCount++;
    return true;
  }

  private flushDeferredSpawns(insertIntoHash: boolean): void {
    const ring = this.deferredRing;
    if (ring === null || this.deferredCount === 0) return;
    const cap = this.pool.items.length;
    while (this.deferredCount > 0 && this.pool.getActiveCount() < cap) {
      const slot = ring[this.deferredHead];
      this.deferredHead = (this.deferredHead + 1) & (MAX_DEFERRED_SPAWNS - 1);
      this.deferredCount--;
      const entity = this.initEnemyAt(
        slot.type,
        slot.lane,
        slot.dist,
        slot.maxHp,
        slot.speed,
        slot.reward,
        slot.livesCost,
        slot.scaleOverride,
        slot.isSplitChild,
        slot.rawSpeed,
      );
      if (!entity) break;
      if (slot.isDropped) entity.isDropped = true;
      if (slot.bossPhase > 0) entity.bossPhase = slot.bossPhase;
      if (slot.elite) {
        entity.elite = true;
        entity.armor += ELITE_MODIFIERS.armorBonus;
        entity.baseArmor = entity.armor;
      }
      if (insertIntoHash && !entity.burrowed) {
        this.spatialHash.insertEnemy(entity);
      }
      if (entity.pass2Kind !== PASS2_NONE && this.pass2Count < this.pass2Actors.length) {
        this.pass2Actors[this.pass2Count++] = entity.poolIndex;
      }
    }
  }

  /** Ends an eclipse at once (run end, skip, dispose). */
  clearEclipse(): void {
    this.eclipseTimer = 0;
    this.eclipseDuration = 0;
    this.eclipseCut = 0;
  }

  /** Drops every frost patch (run end, skip, dispose). */
  clearFrostPatches(): void {
    for (let i = 0; i < this.frostPatches.length; i++) this.frostPatches[i].active = false;
    this.activeFrostPatchCount = 0;
  }

  private addFrostPatch(x: number, y: number, z: number, radius: number, duration: number, rateMul: number): void {
    let slot: FrostPatch | null = null;
    for (let i = 0; i < this.frostPatches.length; i++) {
      const p = this.frostPatches[i];
      if (!p.active) {
        slot = p;
        break;
      }
      if (!slot || p.timeLeft < slot.timeLeft) slot = p;
    }
    if (!slot) return;
    if (!slot.active) this.activeFrostPatchCount++;
    slot.active = true;
    slot.x = x;
    slot.z = z;
    slot.radius = radius;
    slot.timeLeft = duration;
    slot.duration = duration;
    slot.rateMul = rateMul;
    if (this.events.hasListeners('frostPatch')) {
      this.events.emit('frostPatch', { x, y, z, radius, duration });
    }
  }

  private tickFrostPatches(dt: number): void {
    let active = 0;
    for (let i = 0; i < this.frostPatches.length; i++) {
      const p = this.frostPatches[i];
      if (!p.active) continue;
      p.timeLeft -= dt;
      if (p.timeLeft <= 0) {
        p.timeLeft = 0;
        p.active = false;
      } else {
        active++;
      }
    }
    this.activeFrostPatchCount = active;
  }

  /** Compiled path an enemy follows (flight lane for flyers), e.g. for shell target leading. */
  getPath(flying: boolean, lane = 0): CompiledPath {
    return flying ? this.flightPath : (this.groundPaths[lane] ?? this.groundPath);
  }

  /** Number of ground lanes (1 + extra spawn lanes). */
  get groundLaneCount(): number {
    return this.groundPaths.length;
  }

  /**
   * Run / wave modifiers for every newly spawned unit (challenge speed, endless mutators), set by
   * SimWorld before spawning. Split children inherit the (already scaled) parent speed instead.
   * 1 / 0 = classic.
   */
  speedMul = 1;
  armorBonus = 0;
  /**
   * Kill-gold multiplier for units spawned now (endless reward decay × run `killGoldMul` × endless
   * mutator gold), read live by SimWorld. Every spawn — wave queue and mid-wave children alike —
   * prices its bounty through {@link scaleReward}. 1 = classic.
   */
  rewardMulFn: () => number = () => 1;

  /** Bounty a freshly spawned unit pays: base × the run / wave gold multipliers, at least 1. */
  scaleReward(base: number): number {
    const mul = this.rewardMulFn();
    return Math.max(1, Math.round(base * (Number.isFinite(mul) ? mul : 1)));
  }

  spawnEnemy(type: EnemyType, hpScale = 1, elite = false, lane = 0, groupHpScale = 1): EnemyEntity | null {
    const def = ENEMY_DEFS[type];
    const hpMul = elite ? ELITE_MODIFIERS.hpMul : 1;
    const validLane =
      def.flying || lane < 0 || lane >= this.groundPaths.length ? 0 : Math.floor(lane);
    const entity = this.initEnemyAt(
      type,
      validLane,
      0,
      Math.round(def.maxHp * (hpScale * groupHpScale) * hpMul),
      def.speed,
      elite ? Math.round(def.reward * ELITE_MODIFIERS.rewardMul) : def.reward,
      def.livesCost,
      elite ? ELITE_MODIFIERS.scaleMul : 1,
      false,
    );
    if (entity && type === 'carrier') {
      entity.cargoHpScale = Math.round(def.maxHp * hpScale * hpMul) / def.maxHp;
    }
    if (entity && elite) {
      entity.elite = true;
      entity.armor += ELITE_MODIFIERS.armorBonus;
      entity.baseArmor = entity.armor;
    }
    // Dune Wyrm: its coils arrive with it.
    if (entity && def.ability?.kind === 'wyrm') this.sunspire.onSpawn(entity, hpScale * groupHpScale * hpMul, elite);
    return entity;
  }

  /** HP scale an enemy was spawned with (wave scale × elite), used to scale its abilities. */
  private hpScaleOf(e: EnemyEntity): number {
    return e.maxHp / ENEMY_DEFS[e.type].maxHp;
  }

  /**
   * Cloud Hauler death: raiders land on the ground path point nearest to the wreck. Takes a copy of
   * the wreck (not the entity) so the hauler's pool slot can be freed first — with a full pool the
   * first raider may reuse that very slot.
   */
  private spawnDroppedRaiders(carrier: Readonly<typeof _wreck>): number {
    const def = ENEMY_DEFS.carrier;
    const count = def.dropCount ?? 0;
    if (count <= 0) return 0;
    const gruntDef = ENEMY_DEFS.grunt;
    // Land on whichever ground lane passes closest beneath the wreck.
    let lane = 0;
    let bestSq = Infinity;
    let nearest = 0;
    for (let l = 0; l < this.groundPaths.length; l++) {
      const d = this.groundPaths[l].nearestDist(carrier.x, carrier.z);
      this.groundPaths[l].sample(d, _sampleVec);
      const dx = _sampleVec.x - carrier.x;
      const dz = _sampleVec.z - carrier.z;
      if (dx * dx + dz * dz < bestSq - 1e-9) {
        bestSq = dx * dx + dz * dz;
        lane = l;
        nearest = d;
      }
    }
    const landPath = this.groundPaths[lane];
    const landDist = Math.max(0, Math.min(landPath.totalLength - DROP_GOAL_MARGIN, nearest));
    const hp = Math.max(
      1,
      Math.round(gruntDef.maxHp * (def.dropHpFrac ?? 0.6) * carrier.hpScale),
    );
    let spawned = 0;
    for (let k = 0; k < count; k++) {
      // Spread raiders out behind the landing point so none spawns further ahead.
      const dropDist = Math.max(0, landDist - k * 0.45);
      const reward = this.scaleReward(2);
      const raider = this.initEnemyAt(
        'grunt',
        lane,
        dropDist,
        hp,
        gruntDef.speed,
        reward,
        gruntDef.livesCost,
        0.86,
        false,
      );
      if (raider) {
        raider.isDropped = true;
        spawned++;
      } else {
        this.enqueueDeferredSpawn(
          'grunt',
          lane,
          dropDist,
          hp,
          gruntDef.speed,
          reward,
          gruntDef.livesCost,
          0.86,
          false,
          false,
          false,
          true,
          0,
        );
      }
    }
    if (spawned > 0) {
      landPath.sample(landDist, _sampleVec);
      this.events.emit('carrierDrop', {
        x: carrier.x,
        y: carrier.y,
        z: carrier.z,
        groundX: _sampleVec.x,
        groundY: _sampleVec.y,
        groundZ: _sampleVec.z,
        count: spawned,
      });
    }
    return spawned;
  }

  private spawnSplitChild(parent: EnemyEntity, dist: number): EnemyEntity | null {
    const maxHp = Math.max(18, Math.round(parent.maxHp * 0.34));
    const speed = parent.speed * 1.45;
    const reward = this.scaleReward(1);
    const child = this.initEnemyAt('runner', parent.lane, dist, maxHp, speed, reward, 1, 0.72, true);
    if (!child) {
      this.enqueueDeferredSpawn(
        'runner',
        parent.lane,
        dist,
        maxHp,
        speed,
        reward,
        1,
        0.72,
        true,
        true,
        false,
        false,
        0,
      );
    }
    return child;
  }

  private initEnemyAt(
    type: EnemyType,
    lane: number,
    dist: number,
    maxHp: number,
    speed: number,
    reward: number,
    livesCost: number,
    scaleOverride: number,
    isSplitChild: boolean,
    /** Use `speed` as is (no run speed modifier): split children and Shadow Halves inherit it. */
    rawSpeed = isSplitChild,
  ): EnemyEntity | null {
    const entity = this.pool.acquire();
    if (!entity) return null;

    const def = ENEMY_DEFS[type];
    const path = this.getPath(def.flying, lane);
    const totalDist = Math.max(0.01, path.totalLength);
    const clampedDist = Math.max(0, Math.min(totalDist, dist));
    const segIdx = path.sampleWithHint(clampedDist, 0, _samplePose);

    entity.uid = this.nextUid++;
    entity.lane = def.flying ? 0 : lane;
    entity.laneProgressOffset =
      def.flying || entity.lane === 0 ? 0 : this.groundPath.totalLength - path.totalLength;
    entity.type = type;
    entity.maxHp = maxHp;
    entity.hp = maxHp;
    entity.speed = rawSpeed ? speed : speed * this.speedMul;
    entity.armor = def.armor + this.armorBonus;
    entity.reward = reward;
    entity.livesCost = livesCost;
    entity.flying = def.flying;
    entity.radius = def.radius;
    entity.height = def.height;

    entity.dist = clampedDist;
    entity.totalDist = totalDist;
    entity.pathSeg = segIdx;
    entity.x = _samplePose.x;
    entity.y = _samplePose.y;
    entity.z = _samplePose.z;
    entity.prevX = entity.x;
    entity.prevY = entity.y;
    entity.prevZ = entity.z;
    entity.yaw = _samplePose.yaw;
    entity.prevYaw = _samplePose.yaw;

    entity.frozenTimer = 0;
    entity.slowTimer = 0;
    entity.slowRatio = 0;
    entity.hitFlashTimer = 0;
    entity.healTimer = def.healInterval ? def.healInterval * 0.65 : 0;
    entity.walkPhase = (entity.uid * 1.37) % (Math.PI * 2);
    entity.bossPulseTimer = type === 'boss' ? BOSS_PULSE_INITIAL_DELAY : 0;
    entity.bossSummonedEscorts = false;
    entity.scaleOverride = scaleOverride;
    entity.isSplitChild = isSplitChild;
    entity.shield = 0;
    entity.shieldMax = 0;
    entity.burrowed = false;
    entity.armorBreakTimer = 0;
    entity.baseArmor = entity.armor;
    entity.elite = false;
    entity.isDropped = false;
    entity.bossPhase = 0;
    entity.channelTimer = 0;
    entity.abilityTimer =
      type === 'burrower'
        ? BURROW_FIRST_SURFACE_SEC
        : type === 'blinker'
          ? (def.blinkInterval ?? 3.4)
          : type === 'warden'
            ? (def.wardInterval ?? 4) * 0.3
            : type === 'hexer'
              ? HEX_FIRST_DELAY
              : 0;
    if (def.ability?.kind === 'refrain') entity.abilityTimer = def.ability.interval * 0.5;
    if (def.ability?.kind === 'veil') entity.abilityTimer = def.ability.firstSec;
    if (def.ability?.kind === 'mirage') entity.abilityTimer = def.ability.firstSec;
    entity.linkUid = 0;
    entity.linkIndex = 0;
    entity.linkedAlive = 0;
    entity.linkLimit = Infinity;
    entity.enrageStacks = 0;
    entity.enrageTimer = 0;
    if (def.ability?.kind === 'guard') {
      // Sledge Warden: arrives with its own full shield pool; abilityTimer = seconds unhurt.
      entity.shield = this.guardShieldOf(maxHp, def.ability.shieldFrac);
      entity.shieldMax = entity.shield;
    }
    entity.hexTargetId = -1;
    entity.blockers = 0;
    entity.meleeTimer = 0;
    entity.stunTimer = 0;
    entity.markTimer = 0;
    entity.markVuln = 0;
    entity.heroBlockers = 0;
    entity.heroDamageReduction = 0;
    entity.heroMeleeTimer = 0;
    entity.pass1Kind = computePass1Kind(type);
    entity.pass2Kind = computePass2Kind(type);
    entity.holdCost = ENEMY_MELEE[type].holdCost;

    if (this.events.hasListeners('enemySpawned')) {
      this.events.emit('enemySpawned', {
        enemyId: entity.uid,
        enemyType: type,
        flying: def.flying,
      });
    }

    return entity;
  }

  /** Sledge Warden shield pool for a unit with `maxHp` (already wave / elite scaled). */
  private guardShieldOf(maxHp: number, frac: number): number {
    return Math.max(1, Math.round(maxHp * frac));
  }

  /**
   * Zero-allocation variant of `applyDamage` for internal sim hot loops that consume
   * `actualDamage` / `killed` immediately before the next damage call.
   * Forwards through `this.applyDamage` if a test spy has overridden it.
   */
  applyDamageFast(
    entity: EnemyEntity,
    rawDamage: number,
    ignoreArmor = false,
    breaker = false,
  ): { readonly actualDamage: number; readonly killed: boolean } {
    if (this.applyDamage !== DEFAULT_APPLY_DAMAGE) {
      return this.applyDamage(entity, rawDamage, ignoreArmor, breaker);
    }
    return this.applyDamageCore(entity, rawDamage, ignoreArmor, breaker);
  }

  private applyDamageCore(
    entity: EnemyEntity,
    rawDamage: number,
    ignoreArmor: boolean,
    breaker: boolean,
  ): { readonly actualDamage: number; readonly killed: boolean } {
    if (!entity.active || entity.hp <= 0 || entity.burrowed) {
      _dmgOut.actualDamage = 0;
      _dmgOut.killed = false;
      return _dmgOut;
    }
    let reduced = Math.round(
      ignoreArmor ? rawDamage : Math.max(BALANCE.minArmorDamage, rawDamage - entity.armor),
    );
    if (entity.markTimer > 0 && entity.markVuln > 0) {
      reduced = Math.max(1, Math.round(reduced * (1 + entity.markVuln)));
    }
    // Glasswing cap / Dune Wyrm coil guard (chapter six).
    if (entity.type === 'glasswing' || entity.type === 'dune_wyrm') reduced = this.sunspire.shapeDamage(entity, reduced);
    entity.hitFlashTimer = 0.12;
    const def = ENEMY_DEFS[entity.type];
    const ability = def.ability;
    if (ability?.kind === 'guard') entity.abilityTimer = 0;
    if (entity.shield > 0) {
      const shieldMul = breaker && ability?.kind === 'guard' ? ability.breakerMul : 1;
      const absorbed = Math.min(entity.shield, reduced * shieldMul);
      entity.shield -= absorbed;
      reduced = Math.max(0, reduced - Math.ceil(absorbed / shieldMul));
      if (this.events.hasListeners('shieldAbsorb')) {
        this.events.emit('shieldAbsorb', {
          enemyId: entity.uid,
          amount: absorbed,
          x: entity.x,
          y: entity.y + entity.height * 0.6,
          z: entity.z,
          guard: ability?.kind === 'guard',
          breaker: shieldMul > 1,
        });
      }
      if (entity.shield <= 0) {
        entity.shield = 0;
        if (this.events.hasListeners('shieldBroken')) {
          this.events.emit('shieldBroken', {
            enemyId: entity.uid,
            x: entity.x,
            y: entity.y + entity.height * 0.6,
            z: entity.z,
          });
        }
      }
      if (reduced <= 0) {
        _dmgOut.actualDamage = 0;
        _dmgOut.killed = false;
        return _dmgOut;
      }
    }
    const actualDamage = Math.min(entity.hp, reduced);
    entity.hp -= actualDamage;
    if (ability?.kind === 'ceramic' && actualDamage > 0) {
      entity.armor = Math.max(0, entity.armor - ability.chip);
      entity.armorBreakTimer = ability.resetSec;
    }
    if (this.events.hasListeners('enemyHit')) {
      this.events.emit('enemyHit', {
        enemyId: entity.uid,
        enemyType: entity.type,
        damage: actualDamage,
        x: entity.x,
        y: entity.y + entity.height * 0.9,
        z: entity.z,
        isBoss: def.isBoss === true,
      });
    }
    if (entity.hp <= 0) {
      entity.hp = 0;
      _dmgOut.actualDamage = actualDamage;
      // A struck Mirage just fades (SunspireFoes): it is never a kill.
      _dmgOut.killed = entity.type !== 'mirage_double';
      return _dmgOut;
    }
    _dmgOut.actualDamage = actualDamage;
    _dmgOut.killed = false;
    return _dmgOut;
  }

  /**
   * `breaker`: the hit is a tesla chain or mortar splash — it deals the Sledge Warden's
   * `breakerMul` (2×) to that foe's shield. Any other shield (wards, Stormwall) takes it at 1×.
   */
  applyDamage(
    entity: EnemyEntity,
    rawDamage: number,
    ignoreArmor = false,
    breaker = false,
  ): { actualDamage: number; killed: boolean } {
    const res = this.applyDamageCore(entity, rawDamage, ignoreArmor, breaker);
    return { actualDamage: res.actualDamage, killed: res.killed };
  }

  applySlow(entity: EnemyEntity, slowRatio: number, duration: number): void {
    if (!entity.active || entity.burrowed) return;
    const def = ENEMY_DEFS[entity.type];
    if (def.ability?.kind === 'momentum' && duration > 0 && slowRatio > 0) entity.abilityTimer = 0;
    const brittleArmor = def.brittleArmor;
    if (brittleArmor !== undefined) {
      if (entity.armorBreakTimer <= 0 && entity.armor > brittleArmor) {
        this.events.emit('armorCracked', {
          enemyId: entity.uid,
          x: entity.x,
          y: entity.y + entity.height * 0.7,
          z: entity.z,
        });
      }
      entity.armor = Math.min(entity.baseArmor, brittleArmor);
      entity.armorBreakTimer = Math.max(
        entity.armorBreakTimer,
        ENEMY_DEFS[entity.type].brittleDuration ?? 2.5,
      );
    }
    const combined = Math.min(BALANCE.maxSlowRatio, Math.max(entity.slowRatio, slowRatio));
    // Stacking slightly increases slow up to cap
    const stacked = Math.min(BALANCE.maxSlowRatio, entity.slowRatio + slowRatio * 0.5);
    entity.slowRatio = Math.max(combined, stacked);
    entity.slowTimer = Math.max(entity.slowTimer, duration);
  }

  /** Stuns a surfaced ground foe (bosses take half stun duration; interrupts active hex channels). */
  applyStun(entity: EnemyEntity, duration: number): void {
    if (!entity.active || entity.hp <= 0 || entity.burrowed || duration <= 0) return;
    const eff = ENEMY_DEFS[entity.type].isBoss ? duration * 0.5 : duration;
    entity.stunTimer = Math.max(entity.stunTimer, eff);
    const ability = ENEMY_DEFS[entity.type].ability;
    if (ability?.kind === 'refrain' && entity.channelTimer > 0) {
      entity.channelTimer = 0;
      entity.abilityTimer = ability.interval;
    }
    if (entity.hexTargetId >= 0) {
      entity.hexTargetId = -1;
      entity.channelTimer = 0;
    }
  }

  /** Marks an enemy so all hits deal `+(vuln * 100)%` extra post-armor damage for `duration` seconds. */
  applyMark(entity: EnemyEntity, vuln: number, duration: number): void {
    if (!entity.active || entity.hp <= 0 || entity.burrowed || vuln <= 0 || duration <= 0) return;
    entity.markVuln = Math.max(entity.markVuln, vuln);
    entity.markTimer = Math.max(entity.markTimer, duration);
  }

  update(
    dt: number,
    onLeak: (enemy: EnemyEntity) => void,
    onKill: (enemy: EnemyEntity) => void,
    towers?: readonly TowerEntity[],
    currentHpScale = 1,
  ): void {
    this.spatialHash.clear();
    this.sunspire.refreshLinks();
    if (this.activeFrostPatchCount > 0 || this.frostPatches[0].active) this.tickFrostPatches(dt);
    if (this.eclipseTimer > 0) {
      this.eclipseTimer = Math.max(0, this.eclipseTimer - dt);
      if (this.eclipseTimer === 0) this.clearEclipse();
    }
    _packDeathCount = 0;
    this.pass2Count = 0;

    // First pass: advance movement, handle leaks & deaths, rebuild spatial hash
    this.stepMovementPass(dt, onLeak, onKill, currentHpScale);

    // Dusk Hound deaths this tick enrage the pack mates around them (uses the new spatial hash).
    if (_packDeathCount > 0) this.applyPackEnrage();

    // Materialize any mid-wave spawns that waited for a pool slot freed during Pass 1.
    if (this.deferredCount > 0) this.flushDeferredSpawns(true);

    // Second pass: Healer aura pulses & Boss abilities (uses newly populated spatial hash).
    // Hex, veil and refrain hold or break while stunned; heal / ward pulses and boss jams keep their clocks
    // (design call, docs/audit-logic.md U1).
    if (this.pass2Count > 0) {
      this.stepAbilitiesPass(dt, towers, currentHpScale);
    }
  }

  private handleEnemyDeath(e: EnemyEntity, pos: number, onKill: (enemy: EnemyEntity) => void): void {
    onKill(e);
    if (this.events.hasListeners('enemyKilled')) {
      this.events.emit('enemyKilled', {
        enemyId: e.uid,
        enemyType: e.type,
        reward: e.reward,
        x: e.x,
        y: e.y + e.height * 0.6,
        z: e.z,
      });
    }
    if (e.type === 'splitter' && !e.isSplitChild) {
      if (this.events.hasListeners('enemySplit')) {
        this.events.emit('enemySplit', {
          parentUid: e.uid,
          x: e.x,
          y: e.y + 0.4,
          z: e.z,
          count: 2,
        });
      }
      // Both hatchlings spawn at or behind the parent so a splitter killed next to the goal
      // cannot push a child past it (which would leak extra lives instantly).
      this.spawnSplitChild(e, Math.max(0, e.dist - 0.35));
      this.spawnSplitChild(e, Math.max(0, e.dist));
    } else if (e.type === 'rimebeetle') {
      const rime = ENEMY_DEFS.rimebeetle.ability;
      if (rime?.kind === 'rime') {
        this.addFrostPatch(e.x, e.y, e.z, rime.patchRadius, rime.patchSec, rime.rateMul);
      }
    } else if (e.type === 'duskhound') {
      this.notePackDeath(e);
    } else if (e.type === 'carrier') {
      _wreck.x = e.x;
      _wreck.y = e.y;
      _wreck.z = e.z;
      _wreck.hpScale = e.cargoHpScale;
      this.pool.releaseAtActivePos(pos);
      this.spawnDroppedRaiders(_wreck);
      return;
    }
    this.pool.releaseAtActivePos(pos);
  }

  private handleEnemyLeak(e: EnemyEntity, pos: number, onLeak: (enemy: EnemyEntity) => void): void {
    onLeak(e);
    if (this.events.hasListeners('enemyLeaked')) {
      this.events.emit('enemyLeaked', {
        enemyType: e.type,
        livesLost: e.livesCost,
        x: e.x,
        y: e.y,
        z: e.z,
      });
    }
    this.pool.releaseAtActivePos(pos);
  }

  private applyPass1SpeedMod(
    e: EnemyEntity,
    dt: number,
    totalBlockers: number,
    stunMul: number,
    effectiveSpeed: number,
  ): number {
    const ability = ENEMY_DEFS[e.type].ability;
    if (ability?.kind === 'momentum') {
      const interrupted = totalBlockers > 0 || stunMul === 0 || e.slowRatio > 0;
      e.abilityTimer = interrupted ? 0 : Math.min(ability.runUpSec, e.abilityTimer + dt);
      return effectiveSpeed * (1 + (ability.speedBonus * e.abilityTimer) / ability.runUpSec);
    }
    if (ability?.kind === 'draft') {
      return effectiveSpeed * (1 + (ability.speedBonus * e.abilityTimer) / ability.coastSec);
    }
    if (ability?.kind === 'pack' && e.enrageStacks > 0) {
      e.enrageTimer = Math.max(0, e.enrageTimer - dt);
      if (e.enrageTimer === 0) e.enrageStacks = 0;
      else return effectiveSpeed * (1 + ability.speedBonus * e.enrageStacks);
    }
    return effectiveSpeed;
  }

  private stepMovementPass(
    dt: number,
    onLeak: (enemy: EnemyEntity) => void,
    onKill: (enemy: EnemyEntity) => void,
    currentHpScale: number,
  ): void {
    const pool = this.pool;
    const items = pool.items;
    const spatialHash = this.spatialHash;
    const groundPaths = this.groundPaths;
    const groundPath = this.groundPath;
    const flightPath = this.flightPath;
    const pass2Actors = this.pass2Actors;
    let pass2Count = 0;

    let pos = 0;
    while (pos < pool.getActiveCount()) {
      const idx = pool.getActiveIndex(pos);
      const e = items[idx];
      const p1 = e.pass1Kind;

      // Eclipse Sovereign: eclipse / split thresholds (a split frees this slot for the halves).
      if (p1 === PASS1_SOVEREIGN && this.updateSovereign(e, pos, currentHpScale)) continue;
      // Chapter six: mirages fade / coils crumble without a kill; the Dune Wyrm's molt.
      if (this.sunspire.linking || e.type === 'dune_wyrm') {
        if (this.sunspire.beforeMove(e, pos, currentHpScale)) continue;
      }

      if (e.hp <= 0) {
        this.handleEnemyDeath(e, pos, onKill);
        continue;
      }

      e.prevX = e.x;
      e.prevY = e.y;
      e.prevZ = e.z;
      e.prevYaw = e.yaw;

      if (e.hitFlashTimer > 0) {
        const nf = e.hitFlashTimer - dt;
        e.hitFlashTimer = nf > 0 ? nf : 0;
      }
      if (e.slowTimer > 0) {
        const ns = e.slowTimer - dt;
        if (ns <= 0) {
          e.slowTimer = 0;
          e.slowRatio = 0;
        } else {
          e.slowTimer = ns;
        }
      }
      if (e.armorBreakTimer > 0) {
        const na = e.armorBreakTimer - dt;
        if (na <= 0) {
          e.armorBreakTimer = 0;
          e.armor = e.baseArmor;
        } else {
          e.armorBreakTimer = na;
        }
      }
      if (e.markTimer > 0) {
        const nm = e.markTimer - dt;
        if (nm <= 0) {
          e.markTimer = 0;
          e.markVuln = 0;
        } else {
          e.markTimer = nm;
        }
      }

      let stunMul = 1;
      if (e.stunTimer > 0) {
        const nst = e.stunTimer - dt;
        e.stunTimer = nst > 0 ? nst : 0;
        stunMul = 0;
      }

      if (e.frozenTimer > 0) {
        const nfr = e.frozenTimer - dt;
        e.frozenTimer = nfr > 0 ? nfr : 0;
      }

      // A Frost Lantern freeze holds the dive / blink clock; a stun (Shield Bash) only blocks the jump or
      // dive itself, which then waits for the stun to end (updateBurrow / updateBlink).
      if (p1 === PASS1_BURROWER && e.frozenTimer <= 0) {
        this.updateBurrow(e, dt);
      }

      const burrowMul = e.burrowed ? BURROW_SPEED_MUL : 1;
      let channelMul = 1;
      if (e.channelTimer > 0) {
        const nc = e.channelTimer - dt;
        e.channelTimer = nc > 0 ? nc : 0;
        channelMul = 0;
      }
      let effectiveSpeed = e.speed * (1 - e.slowRatio) * burrowMul * channelMul * stunMul;
      const totalBlockers = e.blockers + e.heroBlockers;
      if (p1 >= PASS1_MOMENTUM && p1 <= PASS1_PACK) {
        effectiveSpeed = this.applyPass1SpeedMod(e, dt, totalBlockers, stunMul, effectiveSpeed);
      }
      if (totalBlockers > 0) {
        // Held by barracks soldiers or a melee hero: stopped, or slowed while short of holdCost.
        const holdFactor = 1 - totalBlockers / e.holdCost;
        effectiveSpeed *= holdFactor > 0 ? holdFactor : 0;
      }
      const stepDist = effectiveSpeed * dt;
      const prevDist = e.dist;
      e.dist += stepDist;
      if (e.linkUid > 0) {
        this.sunspire.clampMove(e, prevDist);
        if (this.sunspire.afterMove(e, pos, dt)) continue;
      }
      e.walkPhase += stepDist * 3.4;

      if (p1 === PASS1_BLINKER && e.frozenTimer <= 0) {
        this.updateBlink(e, dt);
      }

      if (e.dist >= e.totalDist) {
        this.handleEnemyLeak(e, pos, onLeak);
        continue;
      }

      const path = e.flying ? flightPath : (groundPaths[e.lane] ?? groundPath);
      path.sampleEntityPose(e, e);

      if (!e.burrowed) {
        // Burrowed enemies stay out of the hash: no targeting, splash, chains, meteors or heals.
        spatialHash.insertEnemy(e);
      }
      if (e.pass2Kind !== PASS2_NONE) {
        pass2Actors[pass2Count++] = e.poolIndex;
      }
      pos++;
    }
    this.pass2Count = pass2Count;
  }

  private stepAbilitiesPass(
    dt: number,
    towers: readonly TowerEntity[] | undefined,
    currentHpScale: number,
  ): void {
    const items = this.pool.items;
    const actors = this.pass2Actors;
    const count = this.pass2Count;
    for (let i = 0; i < count; i++) {
      const actor = items[actors[i]];
      if (!actor.active || actor.hp <= 0 || actor.frozenTimer > 0) continue;

      switch (actor.pass2Kind) {
        case PASS2_REFRAIN: {
          const ability = ENEMY_DEFS[actor.type].ability;
          if (ability?.kind === 'refrain') {
            this.updateRefrain(actor, dt, ability);
          }
          break;
        }
        case PASS2_DRAFT: {
          const ability = ENEMY_DEFS[actor.type].ability;
          if (ability?.kind === 'draft') {
            actor.abilityTimer = this.hasDraftLeader(actor, ability)
              ? ability.coastSec
              : Math.max(0, actor.abilityTimer - dt);
          }
          break;
        }
        case PASS2_GUARD: {
          const ability = ENEMY_DEFS[actor.type].ability;
          if (ability?.kind === 'guard') {
            this.updateGuardShield(actor, dt, ability);
          }
          break;
        }
        case PASS2_GLACIER: {
          const ability = ENEMY_DEFS[actor.type].ability;
          if (ability?.kind === 'glacier') {
            this.updateGlacierWarden(actor, towers, currentHpScale, ability);
          }
          break;
        }
        case PASS2_VEIL: {
          const ability = ENEMY_DEFS[actor.type].ability;
          if (ability?.kind === 'veil') {
            this.updateVeil(actor, dt, towers, ability);
          }
          break;
        }
        case PASS2_MIRAGE:
          this.sunspire.updateMirage(actor, dt);
          break;
        case PASS2_HEALER:
          this.updateHealerAura(actor, dt);
          break;
        case PASS2_WARDEN:
          this.updateWardenPulse(actor, dt);
          break;
        case PASS2_HEXER:
          this.updateHex(actor, dt, towers);
          break;
        case PASS2_TEMPEST:
          this.updateTempest(actor, dt, towers, currentHpScale);
          break;
        case PASS2_BOSS:
          this.updateBossAbilities(actor, dt, towers, currentHpScale);
          break;
      }
    }
  }

  /** Every moth samples the completed movement pass, independent of its pool slot. */
  private hasDraftLeader(
    moth: EnemyEntity,
    ability: { readonly reach: number; readonly spacing: number },
  ): boolean {
    const reach = ability.reach;
    const spacing = ability.spacing;
    const cands = ensureHealCandidates(this.spatialHash.capacity);
    const qb = this.spatialHash.queryBuf;
    qb[0] = moth.x;
    qb[1] = moth.z;
    qb[2] = reach;
    const count = this.spatialHash.queryIntoFromBuf(cands);
    for (let k = 0; k < count; k++) {
      const other = this.pool.items[cands[k]];
      if (other.type !== moth.type) continue;
      // All moths use the same flight path. Arc length excludes a leader on a distant switchback.
      const gap = other.dist - moth.dist;
      if (gap >= spacing && gap <= reach) return true;
    }
    return false;
  }

  private updateRefrain(
    piper: EnemyEntity,
    dt: number,
    ability: { readonly interval: number; readonly channelSec: number; readonly radius: number },
  ): void {
    if (piper.stunTimer > 0 || piper.channelTimer > 0) return;
    if (piper.abilityTimer > 0) {
      const next = piper.abilityTimer - dt;
      if (next <= 0) {
        piper.abilityTimer = 0;
        piper.channelTimer = ability.channelSec;
      } else {
        piper.abilityTimer = next;
      }
      return;
    }
    // The last note sounds only after the full stationary channel.
    const radius = ability.radius;
    const cands = ensureHealCandidates(this.spatialHash.capacity);
    const qb = this.spatialHash.queryBuf;
    qb[0] = piper.x;
    qb[1] = piper.z;
    qb[2] = radius;
    const count = this.spatialHash.queryIntoFromBuf(cands);
    const rSq = radius * radius;
    for (let k = 0; k < count; k++) {
      const ally = this.pool.items[cands[k]];
      if (ally.flying || ally.slowTimer <= 0) continue;
      const dx = ally.x - piper.x;
      const dz = ally.z - piper.z;
      if (dx * dx + dz * dz > rSq) continue;
      ally.slowTimer = 0;
      ally.slowRatio = 0;
    }
    piper.abilityTimer = ability.interval;
  }

  /**
   * Tempest Colossus phases. Phase 1 (≤ 66% HP): stops to channel a Stormwall — a barrier on
   * itself and on allies around it. Phase 2 (≤ 33% HP): enrages (faster), summons a mite swarm
   * behind it and thunderclaps every few seconds, jamming the two nearest towers.
   */
  private updateTempest(
    boss: EnemyEntity,
    dt: number,
    towers: readonly TowerEntity[] | undefined,
    currentHpScale: number,
  ): void {
    const def = ENEMY_DEFS.tempest;
    const radius = TEMPEST_STORMWALL_RADIUS;

    if (boss.bossPhase === 0 && boss.hp <= boss.maxHp * TEMPEST_T1) {
      boss.bossPhase = 1;
      boss.channelTimer = def.stormwallChannelSec ?? 1.3;
      const selfShield = Math.round(boss.maxHp * (def.stormwallSelfFrac ?? 0.2));
      boss.shield = Math.max(boss.shield, selfShield);
      boss.shieldMax = Math.max(boss.shieldMax, boss.shield);
      const cands = ensureHealCandidates(this.spatialHash.capacity);
      const candCount = this.spatialHash.queryInto(boss.x, boss.z, radius, cands);
      const rSq = radius * radius;
      for (let k = 0; k < candCount; k++) {
        const ally = this.pool.items[cands[k]];
        if (!ally.active || ally.hp <= 0 || ally === boss) continue;
        const dx = ally.x - boss.x;
        const dz = ally.z - boss.z;
        if (dx * dx + dz * dz > rSq) continue;
        const amount = Math.round(ally.maxHp * (def.stormwallAllyFrac ?? 0.6));
        if (ally.shield < amount) {
          ally.shield = amount;
          ally.shieldMax = amount;
        }
      }
      this.events.emit('bossPhase', {
        enemyId: boss.uid,
        enemyType: boss.type,
        phase: 1,
        x: boss.x,
        y: boss.y + 0.2,
        z: boss.z,
        radius,
      });
    }

    if (boss.bossPhase === 1 && boss.hp <= boss.maxHp * TEMPEST_T2) {
      boss.bossPhase = 2;
      boss.speed *= def.enrageSpeedMul ?? 1.35;
      boss.channelTimer = 0;
      boss.abilityTimer = 1.2;
      const miteDef = ENEMY_DEFS.mite;
      const miteHp = Math.max(1, Math.round(miteDef.maxHp * currentHpScale));
      const count = def.enrageSummonCount ?? 6;
      let spawned = 0;
      for (let k = 0; k < count; k++) {
        const miteDist = Math.max(0, boss.dist - 0.9 - k * 0.32);
        const miteReward = this.scaleReward(1);
        const mite = this.initEnemyAt(
          'mite',
          boss.lane,
          miteDist,
          miteHp,
          miteDef.speed,
          miteReward,
          miteDef.livesCost,
          1,
          false,
        );
        if (mite) {
          this.spatialHash.insertEnemy(mite);
          spawned++;
        } else {
          this.enqueueDeferredSpawn(
            'mite',
            boss.lane,
            miteDist,
            miteHp,
            miteDef.speed,
            miteReward,
            miteDef.livesCost,
            1,
            false,
            false,
            false,
            false,
            0,
          );
        }
      }
      this.events.emit('bossPhase', {
        enemyId: boss.uid,
        enemyType: boss.type,
        phase: 2,
        x: boss.x,
        y: boss.y + 0.2,
        z: boss.z,
        radius: def.jamRadius ?? 7.6,
      });
      if (spawned > 0) {
        this.events.emit('bossSummon', {
          x: boss.x,
          y: boss.y + 0.8,
          z: boss.z,
          count: spawned,
        });
      }
    }

    if (boss.bossPhase === 2 && towers && towers.length > 0) {
      boss.abilityTimer -= dt;
      if (boss.abilityTimer <= 0) {
        const jamRadius = def.jamRadius ?? 7.6;
        const stunnedCount = this.applyBossPulse(boss, towers, jamRadius);
        if (stunnedCount > 0) {
          boss.abilityTimer = def.jamInterval ?? 6;
          if (this.events.hasListeners('bossPulse')) {
            const stunnedTowerIds =
              stunnedCount === 2 ? [_bossPulseOut.id1, _bossPulseOut.id2] : [_bossPulseOut.id1];
            this.events.emit('bossPulse', {
              x: boss.x,
              y: boss.y + 0.45,
              z: boss.z,
              radius: jamRadius,
              stunnedTowerIds,
            });
          }
        } else {
          boss.abilityTimer = BOSS_PULSE_RETRY_INTERVAL;
        }
      }
    }
  }

  /**
   * Sledge Warden: `abilityTimer` counts seconds without damage (applyDamage resets it); after
   * `regenSec` the shield pool refreezes to full in one step.
   */
  private updateGuardShield(
    e: EnemyEntity,
    dt: number,
    ability: { readonly shieldFrac: number; readonly regenSec: number },
  ): void {
    e.abilityTimer += dt;
    if (e.abilityTimer < ability.regenSec) return;
    const full = this.guardShieldOf(e.maxHp, ability.shieldFrac);
    if (e.shield >= full) return;
    e.shield = full;
    e.shieldMax = Math.max(e.shieldMax, full);
    if (this.events.hasListeners('guardShieldRestored')) {
      this.events.emit('guardShieldRestored', {
        enemyId: e.uid,
        x: e.x,
        y: e.y + e.height * 0.6,
        z: e.z,
      });
    }
  }

  /**
   * Glacier Warden (chapter-four boss). Each HP threshold (66 %, 33 %) is one phase step on the
   * shared `bossPhase` counter: it freezes the nearest tower (a tower stun of `freezeSec`, plus
   * `frostLockTimer` for the ice block) and wakes `summonCount` Rime Beetles behind itself.
   * Selling / upgrading a frozen tower stays possible; Overcharge thaws it like any stun.
   */
  private updateGlacierWarden(
    boss: EnemyEntity,
    towers: readonly TowerEntity[] | undefined,
    currentHpScale: number,
    ability: { readonly thresholds: readonly [number, number]; readonly freezeSec: number; readonly summonCount: number },
  ): void {
    const next = boss.bossPhase;
    if (next >= ability.thresholds.length) return;
    if (boss.hp > boss.maxHp * ability.thresholds[next]) return;
    boss.bossPhase = next + 1;

    let frozen: TowerEntity | null = null;
    if (towers && towers.length > 0) {
      frozen = this.nearestUnstunnedTower(boss, towers, Infinity);
      if (frozen) {
        frozen.stunTimer = Math.max(frozen.stunTimer, ability.freezeSec);
        frozen.frostLockTimer = Math.max(frozen.frostLockTimer ?? 0, ability.freezeSec);
      }
    }

    this.events.emit('bossPhase', {
      enemyId: boss.uid,
      enemyType: boss.type,
      phase: boss.bossPhase,
      x: boss.x,
      y: boss.y + 0.2,
      z: boss.z,
      radius: GLACIER_PHASE_RADIUS,
    });
    if (frozen) {
      this.events.emit('towerFrozen', {
        enemyId: boss.uid,
        towerId: frozen.id,
        x: boss.x,
        y: boss.y + boss.height,
        z: boss.z,
        towerX: frozen.x,
        towerZ: frozen.z,
        duration: ability.freezeSec,
      });
    }

    const beetle = ENEMY_DEFS.rimebeetle;
    const hp = Math.max(1, Math.round(beetle.maxHp * currentHpScale));
    let spawned = 0;
    for (let k = 0; k < ability.summonCount; k++) {
      const childDist = Math.max(0, boss.dist - GLACIER_SUMMON_BACK - k * GLACIER_SUMMON_STEP);
      const childReward = this.scaleReward(GLACIER_SUMMON_REWARD);
      const child = this.initEnemyAt(
        'rimebeetle',
        boss.lane,
        childDist,
        hp,
        beetle.speed,
        childReward,
        beetle.livesCost,
        1,
        false,
      );
      if (child) {
        this.spatialHash.insertEnemy(child);
        spawned++;
      } else {
        this.enqueueDeferredSpawn(
          'rimebeetle',
          boss.lane,
          childDist,
          hp,
          beetle.speed,
          childReward,
          beetle.livesCost,
          1,
          false,
          false,
          false,
          false,
          0,
        );
      }
    }
    if (spawned > 0) {
      this.events.emit('bossSummon', {
        x: boss.x,
        y: boss.y + 0.8,
        z: boss.z,
        count: spawned,
      });
    }
  }

  /** Dusk Hound died (not a leak): remember where, the pack enrages after the movement pass. */
  private notePackDeath(e: EnemyEntity): void {
    let slot = _packDeaths[_packDeathCount];
    if (!slot) {
      slot = { x: 0, y: 0, z: 0 };
      _packDeaths.push(slot);
    }
    slot.x = e.x;
    slot.y = e.y;
    slot.z = e.z;
    _packDeathCount++;
  }

  /**
   * Dusk Hound pack enrage: every hound still alive within `radius` of a hound that died this tick
   * gains one stack (at most `maxStacks`) and its enrage timer restarts at `enrageSec`.
   */
  private applyPackEnrage(): void {
    const ability = ENEMY_DEFS.duskhound.ability;
    if (ability?.kind !== 'pack') return;
    const rSq = ability.radius * ability.radius;
    const cands = ensureHealCandidates(this.spatialHash.capacity);
    for (let d = 0; d < _packDeathCount; d++) {
      const at = _packDeaths[d];
      const candCount = this.spatialHash.queryInto(at.x, at.z, ability.radius, cands);
      let count = 0;
      for (let k = 0; k < candCount; k++) {
        const mate = this.pool.items[cands[k]];
        if (!mate.active || mate.hp <= 0 || mate.type !== 'duskhound') continue;
        const dx = mate.x - at.x;
        const dz = mate.z - at.z;
        if (dx * dx + dz * dz > rSq) continue;
        mate.enrageStacks = Math.min(ability.maxStacks, mate.enrageStacks + 1);
        mate.enrageTimer = ability.enrageSec;
        count++;
      }
      if (count > 0) {
        this.events.emit('packEnrage', { x: at.x, y: at.y + 0.5, z: at.z, radius: ability.radius, count });
      }
    }
    _packDeathCount = 0;
  }

  /**
   * Veilcaster: every `interval` s it veils the nearest firing tower within `reach` that is not
   * veiled already (veils never stack): that tower's attack range is cut for `veilSec`. A stunned
   * caster holds its cast; with nothing in reach it retries shortly.
   */
  private updateVeil(
    e: EnemyEntity,
    dt: number,
    towers: readonly TowerEntity[] | undefined,
    ability: { readonly reach: number; readonly interval: number; readonly veilSec: number; readonly rangeCut: number },
  ): void {
    if (e.stunTimer > 0) return;
    e.abilityTimer -= dt;
    if (e.abilityTimer > 0 || !towers) return;
    let best: TowerEntity | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      if ((t.veilTimer ?? 0) > 0) continue;
      const role = TOWER_DEFS[t.type].role;
      if (role === 'barracks' || role === 'support') continue;
      const d = Math.hypot(t.x - e.x, t.z - e.z);
      if (d > ability.reach) continue;
      if (d < bestDist || (d === bestDist && best !== null && t.id < best.id)) {
        best = t;
        bestDist = d;
      }
    }
    if (!best) {
      e.abilityTimer = VEIL_RETRY_INTERVAL;
      return;
    }
    best.veilTimer = ability.veilSec;
    e.abilityTimer = ability.interval;
    this.events.emit('towerVeiled', {
      enemyId: e.uid,
      towerId: best.id,
      x: e.x,
      y: e.y + e.height,
      z: e.z,
      towerX: best.x,
      towerZ: best.z,
      duration: ability.veilSec,
      rangeCut: ability.rangeCut,
    });
  }

  /**
   * Eclipse Sovereign (the final boss), checked at the start of its movement step:
   * - phase 1 at `eclipseAt`: the eclipse (every firing tower loses `eclipseCut` of its attack
   *   range for `eclipseSec`, the renderer darkens the screen);
   * - phase 2 at `splitAt`: it splits into two Shadow Halves and summons Dusk Hounds.
   * A hit that drops it through both thresholds plays both in one tick (eclipse first). Even a hit
   * that would kill it outright makes it split (halves of at least 1 HP): the fight only ends when
   * both halves fall. Returns true when the Sovereign split (its pool slot is free now).
   */
  private updateSovereign(e: EnemyEntity, pos: number, currentHpScale: number): boolean {
    const ability = ENEMY_DEFS.eclipse_sovereign.ability;
    if (ability?.kind !== 'sovereign' || e.bossPhase >= 2) return false;
    if (e.bossPhase === 0 && e.hp <= e.maxHp * ability.eclipseAt) {
      e.bossPhase = 1;
      this.eclipseTimer = Math.max(this.eclipseTimer, ability.eclipseSec);
      this.eclipseDuration = Math.max(this.eclipseDuration, ability.eclipseSec);
      this.eclipseCut = ability.eclipseCut;
      this.events.emit('bossPhase', {
        enemyId: e.uid,
        enemyType: e.type,
        phase: 1,
        x: e.x,
        y: e.y + 0.2,
        z: e.z,
        radius: SOVEREIGN_PHASE_RADIUS,
      });
      this.events.emit('eclipse', {
        enemyId: e.uid,
        x: e.x,
        y: e.y + e.height,
        z: e.z,
        duration: ability.eclipseSec,
        rangeCut: ability.eclipseCut,
      });
    }
    if (e.hp > e.maxHp * ability.splitAt) return false;

    _sovereign.uid = e.uid;
    _sovereign.lane = e.lane;
    _sovereign.dist = e.dist;
    _sovereign.x = e.x;
    _sovereign.y = e.y;
    _sovereign.z = e.z;
    _sovereign.hp = e.hp;
    _sovereign.speed = e.speed;
    _sovereign.reward = e.reward;
    _sovereign.elite = e.elite;
    // Free the slot first so a full pool still fits the halves.
    this.pool.releaseAtActivePos(pos);

    const shade = ENEMY_DEFS.eclipse_shade;
    const halfHp = Math.max(1, Math.round(Math.max(1, _sovereign.hp) * ability.splitHpFrac));
    const halfSpeed = _sovereign.speed * (shade.speed / ENEMY_DEFS.eclipse_sovereign.speed);
    const halfReward = Math.round(_sovereign.reward / 2);
    this.events.emit('bossPhase', {
      enemyId: _sovereign.uid,
      enemyType: 'eclipse_sovereign',
      phase: 2,
      x: _sovereign.x,
      y: _sovereign.y + 0.2,
      z: _sovereign.z,
      radius: SOVEREIGN_PHASE_RADIUS,
    });
    let halves = 0;
    for (let k = 0; k < 2; k++) {
      const halfDist = Math.max(0, _sovereign.dist - k * SHADE_STEP);
      const half = this.initEnemyAt(
        'eclipse_shade',
        _sovereign.lane,
        halfDist,
        halfHp,
        halfSpeed,
        halfReward,
        shade.livesCost,
        1,
        false,
        true,
      );
      if (!half) {
        this.enqueueDeferredSpawn(
          'eclipse_shade',
          _sovereign.lane,
          halfDist,
          halfHp,
          halfSpeed,
          halfReward,
          shade.livesCost,
          1,
          false,
          true,
          _sovereign.elite,
          false,
          2,
        );
        continue;
      }
      half.bossPhase = 2;
      if (_sovereign.elite) {
        half.elite = true;
        half.armor += ELITE_MODIFIERS.armorBonus;
        half.baseArmor = half.armor;
      }
      halves++;
    }
    this.events.emit('sovereignSplit', {
      parentUid: _sovereign.uid,
      x: _sovereign.x,
      y: _sovereign.y + 0.4,
      z: _sovereign.z,
      count: halves,
      halfHp,
    });

    const hound = ENEMY_DEFS.duskhound;
    const houndHp = Math.max(1, Math.round(hound.maxHp * currentHpScale));
    let summoned = 0;
    for (let k = 0; k < ability.summonCount; k++) {
      const pupDist = Math.max(0, _sovereign.dist - SOVEREIGN_SUMMON_BACK - k * SOVEREIGN_SUMMON_STEP);
      const pupReward = this.scaleReward(SOVEREIGN_SUMMON_REWARD);
      const pup = this.initEnemyAt(
        'duskhound',
        _sovereign.lane,
        pupDist,
        houndHp,
        hound.speed,
        pupReward,
        hound.livesCost,
        1,
        false,
      );
      if (pup) {
        summoned++;
      } else {
        this.enqueueDeferredSpawn(
          'duskhound',
          _sovereign.lane,
          pupDist,
          houndHp,
          hound.speed,
          pupReward,
          hound.livesCost,
          1,
          false,
          false,
          false,
          false,
          0,
        );
      }
    }
    if (summoned > 0) {
      this.events.emit('bossSummon', {
        x: _sovereign.x,
        y: _sovereign.y + 0.8,
        z: _sovereign.z,
        count: summoned,
      });
    }
    return true;
  }

  /**
   * Gloam Hexer: when an un-hexed tower stands within reach it stops and channels (telegraph), then
   * stuns the locked tower — or, if that tower was sold / is out of reach, the nearest other one.
   * Killing the hexer mid-channel cancels the hex.
   */
  private updateHex(e: EnemyEntity, dt: number, towers: readonly TowerEntity[] | undefined): void {
    const def = ENEMY_DEFS.hexer;
    const radius = this.hexRadius;
    if (e.hexTargetId >= 0) {
      if (e.channelTimer > 0) return;
      let target: TowerEntity | null = null;
      if (towers) {
        for (let i = 0; i < towers.length; i++) {
          if (towers[i].id === e.hexTargetId) {
            target = towers[i];
            break;
          }
        }
      }
      e.hexTargetId = -1;
      e.abilityTimer = def.hexInterval ?? 5.5;
      if (!target || Math.hypot(target.x - e.x, target.z - e.z) > radius * HEX_LEASH) {
        target = towers ? this.nearestUnstunnedTower(e, towers, radius) : null;
      }
      if (!target) {
        e.abilityTimer = HEX_RETRY_INTERVAL;
        return;
      }
      const duration = def.hexStunSec ?? 2.4;
      target.stunTimer = Math.max(target.stunTimer, duration);
      this.events.emit('towerHexed', {
        enemyId: e.uid,
        towerId: target.id,
        x: e.x,
        y: e.y + e.height,
        z: e.z,
        towerX: target.x,
        towerZ: target.z,
        duration,
      });
      return;
    }
    e.abilityTimer -= dt;
    if (e.abilityTimer > 0 || !towers) return;
    const target = this.nearestUnstunnedTower(e, towers, radius);
    if (!target) {
      e.abilityTimer = HEX_RETRY_INTERVAL;
      return;
    }
    e.hexTargetId = target.id;
    e.channelTimer = def.hexChannelSec ?? 0.7;
    this.events.emit('hexCharge', {
      enemyId: e.uid,
      towerId: target.id,
      x: e.x,
      y: e.y + e.height,
      z: e.z,
      towerX: target.x,
      towerZ: target.z,
    });
  }

  private nearestUnstunnedTower(
    e: EnemyEntity,
    towers: readonly TowerEntity[],
    radius: number,
  ): TowerEntity | null {
    let best: TowerEntity | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      if (t.stunTimer > 0) continue;
      const d = Math.hypot(t.x - e.x, t.z - e.z);
      if (d > radius) continue;
      if (d < bestDist || (d === bestDist && best !== null && t.id < best.id)) {
        best = t;
        bestDist = d;
      }
    }
    return best;
  }

  /** Burrower phase machine: surfaced (abilityTimer counts down) ⇄ burrowed. */
  private updateBurrow(e: EnemyEntity, dt: number): void {
    const def = ENEMY_DEFS.burrower;
    const surfaceLimit = e.totalDist - BURROW_GOAL_MARGIN;
    e.abilityTimer -= dt;
    // Never reach the sanctuary underground (e.g. a dive started while slowed, then the slow ended).
    const forceSurface = e.burrowed && e.dist >= surfaceLimit;
    if (e.abilityTimer > 0 && !forceSurface) return;
    // A stunned foe can't start a dive: it waits, charged, and dives the moment the stun ends.
    if (!e.burrowed && e.stunTimer > 0) {
      e.abilityTimer = 0;
      return;
    }
    if (!e.burrowed) {
      // Only dive if the whole dive (at full underground speed) ends before the surface limit.
      const diveSec = def.burrowDiveSec ?? 1.6;
      const diveReach = e.speed * (def.burrowSpeedMul ?? 1.6) * diveSec;
      if (e.dist + diveReach > surfaceLimit) {
        e.abilityTimer = 0.5;
        return;
      }
    }
    if (forceSurface) e.abilityTimer = 0;
    e.burrowed = !e.burrowed;
    e.abilityTimer += e.burrowed ? (def.burrowDiveSec ?? 1.6) : (def.burrowSurfaceSec ?? 2.8);
    if (e.burrowed) {
      // Barriers don't survive the dig.
      e.shield = 0;
    }
    this.events.emit('enemyBurrow', {
      enemyId: e.uid,
      burrowed: e.burrowed,
      x: e.x,
      y: e.y,
      z: e.z,
    });
  }

  /** Blinker: charge (slowed by chill) then teleport forward along the path. */
  private updateBlink(e: EnemyEntity, dt: number): void {
    const def = ENEMY_DEFS.blinker;
    e.abilityTimer -= dt * (1 - e.slowRatio);
    if (e.abilityTimer > 0) return;
    // A stunned Blinker can't jump: the charge waits and fires the moment the stun ends.
    if (e.stunTimer > 0) {
      e.abilityTimer = 0;
      return;
    }
    e.abilityTimer += def.blinkInterval ?? 3.4;
    const target = Math.min(e.totalDist - BLINK_GOAL_MARGIN, e.dist + (def.blinkDistance ?? 4.5));
    if (target <= e.dist + 0.25) return;
    const path = this.getPath(e.flying, e.lane);
    path.sample(e.dist, _blinkFrom);
    e.dist = target;
    path.sample(e.dist, _sampleVec);
    // Teleports must not interpolate across the gap in the renderer.
    e.prevX = _sampleVec.x;
    e.prevY = _sampleVec.y;
    e.prevZ = _sampleVec.z;
    this.events.emit('enemyBlink', {
      enemyId: e.uid,
      fromX: _blinkFrom.x,
      fromY: _blinkFrom.y,
      fromZ: _blinkFrom.z,
      toX: _sampleVec.x,
      toY: _sampleVec.y,
      toZ: _sampleVec.z,
    });
  }

  /** Aegis Warden: periodically tops up a shield on nearby allies (never itself or other wardens). */
  private updateWardenPulse(warden: EnemyEntity, dt: number): void {
    warden.abilityTimer -= dt;
    if (warden.abilityTimer > 0) return;
    warden.abilityTimer += WARDEN_INTERVAL;
    const shieldAmount = Math.max(1, Math.round(WARDEN_SHIELD * this.hpScaleOf(warden)));
    const cands = ensureHealCandidates(this.spatialHash.capacity);
    const qb = this.spatialHash.queryBuf;
    qb[0] = warden.x;
    qb[1] = warden.z;
    qb[2] = WARDEN_RADIUS;
    const candCount = this.spatialHash.queryIntoFromBuf(cands);
    let shielded = 0;
    for (let k = 0; k < candCount; k++) {
      const ally = this.pool.items[cands[k]];
      if (!ally.active || ally.hp <= 0 || ally === warden || ally.type === 'warden') continue;
      const dx = ally.x - warden.x;
      const dz = ally.z - warden.z;
      if (dx * dx + dz * dz > WARDEN_RADIUS_SQ) continue;
      if (ally.shield < shieldAmount) {
        ally.shield = shieldAmount;
        ally.shieldMax = shieldAmount;
        shielded++;
      }
    }
    if (shielded > 0 && this.events.hasListeners('wardPulse')) {
      this.events.emit('wardPulse', {
        x: warden.x,
        y: warden.y + 0.12,
        z: warden.z,
        radius: WARDEN_RADIUS,
        shieldedCount: shielded,
      });
    }
  }

  private updateHealerAura(healer: EnemyEntity, dt: number): void {
    healer.healTimer -= dt;
    if (healer.healTimer <= 0) {
      healer.healTimer += HEALER_INTERVAL;
      const cands = ensureHealCandidates(this.spatialHash.capacity);
      const qb = this.spatialHash.queryBuf;
      qb[0] = healer.x;
      qb[1] = healer.z;
      qb[2] = HEALER_RADIUS;
      const candCount = this.spatialHash.queryIntoFromBuf(cands);
      let healedAny = false;
      for (let k = 0; k < candCount; k++) {
        const ally = this.pool.items[cands[k]];
        if (!ally.active || ally.hp >= ally.maxHp) continue;
        const dx = ally.x - healer.x;
        const dz = ally.z - healer.z;
        if (dx * dx + dz * dz <= HEALER_RADIUS_SQ) {
          ally.hp = Math.min(ally.maxHp, ally.hp + HEALER_AMOUNT);
          healedAny = true;
        }
      }
      if (healedAny && this.events.hasListeners('healerPulse')) {
        this.events.emit('healerPulse', {
          x: healer.x,
          y: healer.y + 0.12,
          z: healer.z,
          radius: HEALER_RADIUS,
        });
      }
    }
  }

  private updateBossAbilities(
    boss: EnemyEntity,
    dt: number,
    towers: readonly TowerEntity[] | undefined,
    currentHpScale: number,
  ): void {
    if (!boss.bossSummonedEscorts && boss.hp <= boss.maxHp * 0.5) {
      boss.bossSummonedEscorts = true;
      const runnerDef = ENEMY_DEFS.runner;
      const escortMaxHp = Math.max(1, Math.round(runnerDef.maxHp * (currentHpScale * 0.75)));
      const offsets = [0.8, 1.5];
      let spawnedCount = 0;
      for (let k = 0; k < offsets.length; k++) {
        const escortDist = Math.max(0, boss.dist - offsets[k]);
        const escortReward = this.scaleReward(2);
        const escort = this.initEnemyAt(
          'runner',
          boss.lane,
          escortDist,
          escortMaxHp,
          runnerDef.speed,
          escortReward,
          runnerDef.livesCost,
          1,
          false,
        );
        if (escort) {
          this.spatialHash.insertEnemy(escort);
          spawnedCount++;
        } else {
          this.enqueueDeferredSpawn(
            'runner',
            boss.lane,
            escortDist,
            escortMaxHp,
            runnerDef.speed,
            escortReward,
            runnerDef.livesCost,
            1,
            false,
            false,
            false,
            false,
            0,
          );
        }
      }
      if (spawnedCount > 0) {
        this.events.emit('bossSummon', {
          x: boss.x,
          y: boss.y + 0.8,
          z: boss.z,
          count: spawnedCount,
        });
      }
    }

    if (towers && towers.length > 0) {
      boss.bossPulseTimer -= dt;
      if (boss.bossPulseTimer <= 0) {
        const stunnedCount = this.applyBossPulse(boss, towers, BOSS_PULSE_RADIUS);
        if (stunnedCount > 0) {
          boss.bossPulseTimer = BOSS_PULSE_INTERVAL;
          if (this.events.hasListeners('bossPulse')) {
            const stunnedTowerIds =
              stunnedCount === 2 ? [_bossPulseOut.id1, _bossPulseOut.id2] : [_bossPulseOut.id1];
            this.events.emit('bossPulse', {
              x: boss.x,
              y: boss.y + 0.45,
              z: boss.z,
              radius: BOSS_PULSE_RADIUS,
              stunnedTowerIds,
            });
          }
        } else {
          boss.bossPulseTimer = BOSS_PULSE_RETRY_INTERVAL;
        }
      }
    }
  }

  private applyBossPulse(
    boss: EnemyEntity,
    towers: readonly TowerEntity[],
    pulseRadius: number,
  ): number {
    let best1: TowerEntity | null = null;
    let best1Stunned = false;
    let best1Dist = Infinity;
    let best2: TowerEntity | null = null;
    let best2Stunned = false;
    let best2Dist = Infinity;

    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      const dist = Math.hypot(t.x - boss.x, t.z - boss.z);
      if (dist > pulseRadius) continue;

      const stunned = t.stunTimer > 0;
      const betterThan1 =
        best1 === null ||
        (stunned !== best1Stunned
          ? !stunned
          : dist < best1Dist || (dist === best1Dist && t.id < best1.id));

      if (betterThan1) {
        best2 = best1;
        best2Stunned = best1Stunned;
        best2Dist = best1Dist;
        best1 = t;
        best1Stunned = stunned;
        best1Dist = dist;
      } else {
        const betterThan2 =
          best2 === null ||
          (stunned !== best2Stunned
            ? !stunned
            : dist < best2Dist || (dist === best2Dist && t.id < best2.id));
        if (betterThan2) {
          best2 = t;
          best2Stunned = stunned;
          best2Dist = dist;
        }
      }
    }

    let count = 0;
    if (best1) {
      best1.stunTimer = BOSS_STUN_DURATION;
      _bossPulseOut.id1 = best1.id;
      count = 1;
    }
    if (best2) {
      best2.stunTimer = BOSS_STUN_DURATION;
      _bossPulseOut.id2 = best2.id;
      count = 2;
    }
    _bossPulseOut.count = count;
    return count;
  }
}

const DEFAULT_APPLY_DAMAGE = EnemySystem.prototype.applyDamage;
