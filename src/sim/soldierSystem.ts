import { ITEMS } from '../data/market.ts';
import type { EventBus } from '../core/eventBus.ts';
import type { ObjectPool } from '../core/pool.ts';
import type { TowerType, Vec3 } from '../core/types.ts';
import { ENEMY_DEFS } from '../data/enemies.ts';
import { ENEMY_MELEE, SOLDIER_FORMATION, SOLDIER_RULES } from '../data/soldiers.ts';
import { getTowerTierStats, type TowerTierStats } from '../data/towers.ts';
import type { EnemyEntity, TowerEntity } from './entities.ts';
import type { EnemySystem } from './enemySystem.ts';
import type { CompiledPath, PathPoseOut } from './path.ts';
import type { SpatialHashGrid } from './spatialHash.ts';

/**
 * dead     — waiting in the barracks for the respawn timer
 * walking  — on the way to its post (fresh spawn, new rally point, or back from a fight)
 * idle     — standing at its post (regenerates)
 * engaging — closing in on a claimed enemy (does not block yet)
 * fighting — in melee contact: blocks the enemy and trades blows
 */
export type SoldierState = 'dead' | 'walking' | 'idle' | 'engaging' | 'fighting';

export interface SoldierEntity {
  readonly id: number;
  readonly towerId: number;
  /** Formation slot (0 = first soldier of the squad). */
  readonly slot: number;
  state: SoldierState;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  /** Facing, atan2(dx, dz) like enemies and towers. */
  yaw: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
  attackTimer: number;
  /** Seconds since the last enemy strike (regeneration waits for SOLDIER_RULES.regenDelay). */
  sinceHurt: number;
  hitFlashTimer: number;
  /** Claimed enemy (pool index + uid; pool slots are reused), -1 / 0 when none. */
  targetPoolIndex: number;
  targetUid: number;
  /** Maximum enemies this soldier can hold in melee at once (1 in all shipped barracks tiers). */
  holdCap: number;
  /** Extra-held enemy pool indices & uids when `holdCap > 1` (empty when `holdCap === 1`). */
  readonly extraHoldPoolIndices: number[];
  readonly extraHoldUids: number[];
  /** Render-facing only: the next blow was announced (`meleeSwing`); never read by the rules. */
  swingArmed: boolean;
  /** Temporary armor bonus granted by hero abilities/auras this tick (Bran Rally / Sela Shell Ward). */
  bonusArmor: number;
  /** Temporary melee damage multiplier granted by hero abilities this tick (Bran Rally). */
  damageMul: number;
}

export interface BarracksState {
  readonly towerId: number;
  readonly x: number;
  readonly z: number;
  rallyX: number;
  rallyZ: number;
  /** Road direction at the rally point (atan2(dx, dz) toward the goal), orients the formation. */
  rallyYaw: number;
  /** Formation posts, one per soldier slot. */
  readonly postX: number[];
  readonly postZ: number[];
  readonly squad: SoldierEntity[];
  /** Current tier stats of the barracks (soldier HP, damage, armor, respawn). */
  stats: TowerTierStats;
  remainingSeconds?: number;
}

/** A road point picked for a rally flag. */
export interface RoadPoint {
  x: number;
  z: number;
  yaw: number;
}

const _v: Vec3 = { x: 0, y: 0, z: 0 };
const _spreadPose: PathPoseOut = { x: 0, y: 0, z: 0, yaw: 0 };
const _rallyRoadPt: RoadPoint = { x: 0, z: 0, yaw: 0 };

/** Golden-ratio conjugate: spreads consecutive integer uids evenly across [-1, 1] with zero RNG. */
const GOLDEN_CONJUGATE = 0.6180339887498949;
/** Max path distance gap (world units) between consecutive blocked foes in the same road queue. */
export const BLOCK_CLUSTER_GAP = 1.8;
/** Path spacing (world units) behind the front blocked foe per queue slot (0.30 u = 15 px at 50 px/u). */
export const BLOCK_QUEUE_SPACING = 0.30;
/** Half-width of lateral spread across the road (world units; 0.36 u = ±18 px inside a ~58 px road). */
export const BLOCK_LATERAL_MAX = 0.36;
/** Exponential smoothing rate (1/s) so blocked foes glide into and out of their queue slots. */
const BLOCK_EASE_RATE = 14;

/** Deterministic lateral road offset in [-halfWidth, +halfWidth], stable for an enemy's lifetime. */
export function blockedLateralOffset(uid: number, halfWidth = BLOCK_LATERAL_MAX): number {
  const u = (((uid * GOLDEN_CONJUGATE) % 1) + 1) % 1;
  return (u * 2 - 1) * halfWidth;
}

/** Every soldier of the squad is dead (a closure-free loop: this runs per tick per banner). */
function squadAllDead(squad: readonly SoldierEntity[]): boolean {
  for (let i = 0; i < squad.length; i++) if (squad[i].state !== 'dead') return false;
  return true;
}

/** Samples `path` at `dist`, extrapolating backward along the start tangent when `dist < 0`. */
function samplePathWithBackoff(path: CompiledPath, dist: number, out: Vec3): number {
  if (dist >= 0) return path.sample(dist, out);
  const yaw = path.sample(0, out);
  out.x += Math.sin(yaw) * dist;
  out.z += Math.cos(yaw) * dist;
  return yaw;
}

/**
 * Barracks soldiers (deterministic, fixed-step, no RNG). Runs after enemy movement each tick:
 *
 * 1. Respawn, regenerate, and drop engagements that became invalid (target dead or recycled,
 *    flying, burrowed, trampling, or dragged / blinked beyond the leash around the rally point).
 * 2. Free soldiers claim enemies that come within `engageRadius` of the rally point: first those
 *    that still need holding (fewer soldiers than their `holdCost`), nearest-to-goal first; when
 *    every enemy in reach is held, spare soldiers gang up (up to `maxPerEnemy`).
 * 3. Soldiers walk to their post or to contact range; in contact they fight.
 * 4. Fighting soldiers swing (beacon aura + Overcharge speed them up); held enemies strike back
 *    (`ENEMY_MELEE`); a soldier at 0 HP falls and respawns at the barracks after the tier's timer.
 *    A jammed barracks (hexer hex, boss pulse) pauses its respawn timers; soldiers already in the
 *    field keep fighting.
 * 5. `enemy.blockers` is rewritten every tick this system runs (a lease: anything that removes
 *    soldiers can never leave an enemy frozen), and the enemy movement consumes it next tick.
 *
 * Costs nothing on islands without a barracks: `update` returns before touching any enemy.
 */
export class SoldierSystem {
  readonly soldiers: SoldierEntity[] = [];
  readonly barracks: BarracksState[] = [];
  private nextSoldierId = 1;
  private nextBannerId = -1;
  /** Blockers may still be set on some enemy: run the clear pass even with no soldiers left. */
  private dirty = false;
  /** True while `update()` is executing (guards mid-tick re-entrant unblock emissions). */
  private inUpdate = false;
  /** Set when `clearCombatState` runs inside `update()` so the remaining tick steps abort cleanly. */
  private abortedStep = false;
  /** Enemies held at the end of the last update (QA / renderer). */
  blockedCount = 0;
  /** Per tower type attack-rate multiplier (Workshop / run modifiers); missing = 1. */
  towerRateMul: Readonly<Partial<Record<TowerType, number>>> = {};
  private cachedRateMulRef: Readonly<Partial<Record<TowerType, number>>> | null = null;
  private cachedBarracksRateMul = 1;
  private readonly barracksStatsRef: (TowerTierStats | null)[] = [];
  private readonly barracksRate: number[] = [];
  private readonly barracksDamage: number[] = [];
  private readonly barracksCleave: number[] = [];
  /** Optional hero-hold check wired by `HeroSystem` so mid-`HeroSystem.update` barracks releases see co-holds. */
  isHeroHoldingEnemy: ((poolIndex: number, uid: number) => boolean) | null = null;
  private readonly claims: Int16Array;
  private readonly wasBlocked: Uint8Array;
  private readonly primary: Int32Array;
  /** Render-facing only: a held enemy's next blow was announced (`meleeSwing`). */
  private readonly enemyArmed: Uint8Array;
  /** Per-pool-slot blocked queue spread state (world-unit offset from pure path sample). */
  private readonly spreadUid: Int32Array;
  private readonly spreadOffX: Float64Array;
  private readonly spreadOffZ: Float64Array;
  private readonly wantOffX: Float64Array;
  private readonly wantOffZ: Float64Array;
  private readonly isBlockedSlot: Uint8Array;
  private readonly activeSpreadSlots: Int32Array;
  private readonly inActiveSpread: Uint8Array;
  private activeSpreadCount = 0;
  private readonly blockedList: Int32Array;
  private blockedListLen = 0;
  private readonly prevBlocked: Int32Array;
  private readonly prevBlockedUid: Int32Array;
  private prevBlockedLen = 0;
  private stepBarracksIds = new Int32Array(32);
  private readonly sweepSoldiers: SoldierEntity[] = [];
  private readonly candidates: Int32Array;
  private readonly engageList: Int32Array;
  private engageListLen = 0;
  private readonly spreadOrder: Int32Array;
  private readonly extraHoldOrder: Int32Array;

  private readonly pool: ObjectPool<EnemyEntity>;
  private readonly spatialHash: SpatialHashGrid;
  private readonly enemySystem: EnemySystem;
  private readonly events: EventBus;

  constructor(pool: ObjectPool<EnemyEntity>, spatialHash: SpatialHashGrid, enemySystem: EnemySystem, events: EventBus) {
    this.pool = pool;
    this.spatialHash = spatialHash;
    this.enemySystem = enemySystem;
    this.events = events;
    const n = pool.items.length;
    this.claims = new Int16Array(n);
    this.wasBlocked = new Uint8Array(n);
    this.primary = new Int32Array(n).fill(-1);
    this.enemyArmed = new Uint8Array(n);
    this.spreadUid = new Int32Array(n);
    this.spreadOffX = new Float64Array(n);
    this.spreadOffZ = new Float64Array(n);
    this.wantOffX = new Float64Array(n);
    this.wantOffZ = new Float64Array(n);
    this.isBlockedSlot = new Uint8Array(n);
    this.activeSpreadSlots = new Int32Array(Math.max(64, n));
    this.inActiveSpread = new Uint8Array(n);
    const cap = Math.max(64, n);
    this.blockedList = new Int32Array(cap);
    this.prevBlocked = new Int32Array(cap);
    this.prevBlockedUid = new Int32Array(cap);
    this.candidates = new Int32Array(cap);
    this.engageList = new Int32Array(cap);
    this.spreadOrder = new Int32Array(cap);
    this.extraHoldOrder = new Int32Array(cap);
  }

  getBarracks(towerId: number): BarracksState | null {
    for (let i = 0; i < this.barracks.length; i++) {
      if (this.barracks[i].towerId === towerId) return this.barracks[i];
    }
    return null;
  }

  private getSoldierById(id: number): SoldierEntity | null {
    if (id < 0) return null;
    for (let i = 0; i < this.soldiers.length; i++) {
      if (this.soldiers[i].id === id) return this.soldiers[i];
    }
    return null;
  }

  /**
   * Nearest road point (any ground lane) to (wantX, wantZ) among those within `range` of the
   * barracks at (cx, cz). False when no road passes within range.
   */
  findRoadPoint(cx: number, cz: number, range: number, wantX: number, wantZ: number, out: RoadPoint): boolean {
    const step = SOLDIER_RULES.rallySampleStep;
    const rSq = range * range;
    let best = Infinity;
    let found = false;
    for (let lane = 0; lane < this.enemySystem.groundLaneCount; lane++) {
      const path = this.enemySystem.getPath(false, lane);
      const n = Math.ceil(path.totalLength / step);
      for (let i = 0; i <= n; i++) {
        const d = Math.min(path.totalLength, i * step);
        const yaw = path.sample(d, _v);
        const dx = _v.x - cx;
        const dz = _v.z - cz;
        if (dx * dx + dz * dz > rSq) continue;
        const wx = _v.x - wantX;
        const wz = _v.z - wantZ;
        const dSq = wx * wx + wz * wz;
        if (dSq < best - 1e-9) {
          best = dSq;
          out.x = _v.x;
          out.z = _v.z;
          out.yaw = yaw;
          found = true;
        }
      }
    }
    return found;
  }

  /** True when a barracks at (x, z) with this rally range would reach the road. */
  hasRoadInRange(x: number, z: number, range: number): boolean {
    return this.findRoadPoint(x, z, range, x, z, _rallyRoadPt);
  }

  /** New barracks: rally on the nearest road point, squad steps out of the gate. */
  addBarracks(tower: TowerEntity): BarracksState | null {
    const stats = getTowerTierStats(tower.type, tower.tier);
    if (!this.findRoadPoint(tower.x, tower.z, stats.range, tower.x, tower.z, _rallyRoadPt)) return null;
    return this.createSquad(tower.id, tower.x, tower.z, _rallyRoadPt, stats);
  }

  spawnCloudguard(road: RoadPoint, wave = 1): void {
    const base = getTowerTierStats('barracks', 1);
    const cg = ITEMS.cloudguard;
    const w = Number.isFinite(wave) ? Math.max(1, Math.floor(wave)) : 1;
    const scale = 1 + (w - 1) * cg.waveScale;
    const soldierHp = Math.round(cg.soldierHp * scale);
    const soldierDamage = Math.round(cg.soldierDamage * scale);
    const stats = {
      ...base,
      damage: soldierDamage,
      soldierCount: cg.soldiers,
      soldierHp,
      soldierDamage,
      soldierArmor: cg.soldierArmor,
      soldierHoldCap: cg.soldierHoldCap,
    } as TowerTierStats;
    this.createSquad(this.nextBannerId--, road.x, road.z, road, stats, cg.seconds);
  }

  private createSquad(towerId: number, x: number, z: number, road: RoadPoint, stats: TowerTierStats, remainingSeconds?: number): BarracksState {
    const b: BarracksState = {
      towerId, x, z, remainingSeconds,
      rallyX: road.x,
      rallyZ: road.z,
      rallyYaw: road.yaw,
      postX: [],
      postZ: [],
      squad: [],
      stats,
    };
    this.barracks.push(b);
    this.layoutPosts(b, stats.soldierCount ?? 0);
    this.events.emit('rallyMoved', { towerId: b.towerId, x: b.rallyX, z: b.rallyZ });
    for (let slot = 0; slot < (stats.soldierCount ?? 0); slot++) this.createSoldier(b, slot, stats);
    return b;
  }

  /**
   * Player order: move the rally point (clamped to the barracks range and onto the road). The
   * squad lets go of its fights and walks to the new posts. False if the barracks is unknown.
   */
  setRally(tower: TowerEntity, x: number, z: number, onCommitted?: () => void): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    const b = this.getBarracks(tower.id);
    if (!b) return false;
    const stats = b.stats;
    const effRange = stats.range * (1 + tower.auraRange + (tower.heroRangeBonus ?? 0));
    if (!this.findRoadPoint(b.x, b.z, effRange, x, z, _rallyRoadPt)) return false;
    const rx = _rallyRoadPt.x;
    const rz = _rallyRoadPt.z;
    const ryaw = _rallyRoadPt.yaw;
    onCommitted?.();
    b.rallyX = rx;
    b.rallyZ = rz;
    b.rallyYaw = ryaw;
    this.layoutPosts(b, stats.soldierCount ?? b.squad.length);
    for (let i = 0; i < b.squad.length; i++) {
      const s = b.squad[i];
      if (s.state === 'dead') continue;
      this.release(s, true);
      s.state = 'walking';
    }
    this.events.emit('rallyMoved', { towerId: b.towerId, x: b.rallyX, z: b.rallyZ });
    return true;
  }

  private static resolveSoldierHoldCap(stats: TowerTierStats): number {
    const raw = (stats as { soldierHoldCap?: unknown }).soldierHoldCap;
    return typeof raw === 'number' && Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1;
  }

  /**
   * Upgrade: every soldier is refreshed to the new tier (full HP; fallen ones step out at once),
   * new slots are filled (or excess slots retired on elite specializations), and the rally point
   * stays unless the new range shrank below its current distance.
   */
  onUpgrade(tower: TowerEntity): void {
    const b = this.getBarracks(tower.id);
    if (!b) return;
    const stats = getTowerTierStats(tower.type, tower.tier);
    b.stats = stats;
    const effRange = stats.range * (1 + tower.auraRange + (tower.heroRangeBonus ?? 0));
    const rallyDistSq = (b.rallyX - b.x) ** 2 + (b.rallyZ - b.z) ** 2;
    let rallyReclamped = false;
    if (
      rallyDistSq > effRange * effRange + 1e-9 &&
      this.findRoadPoint(b.x, b.z, effRange, b.rallyX, b.rallyZ, _rallyRoadPt)
    ) {
      b.rallyX = _rallyRoadPt.x;
      b.rallyZ = _rallyRoadPt.z;
      b.rallyYaw = _rallyRoadPt.yaw;
      rallyReclamped = true;
    }
    const count = Math.max(0, stats.soldierCount ?? b.squad.length);
    while (b.squad.length > count) {
      const removed = b.squad.pop()!;
      const si = this.soldiers.indexOf(removed);
      if (si !== -1) this.soldiers.splice(si, 1);
      if (removed.state !== 'dead') {
        this.release(removed, true);
        removed.state = 'dead';
        removed.swingArmed = false;
        this.events.emit('soldierRemoved', {
          soldierId: removed.id,
          towerId: b.towerId,
          x: removed.x,
          z: removed.z,
        });
      }
      this.dirty = true;
    }
    this.layoutPosts(b, count);
    const holdCap = SoldierSystem.resolveSoldierHoldCap(stats);
    for (let i = 0; i < b.squad.length; i++) {
      const s = b.squad[i];
      s.maxHp = stats.soldierHp ?? s.maxHp;
      s.hp = s.maxHp;
      s.holdCap = holdCap;
      while (s.extraHoldPoolIndices.length > Math.max(0, holdCap - 1)) {
        const ep = s.extraHoldPoolIndices.pop()!;
        const eu = s.extraHoldUids.pop()!;
        this.decrementEnemyHold(ep, eu, true);
      }
      if (s.state === 'dead') {
        this.respawn(b, s);
      } else if (rallyReclamped) {
        this.release(s, true);
        s.state = 'walking';
      } else if (s.state === 'idle') {
        s.state = 'walking';
      }
    }
    for (let slot = b.squad.length; slot < count; slot++) this.createSoldier(b, slot, stats);
    if (rallyReclamped) {
      this.events.emit('rallyMoved', { towerId: b.towerId, x: b.rallyX, z: b.rallyZ });
    }
  }

  /** Sell: the squad leaves the field (held enemies are released immediately). */
  removeBarracks(towerId: number): void {
    const bi = this.barracks.findIndex((b) => b.towerId === towerId);
    if (bi === -1) return;
    const b = this.barracks[bi];
    const squadCopy = b.squad.slice();
    b.squad.length = 0;
    this.barracks.splice(bi, 1);
    for (let i = this.soldiers.length - 1; i >= 0; i--) {
      if (this.soldiers[i].towerId === towerId) this.soldiers.splice(i, 1);
    }
    for (let i = 0; i < squadCopy.length; i++) {
      const s = squadCopy[i];
      if (s.state !== 'dead') {
        this.release(s, true);
        s.state = 'dead';
        s.swingArmed = false;
        this.events.emit('soldierRemoved', { soldierId: s.id, towerId, x: s.x, z: s.z });
      }
    }
    this.dirty = true;
  }

  /** True when `e` is currently held by soldiers (including pending pre-recount holds inside `update()`). */
  isHoldingEnemy(poolIndex: number, uid: number): boolean {
    if (poolIndex < 0 || poolIndex >= this.pool.items.length) return false;
    const e = this.pool.items[poolIndex];
    if (!e.active || e.uid !== uid) return false;
    if (e.blockers > 0) return true;
    if (this.inUpdate) {
      for (let k = 0; k < this.prevBlockedLen; k++) {
        if (this.prevBlocked[k] === poolIndex && this.prevBlockedUid[k] === uid) return true;
      }
    }
    return false;
  }

  private heldByHero(e: EnemyEntity): boolean {
    if (e.heroBlockers > 0) return true;
    return this.isHeroHoldingEnemy ? this.isHeroHoldingEnemy(e.poolIndex, e.uid) : false;
  }

  /** Releases active soldier claims and blocked-spread offsets when waves end, skip, or reset. */
  clearCombatState(emitUnblock = true): void {
    if (this.inUpdate) {
      this.abortedStep = true;
    }
    for (let i = 0; i < this.pool.getActiveCount(); i++) {
      const e = this.pool.items[this.pool.getActiveIndex(i)];
      if (e.blockers > 0) {
        e.blockers = 0;
        if (emitUnblock && !this.heldByHero(e) && this.consumeBlockedTracking(e)) {
          this.emitBlock('enemyUnblocked', e);
        }
      }
    }
    if (this.inUpdate) {
      for (let k = 0; k < this.prevBlockedLen; k++) {
        const uid = this.prevBlockedUid[k];
        if (uid < 0) continue;
        this.prevBlockedUid[k] = -1;
        const e = this.pool.items[this.prevBlocked[k]];
        e.blockers = 0;
        if (emitUnblock && e.active && e.uid === uid && !this.heldByHero(e)) {
          this.emitBlock('enemyUnblocked', e);
        }
      }
    }
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      s.targetPoolIndex = -1;
      s.targetUid = 0;
      s.extraHoldPoolIndices.length = 0;
      s.extraHoldUids.length = 0;
      s.swingArmed = false;
      if (s.state === 'engaging' || s.state === 'fighting') s.state = 'walking';
    }
    for (let i = this.barracks.length - 1; i >= 0; i--) {
      if (this.barracks[i].remainingSeconds !== undefined) this.removeBarracks(this.barracks[i].towerId);
    }
    this.claims.fill(0);
    this.wasBlocked.fill(0);
    this.primary.fill(-1);
    this.enemyArmed.fill(0);
    this.spreadUid.fill(0);
    this.spreadOffX.fill(0);
    this.spreadOffZ.fill(0);
    this.wantOffX.fill(0);
    this.wantOffZ.fill(0);
    this.isBlockedSlot.fill(0);
    this.inActiveSpread.fill(0);
    this.activeSpreadCount = 0;
    this.blockedListLen = 0;
    this.prevBlockedLen = 0;
    this.blockedCount = 0;
    this.dirty = false;
  }

  /** Full post-run cleanup (`SimWorld.dispose`). */
  clearAll(): void {
    this.clearCombatState(false);
    this.soldiers.length = 0;
    this.barracks.length = 0;
    this.barracksStatsRef.length = 0;
  }

  private layoutPosts(b: BarracksState, count: number): void {
    const form = SOLDIER_FORMATION[Math.min(count, SOLDIER_FORMATION.length - 1)] ?? [];
    const ax = Math.sin(b.rallyYaw);
    const az = Math.cos(b.rallyYaw);
    // Across the road: the along vector turned 90°.
    const nx = az;
    const nz = -ax;
    b.postX.length = 0;
    b.postZ.length = 0;
    for (let slot = 0; slot < count; slot++) {
      const f = form[slot] ?? [0, 0];
      b.postX.push(b.rallyX + ax * f[0] + nx * f[1]);
      b.postZ.push(b.rallyZ + az * f[0] + nz * f[1]);
    }
  }

  private createSoldier(b: BarracksState, slot: number, stats: TowerTierStats): SoldierEntity {
    const s: SoldierEntity = {
      id: this.nextSoldierId++,
      towerId: b.towerId,
      slot,
      state: 'dead',
      x: b.x,
      z: b.z,
      prevX: b.x,
      prevZ: b.z,
      yaw: 0,
      hp: stats.soldierHp ?? 1,
      maxHp: stats.soldierHp ?? 1,
      respawnTimer: 0,
      attackTimer: 0,
      sinceHurt: 99,
      hitFlashTimer: 0,
      targetPoolIndex: -1,
      targetUid: 0,
      holdCap: SoldierSystem.resolveSoldierHoldCap(stats),
      extraHoldPoolIndices: [],
      extraHoldUids: [],
      swingArmed: false,
      bonusArmor: 0,
      damageMul: 1,
    };
    b.squad.push(s);
    this.soldiers.push(s);
    this.respawn(b, s);
    return s;
  }

  private respawn(b: BarracksState, s: SoldierEntity): void {
    s.state = 'walking';
    s.hp = s.maxHp;
    s.x = s.prevX = b.x;
    s.z = s.prevZ = b.z;
    s.respawnTimer = 0;
    s.attackTimer = 0;
    s.sinceHurt = 99;
    s.hitFlashTimer = 0;
    s.targetPoolIndex = -1;
    s.targetUid = 0;
    s.extraHoldPoolIndices.length = 0;
    s.extraHoldUids.length = 0;
    s.swingArmed = false;
    s.bonusArmor = 0;
    s.damageMul = 1;
    this.events.emit('soldierSpawned', { soldierId: s.id, towerId: b.towerId, x: s.x, z: s.z });
  }

  /**
   * Marks `e` as already unblocked in `prevBlocked` when inside `update()`.
   * Returns whether `'enemyBlocked'` had already been emitted for `e` (always true outside `update()`).
   */
  private consumeBlockedTracking(e: EnemyEntity): boolean {
    if (!this.inUpdate) return true;
    let found = false;
    for (let k = 0; k < this.prevBlockedLen; k++) {
      if (this.prevBlocked[k] === e.poolIndex && this.prevBlockedUid[k] === e.uid) {
        this.prevBlockedUid[k] = -1;
        found = true;
      }
    }
    return found;
  }

  private decrementEnemyHold(poolIndex: number, uid: number, emitNow: boolean): void {
    if (poolIndex < 0 || poolIndex >= this.pool.items.length) return;
    const e = this.pool.items[poolIndex];
    if (e.active && e.uid === uid && e.blockers > 0) {
      e.blockers--;
      if (emitNow && e.blockers === 0) {
        this.blockedCount = Math.max(0, this.blockedCount - 1);
        if (!this.heldByHero(e) && this.consumeBlockedTracking(e)) {
          this.emitBlock('enemyUnblocked', e);
        }
      }
    }
  }

  /**
   * Drops the soldier's claim. With `now`, a hold it provided ends immediately (orders / sell);
   * otherwise the next update's recount takes care of it.
   */
  private release(s: SoldierEntity, now: boolean): void {
    if (now && s.state === 'fighting') {
      if (s.targetPoolIndex >= 0) {
        this.decrementEnemyHold(s.targetPoolIndex, s.targetUid, true);
      }
      for (let k = 0; k < s.extraHoldPoolIndices.length; k++) {
        this.decrementEnemyHold(s.extraHoldPoolIndices[k], s.extraHoldUids[k], true);
      }
    }
    s.targetPoolIndex = -1;
    s.targetUid = 0;
    s.extraHoldPoolIndices.length = 0;
    s.extraHoldUids.length = 0;
  }

  private emitBlock(kind: 'enemyBlocked' | 'enemyUnblocked', e: EnemyEntity): void {
    if (this.events.hasListeners(kind)) {
      this.events.emit(kind, { enemyId: e.uid, enemyType: e.type, x: e.x, y: e.y, z: e.z });
    }
  }

  /** Can soldiers hold this enemy right now? */
  isHoldable(e: EnemyEntity): boolean {
    if (!e.active || e.hp <= 0 || e.flying || e.burrowed) return false;
    const m = ENEMY_MELEE[e.type];
    if (m.block !== 'block') return false;
    return m.trampleFromPhase === undefined || e.bossPhase < m.trampleFromPhase;
  }

  /** True when fighting soldier `s` is currently holding `e` (as primary target or extra hold). */
  private isSoldierHolding(s: SoldierEntity, e: EnemyEntity): boolean {
    if (s.state !== 'fighting') return false;
    if (s.targetPoolIndex === e.poolIndex && s.targetUid === e.uid) return true;
    for (let k = 0; k < s.extraHoldPoolIndices.length; k++) {
      if (s.extraHoldPoolIndices[k] === e.poolIndex && s.extraHoldUids[k] === e.uid) return true;
    }
    return false;
  }

  private target(s: SoldierEntity): EnemyEntity | null {
    if (s.targetPoolIndex < 0) return null;
    const e = this.pool.items[s.targetPoolIndex];
    return e.active && e.uid === s.targetUid ? e : null;
  }

  private findTower(towers: readonly TowerEntity[], id: number): TowerEntity | null {
    for (let i = 0; i < towers.length; i++) if (towers[i].id === id) return towers[i];
    return null;
  }

  update(dt: number, towers: readonly TowerEntity[], fireRateMultiplier = 1): void {
    if (this.soldiers.length === 0 && !this.dirty) return;
    for (let i = this.barracks.length - 1; i >= 0; i--) {
      const b = this.barracks[i];
      if (b.remainingSeconds === undefined) continue;
      b.remainingSeconds -= dt;
      if (b.remainingSeconds <= 1e-9 || squadAllDead(b.squad)) {
        this.removeBarracks(b.towerId);
      }
    }
    this.inUpdate = true;
    this.abortedStep = false;
    try {
      this.updateStep(dt, towers, fireRateMultiplier);
    } finally {
      this.inUpdate = false;
      this.abortedStep = false;
    }
  }

  private updateStep(dt: number, towers: readonly TowerEntity[], fireRateMultiplier: number): void {
    this.dirty = this.soldiers.length > 0;
    const pool = this.pool;
    const R = SOLDIER_RULES;

    // Snapshot last tick's holds, then rebuild them from scratch (lease).
    const prevBlocked = this.prevBlocked;
    const prevBlockedUid = this.prevBlockedUid;
    let prevBlockedLen = 0;
    const activeTotal = pool.getActiveCount();
    const poolItems = pool.items;
    for (let i = 0; i < activeTotal; i++) {
      const e = poolItems[pool.getActiveIndex(i)];
      if (e.blockers > 0) {
        prevBlocked[prevBlockedLen] = e.poolIndex;
        prevBlockedUid[prevBlockedLen] = e.uid;
        prevBlockedLen++;
        this.wasBlocked[e.poolIndex] = 1;
      }
      e.blockers = 0;
    }
    this.prevBlockedLen = prevBlockedLen;

    // 1. Timers, respawns, regeneration, engagement validation (snapshot barracks IDs for sellTower safety).
    const bCount1 = this.barracks.length;
    if (this.stepBarracksIds.length < bCount1) {
      this.stepBarracksIds = new Int32Array(Math.max(bCount1, this.stepBarracksIds.length * 2));
    }
    const stepBarracksIds = this.stepBarracksIds;
    for (let bi = 0; bi < bCount1; bi++) {
      stepBarracksIds[bi] = this.barracks[bi].towerId;
    }
    for (let bi = 0; bi < bCount1; bi++) {
      const b = this.getBarracks(stepBarracksIds[bi]);
      if (!b) continue;
      const tower = this.findTower(towers, b.towerId);
      const jammed = tower !== null && tower.stunTimer > 0;
      const aura =
        tower
          ? 1 +
            tower.auraRate +
            (tower.heroRateBonus ?? 0) +
            ((tower.overhaulTimer ?? 0) > 0 ? (tower.overhaulRateBonus ?? 0) : 0)
          : 1;
      for (let i = 0; i < b.squad.length; i++) {
        const s = b.squad[i];
        s.prevX = s.x;
        s.prevZ = s.z;
        if (s.hitFlashTimer > 0) s.hitFlashTimer = Math.max(0, s.hitFlashTimer - dt);
        if (s.state === 'dead') {
          if (!jammed && b.remainingSeconds === undefined) {
            s.respawnTimer -= dt * aura;
            if (s.respawnTimer <= 0) {
              this.respawn(b, s);
              if (this.abortedStep) return;
              if (b.squad.length === 0) break;
            }
          }
          continue;
        }
        s.sinceHurt += dt;
        if (s.state === 'engaging' || s.state === 'fighting') {
          const e = this.target(s);
          const ok =
            e !== null &&
            this.isHoldable(e) &&
            Math.hypot(e.x - b.rallyX, e.z - b.rallyZ) <= R.leashRadius;
          if (!ok) {
            this.release(s, false);
            s.state = 'walking';
          } else if (s.state === 'fighting' && s.extraHoldPoolIndices.length > 0) {
            let write = 0;
            for (let k = 0; k < s.extraHoldPoolIndices.length; k++) {
              const ep = s.extraHoldPoolIndices[k];
              const eu = s.extraHoldUids[k];
              const extra = pool.items[ep];
              const extraOk =
                extra !== undefined &&
                extra.active &&
                extra.uid === eu &&
                this.isHoldable(extra) &&
                Math.hypot(extra.x - b.rallyX, extra.z - b.rallyZ) <= R.leashRadius &&
                (extra === e ||
                  (extra.lane === e.lane &&
                    extra.dist <= e.dist + 0.35 &&
                    e.dist - extra.dist <= BLOCK_CLUSTER_GAP + 0.35));
              if (extraOk) {
                s.extraHoldPoolIndices[write] = ep;
                s.extraHoldUids[write] = eu;
                write++;
              }
            }
            s.extraHoldPoolIndices.length = write;
            s.extraHoldUids.length = write;
          }
        } else if (s.state === 'idle' && s.sinceHurt >= R.regenDelay && s.hp < s.maxHp) {
          s.hp = Math.min(s.maxHp, s.hp + s.maxHp * R.regenFrac * dt);
        }
        if (s.state !== 'engaging' && s.state !== 'fighting') {
          s.attackTimer = Math.max(0, s.attackTimer - dt);
        }
      }
    }

    // 2. Claims already held this tick (including active extra holds on elite multi-hold squads).
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      if ((s.state === 'engaging' || s.state === 'fighting') && s.targetPoolIndex >= 0) {
        this.claims[s.targetPoolIndex]++;
      }
      if (s.state === 'fighting') {
        for (let k = 0; k < s.extraHoldPoolIndices.length; k++) {
          const ep = s.extraHoldPoolIndices[k];
          const extra = pool.items[ep];
          if (extra && extra.active && extra.uid === s.extraHoldUids[k] && this.isHoldable(extra)) {
            this.claims[ep]++;
          }
        }
      }
    }

    // 3. Free soldiers claim enemies near their rally point; spare ones peel off to new arrivals.
    const candidates = this.candidates;
    const engageList = this.engageList;
    const qb = this.spatialHash.queryBuf;
    for (let bi = 0; bi < this.barracks.length; bi++) {
      const b = this.barracks[bi];
      let anyAlive = false;
      for (let i = 0; i < b.squad.length && !anyAlive; i++) anyAlive = b.squad[i].state !== 'dead';
      if (!anyAlive) continue;
      qb[0] = b.rallyX;
      qb[1] = b.rallyZ;
      qb[2] = R.engageRadius;
      const candCount = this.spatialHash.queryIntoFromBuf(candidates);
      let engageLen = 0;
      const rSq = R.engageRadius * R.engageRadius;
      for (let k = 0; k < candCount; k++) {
        const e = pool.items[candidates[k]];
        if (!this.isHoldable(e)) continue;
        const dx = e.x - b.rallyX;
        const dz = e.z - b.rallyZ;
        if (dx * dx + dz * dz > rSq) continue;
        engageList[engageLen++] = e.poolIndex;
      }
      this.engageListLen = engageLen;
      if (engageLen === 0) continue;
      for (let i = 0; i < b.squad.length; i++) {
        const s = b.squad[i];
        if (!this.isFree(b, s)) continue;
        const best = this.pickTarget(false);
        if (!best) break;
        this.claim(s, best);
      }
      // Soldiers ganging up on an enemy that is held without them switch to one nobody holds.
      // Soldiers still closing in go first; a soldier in contact only leaves if enough others
      // stay in contact to keep the hold. Last squad slot first, so the first soldiers keep fights.
      for (let pass = 0; pass < 2; pass++) {
        const want: SoldierState = pass === 0 ? 'engaging' : 'fighting';
        for (let i = b.squad.length - 1; i >= 0; i--) {
          const s = b.squad[i];
          if (s.state !== want) continue;
          const cur = this.target(s);
          if (!cur) continue;
          const hold = ENEMY_MELEE[cur.type].holdCost;
          const spareOnCur = this.spareExtraSlotsOnTarget(s, cur);
          if (want === 'engaging') {
            if (this.claims[cur.poolIndex] - 1 + spareOnCur < hold) continue;
          } else {
            const ownOnCur = this.holdUnitsOn(s, cur);
            const contactWithout = this.inContact(cur) - ownOnCur;
            if (this.claims[cur.poolIndex] - ownOnCur + spareOnCur < hold) continue;
            if (contactWithout + spareOnCur < hold) continue;
            const needy = this.pickTarget(true);
            if (!needy) break;
            const remainingSpare = Math.max(0, spareOnCur - Math.max(0, hold - contactWithout));
            if (!this.canPeelOffExtraHolds(s, cur, needy, remainingSpare)) continue;
            if (this.claims[cur.poolIndex] > 0) this.claims[cur.poolIndex]--;
            this.claim(s, needy);
            continue;
          }
          const needy = this.pickTarget(true);
          if (!needy) break;
          if (this.claims[cur.poolIndex] > 0) this.claims[cur.poolIndex]--;
          this.claim(s, needy);
        }
      }
    }
    this.claims.fill(0);

    // 4. Movement and contact.
    for (let bi = 0; bi < this.barracks.length; bi++) {
      const b = this.barracks[bi];
      for (let i = 0; i < b.squad.length; i++) {
        const s = b.squad[i];
        if (s.state === 'dead') continue;
        const e = s.state === 'engaging' || s.state === 'fighting' ? this.target(s) : null;
        if (e) {
          const contact = e.radius + R.radius;
          let dx = s.x - e.x;
          let dz = s.z - e.z;
          let d = Math.hypot(dx, dz);
          if (d < 1e-6) {
            dx = b.postX[s.slot] - e.x;
            dz = b.postZ[s.slot] - e.z;
            d = Math.hypot(dx, dz);
            if (d < 1e-6) {
              dx = 0;
              dz = -1;
              d = 1;
            }
          }
          this.moveToward(s, e.x + (dx / d) * contact, e.z + (dz / d) * contact, dt);
          const now = Math.hypot(s.x - e.x, s.z - e.z);
          s.yaw = Math.atan2(e.x - s.x, e.z - s.z);
          if (s.state === 'engaging' && now <= contact + 0.08) {
            s.state = 'fighting';
            if (s.attackTimer < 0.2) s.attackTimer = 0.2;
          } else if (s.state === 'fighting' && now > contact + R.contactSlack) {
            s.state = 'engaging';
            s.extraHoldPoolIndices.length = 0;
            s.extraHoldUids.length = 0;
          }
        } else {
          const px = b.postX[s.slot] ?? b.rallyX;
          const pz = b.postZ[s.slot] ?? b.rallyZ;
          const arrived = this.moveToward(s, px, pz, dt);
          if (arrived && s.state === 'walking') s.state = 'idle';
        }
      }
    }

    // 5. Soldier swings (snapshot barracks IDs so mid-swing sellTower never shifts iteration).
    if (this.cachedRateMulRef !== this.towerRateMul) {
      this.cachedRateMulRef = this.towerRateMul;
      this.cachedBarracksRateMul = this.towerRateMul.barracks ?? 1;
    }
    const rate = Math.max(0.01, fireRateMultiplier);
    const bCount5 = this.barracks.length;
    if (this.stepBarracksIds.length < bCount5) {
      this.stepBarracksIds = new Int32Array(Math.max(bCount5, this.stepBarracksIds.length * 2));
    }
    const stepBarracksIds5 = this.stepBarracksIds;
    for (let bi = 0; bi < bCount5; bi++) {
      const b = this.barracks[bi];
      stepBarracksIds5[bi] = b.towerId;
      if (this.barracksStatsRef[bi] !== b.stats) {
        const st = b.stats;
        this.barracksStatsRef[bi] = st;
        this.barracksRate[bi] = Math.max(0.01, st.soldierRate ?? 1);
        this.barracksDamage[bi] = st.soldierDamage ?? 0;
        this.barracksCleave[bi] = st.soldierCleave ?? 0;
      }
    }
    for (let bi = 0; bi < bCount5; bi++) {
      const wantId = stepBarracksIds5[bi];
      let b: BarracksState | null;
      let cacheIdx = -1;
      if (bi < this.barracks.length && this.barracks[bi].towerId === wantId) {
        b = this.barracks[bi];
        cacheIdx = bi;
      } else {
        b = this.getBarracks(wantId);
      }
      if (!b) continue;
      const tower = this.findTower(towers, b.towerId);
      if (!tower && b.remainingSeconds === undefined) continue;
      const swingRate =
        cacheIdx >= 0 && this.barracksStatsRef[cacheIdx] === b.stats
          ? this.barracksRate[cacheIdx]
          : Math.max(0.01, b.stats.soldierRate ?? 1);
      const soldierDmg =
        cacheIdx >= 0 && this.barracksStatsRef[cacheIdx] === b.stats
          ? this.barracksDamage[cacheIdx]
          : (b.stats.soldierDamage ?? 0);
      const soldierCleave =
        cacheIdx >= 0 && this.barracksStatsRef[cacheIdx] === b.stats
          ? this.barracksCleave[cacheIdx]
          : (b.stats.soldierCleave ?? 0);
      const towerMul = tower
        ? tower.type === 'barracks'
          ? this.cachedBarracksRateMul
          : (this.towerRateMul[tower.type] ?? 1)
        : 1;
      const rateMul =
        rate *
        towerMul *
        (1 +
          (tower?.auraRate ?? 0) +
          (tower?.heroRateBonus ?? 0) +
          ((tower?.overhaulTimer ?? 0) > 0 ? (tower?.overhaulRateBonus ?? 0) : 0));
      for (let i = 0; i < b.squad.length; i++) {
        const s = b.squad[i];
        if (s.state !== 'fighting') {
          s.swingArmed = false;
          continue;
        }
        const e = this.target(s);
        if (!e || e.hp <= 0) {
          s.swingArmed = false;
          continue;
        }
        s.attackTimer -= dt * rateMul;
        if (s.attackTimer <= 0) {
          s.attackTimer += 1 / swingRate;
          if (s.attackTimer <= 0) s.attackTimer = 1 / swingRate;
          s.swingArmed = false;
          const baseDmg = Math.round(soldierDmg * s.damageMul);
          this.strike(tower, s, e, baseDmg, false);
          if (this.abortedStep) return;
          if (s.state !== 'fighting') continue;
          if (soldierCleave > 0) {
            const other = this.cleaveTarget(e);
            if (other) {
              this.strike(tower, s, other, Math.round(baseDmg * soldierCleave), true);
              if (this.abortedStep) return;
              if (s.state !== 'fighting') continue;
            }
          }
        }
        // Announce the next blow (render timing only; the swing stays even if this blow killed).
        if (!s.swingArmed && s.state === 'fighting' && e.hp > 0) {
          s.swingArmed = true;
          if (this.events.hasListeners('meleeSwing')) {
            this.events.emit('meleeSwing', {
              attacker: 'soldier',
              attackerId: s.id,
              targetId: e.uid,
              impactIn: s.attackTimer / rateMul,
              sweep: false,
            });
            if (this.abortedStep) return;
          }
        }
      }
    }

    // 6. Holds: soldiers in contact with a living enemy (primary holds first, then multi-hold extras).
    const blockedList = this.blockedList;
    const sweepSoldiers = this.sweepSoldiers;
    this.blockedListLen = 0;
    let anyMultiHold = false;
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      if (s.extraHoldPoolIndices.length > 0) {
        s.extraHoldPoolIndices.length = 0;
        s.extraHoldUids.length = 0;
      }
      if (s.state !== 'fighting') continue;
      const e = this.target(s);
      if (!e || e.hp <= 0) continue;
      if (e.blockers === 0) {
        blockedList[this.blockedListLen++] = e.poolIndex;
        this.primary[e.poolIndex] = s.id;
      }
      e.blockers++;
      if (s.holdCap > 1) anyMultiHold = true;
    }
    if (anyMultiHold) {
      for (let i = 0; i < this.soldiers.length; i++) {
        const s = this.soldiers[i];
        if (s.state !== 'fighting' || s.holdCap <= 1) continue;
        const e = this.target(s);
        if (!e || e.hp <= 0) continue;
        this.applyExtraHolds(s, s.id, e);
      }
    }

    // 7. Held enemies strike back.
    for (let k = 0; k < this.blockedListLen; k++) {
      const e = pool.items[blockedList[k]];
      if (!e.active || e.hp <= 0 || e.blockers <= 0) continue;
      const m = ENEMY_MELEE[e.type];
      if (!this.wasBlocked[e.poolIndex]) {
        // Track in prevBlocked (even when co-held alongside a hero) so mid-tick hero move +
        // barracks sell/rally or counter-attack soldier death always reconciles enemyUnblocked 1-to-1.
        prevBlocked[this.prevBlockedLen] = e.poolIndex;
        prevBlockedUid[this.prevBlockedLen] = e.uid;
        this.prevBlockedLen++;
        if (e.heroBlockers === 0) {
          this.emitBlock('enemyBlocked', e);
          if (this.abortedStep) return;
          if (!e.active || e.hp <= 0 || e.blockers <= 0) continue;
        }
        if (e.meleeTimer <= 0) e.meleeTimer = 0.5 / Math.max(0.01, m.rate);
        this.enemyArmed[e.poolIndex] = 0;
      }
      if (m.rate <= 0 || m.damage <= 0) continue;
      // Chill slows the swing as much as the stride; stunned enemies cannot swing.
      const drain = e.stunTimer > 0 ? 0 : 1 - e.slowRatio;
      e.meleeTimer -= dt * drain;
      if (e.meleeTimer <= 0) {
        e.meleeTimer += 1 / m.rate;
        if (e.meleeTimer <= 0) e.meleeTimer = 1 / m.rate;
        this.enemyArmed[e.poolIndex] = 0;
        const scale = Math.sqrt(Math.max(0.01, e.maxHp / ENEMY_DEFS[e.type].maxHp));
        let first = this.getSoldierById(this.primary[e.poolIndex]);
        if (!first || !this.isSoldierHolding(first, e)) {
          first = null;
          for (let i = 0; i < this.soldiers.length; i++) {
            if (this.isSoldierHolding(this.soldiers[i], e)) {
              first = this.soldiers[i];
              break;
            }
          }
        }
        const fx = first ? first.x : e.x;
        const fz = first ? first.z : e.z;
        let struck = 0;
        let dealt = 0;
        let killed = false;
        if (m.sweep) {
          sweepSoldiers.length = 0;
          for (let i = 0; i < this.soldiers.length; i++) {
            const s = this.soldiers[i];
            if (this.isSoldierHolding(s, e)) {
              sweepSoldiers.push(s);
            }
          }
          for (let i = 0; i < sweepSoldiers.length; i++) {
            const s = sweepSoldiers[i];
            if (this.isSoldierHolding(s, e)) {
              const r = this.hurt(s, e, m.damage * scale);
              if (this.abortedStep) return;
              if (struck === 0) dealt = r;
              struck++;
              killed = killed || s.hp <= 0;
            }
          }
          sweepSoldiers.length = 0;
        } else if (first) {
          dealt = this.hurt(first, e, m.damage * scale);
          if (this.abortedStep) return;
          struck = 1;
          killed = first.hp <= 0;
        }
        if (struck > 0 && this.events.hasListeners('meleeHit')) {
          this.events.emit('meleeHit', {
            attacker: 'enemy',
            attackerId: e.uid,
            targetId: first ? first.id : -1,
            damage: dealt,
            x: e.x,
            z: e.z,
            targetX: fx,
            targetZ: fz,
            struck,
            cleave: false,
            sweep: m.sweep === true,
            killed,
          });
          if (this.abortedStep) return;
        }
      }
      // Announce the next blow while something still holds it (render timing only).
      let next = this.getSoldierById(this.primary[e.poolIndex]);
      if (!next || !this.isSoldierHolding(next, e)) {
        next = null;
        if (e.blockers > 0) {
          for (let i = 0; i < this.soldiers.length; i++) {
            const cand = this.soldiers[i];
            if (this.isSoldierHolding(cand, e)) {
              next = cand;
              break;
            }
          }
        }
      }
      if (!this.enemyArmed[e.poolIndex] && drain > 1e-6 && next) {
        this.enemyArmed[e.poolIndex] = 1;
        if (this.events.hasListeners('meleeSwing')) {
          this.events.emit('meleeSwing', {
            attacker: 'enemy',
            attackerId: e.uid,
            targetId: next.id,
            impactIn: e.meleeTimer / drain,
            sweep: m.sweep === true,
          });
          if (this.abortedStep) return;
        }
      }
    }
    for (let k = 0; k < this.blockedListLen; k++) this.primary[blockedList[k]] = -1;

    // 8. Holds that ended this tick.
    let held = 0;
    for (let k = 0; k < this.blockedListLen; k++) {
      if (pool.items[blockedList[k]].blockers > 0) held++;
    }
    this.blockedCount = held;
    for (let k = 0; k < this.prevBlockedLen; k++) {
      const slot = prevBlocked[k];
      const prevUid = prevBlockedUid[k];
      prevBlockedUid[k] = -1;
      this.wasBlocked[slot] = 0;
      const e = pool.items[slot];
      if (e.active && e.uid === prevUid && e.blockers === 0 && e.heroBlockers === 0) {
        this.emitBlock('enemyUnblocked', e);
        if (this.abortedStep) return;
      }
    }

    // 9. Deterministic spread for blocked / queued enemies along and across the road.
    const anyOffset = this.applyBlockedSpread(dt);
    this.dirty = this.soldiers.length > 0 || anyOffset;
  }

  /**
   * Optional multi-hold capacity on a single soldier (`holdCap > 1`; shipped barracks use 1):
   * first satisfies any remaining `holdCost` on `primary` (`golem`, `kilnback`, `boss`, `tempest`),
   * then holds additional ground enemies queued right behind `primary` on the same lane.
   */
  private applyExtraHolds(s: SoldierEntity, soldierId: number, primary: EnemyEntity): void {
    const maxExtra = s.holdCap - 1;
    if (maxExtra <= 0) return;
    let added = 0;
    const primaryHoldCost = ENEMY_MELEE[primary.type].holdCost;
    while (added < maxExtra && primary.blockers + primary.heroBlockers < primaryHoldCost) {
      primary.blockers++;
      s.extraHoldPoolIndices.push(primary.poolIndex);
      s.extraHoldUids.push(primary.uid);
      added++;
    }
    if (added >= maxExtra) return;

    const candidates = this.candidates;
    const extraHoldOrder = this.extraHoldOrder;
    const reach = Math.max(SOLDIER_RULES.engageRadius, (s.holdCap + 1) * BLOCK_QUEUE_SPACING + 0.4);
    const qb = this.spatialHash.queryBuf;
    qb[0] = primary.x;
    qb[1] = primary.z;
    qb[2] = reach;
    const candCount = this.spatialHash.queryIntoFromBuf(candidates);
    const items = this.pool.items;
    let extraLen = 0;
    for (let k = 0; k < candCount; k++) {
      const cand = items[candidates[k]];
      if (cand === primary || cand.lane !== primary.lane || !this.isHoldable(cand)) continue;
      if (cand.dist > primary.dist + 0.35 || primary.dist - cand.dist > BLOCK_CLUSTER_GAP + 0.35) continue;
      extraHoldOrder[extraLen++] = cand.poolIndex;
    }
    if (extraLen === 0) return;
    for (let i = 1; i < extraLen; i++) {
      const curIdx = extraHoldOrder[i];
      const cur = items[curIdx];
      let j = i - 1;
      while (j >= 0) {
        const prev = items[extraHoldOrder[j]];
        if (prev.dist > cur.dist || (prev.dist === cur.dist && prev.uid <= cur.uid)) break;
        extraHoldOrder[j + 1] = extraHoldOrder[j];
        j--;
      }
      extraHoldOrder[j + 1] = curIdx;
    }
    let rank = 1;
    for (let k = 0; k < extraLen && added < maxExtra; k++) {
      const cand = items[extraHoldOrder[k]];
      const candHoldCost = cand.holdCost;
      if (cand.blockers + cand.heroBlockers >= candHoldCost) {
        rank++;
        continue;
      }
      const queueStopDist = primary.dist - rank * BLOCK_QUEUE_SPACING;
      if (cand.dist < queueStopDist - 0.12) continue;
      if (cand.blockers === 0) {
        this.blockedList[this.blockedListLen++] = cand.poolIndex;
        this.primary[cand.poolIndex] = soldierId;
      }
      while (added < maxExtra && cand.blockers + cand.heroBlockers < candHoldCost) {
        cand.blockers++;
        s.extraHoldPoolIndices.push(cand.poolIndex);
        s.extraHoldUids.push(cand.uid);
        added++;
      }
      rank++;
    }
  }

  /**
   * Gives blocked enemies a deterministic spread: lateral offset across the road width (stable per
   * enemy `uid`) and short spacing along the path behind the front blocker in each road cluster.
   * Returns true while any active enemy still carries a non-zero offset.
   */
  private applyBlockedSpread(dt: number): boolean {
    const pool = this.pool;
    const items = pool.items;
    const spreadOrder = this.spreadOrder;
    let spreadLen = 0;
    for (let k = 0; k < this.blockedListLen; k++) {
      const idx = this.blockedList[k];
      const e = items[idx];
      if (e.active && e.hp > 0 && e.blockers > 0 && !e.flying && !e.burrowed) {
        spreadOrder[spreadLen++] = idx;
      }
    }

    for (let i = 1; i < spreadLen; i++) {
      const curIdx = spreadOrder[i];
      const cur = items[curIdx];
      let j = i - 1;
      while (j >= 0) {
        const prev = items[spreadOrder[j]];
        if (
          prev.lane < cur.lane ||
          (prev.lane === cur.lane &&
            (prev.dist > cur.dist || (prev.dist === cur.dist && prev.uid <= cur.uid)))
        ) {
          break;
        }
        spreadOrder[j + 1] = spreadOrder[j];
        j--;
      }
      spreadOrder[j + 1] = curIdx;
    }

    let clusterLane = -1;
    let frontDist = 0;
    let prevDist = 0;
    let rank = 0;
    for (let k = 0; k < spreadLen; k++) {
      const idx = spreadOrder[k];
      const e = items[idx];
      if (k === 0 || e.lane !== clusterLane || prevDist - e.dist > BLOCK_CLUSTER_GAP) {
        clusterLane = e.lane;
        frontDist = e.dist;
        rank = 0;
      } else {
        rank++;
      }
      prevDist = e.dist;

      const path = this.enemySystem.getPath(false, e.lane);
      path.sampleEntityPose(e, _spreadPose);
      const targetDist = Math.min(e.dist, frontDist - rank * BLOCK_QUEUE_SPACING);
      const roadYaw = samplePathWithBackoff(path, targetDist, _v);
      const lateral = blockedLateralOffset(e.uid);
      const wantX = _v.x + Math.cos(roadYaw) * lateral;
      const wantZ = _v.z - Math.sin(roadYaw) * lateral;
      this.wantOffX[idx] = wantX - _spreadPose.x;
      this.wantOffZ[idx] = wantZ - _spreadPose.z;
      this.isBlockedSlot[idx] = 1;
      if (this.inActiveSpread[idx] === 0) {
        this.inActiveSpread[idx] = 1;
        this.activeSpreadSlots[this.activeSpreadCount++] = idx;
      }
    }

    if (this.activeSpreadCount === 0) return false;

    const ease = dt > 0 ? 1 - Math.exp(-dt * BLOCK_EASE_RATE) : 1;
    let anyOffset = false;
    let cellChanged = false;
    const spatialHash = this.spatialHash;
    const activeSpreadSlots = this.activeSpreadSlots;
    const inActiveSpread = this.inActiveSpread;
    let s = 0;
    while (s < this.activeSpreadCount) {
      const idx = activeSpreadSlots[s];
      const e = items[idx];
      if (!e.active) {
        this.spreadUid[idx] = 0;
        this.spreadOffX[idx] = 0;
        this.spreadOffZ[idx] = 0;
        this.isBlockedSlot[idx] = 0;
        inActiveSpread[idx] = 0;
        activeSpreadSlots[s] = activeSpreadSlots[--this.activeSpreadCount];
        continue;
      }
      if (this.spreadUid[idx] !== e.uid) {
        this.spreadUid[idx] = e.uid;
        this.spreadOffX[idx] = 0;
        this.spreadOffZ[idx] = 0;
      }
      if (e.flying || e.burrowed) {
        this.spreadOffX[idx] = 0;
        this.spreadOffZ[idx] = 0;
        this.isBlockedSlot[idx] = 0;
        inActiveSpread[idx] = 0;
        activeSpreadSlots[s] = activeSpreadSlots[--this.activeSpreadCount];
        continue;
      }
      const blocked = this.isBlockedSlot[idx] === 1;
      const tx = blocked ? this.wantOffX[idx] : 0;
      const tz = blocked ? this.wantOffZ[idx] : 0;
      this.isBlockedSlot[idx] = 0;

      let cx = this.spreadOffX[idx];
      let cz = this.spreadOffZ[idx];
      if (cx === 0 && cz === 0 && tx === 0 && tz === 0) {
        inActiveSpread[idx] = 0;
        activeSpreadSlots[s] = activeSpreadSlots[--this.activeSpreadCount];
        continue;
      }

      cx += (tx - cx) * ease;
      cz += (tz - cz) * ease;
      if (Math.abs(tx - cx) < 1e-5 && Math.abs(tz - cz) < 1e-5) {
        cx = tx;
        cz = tz;
      }
      this.spreadOffX[idx] = cx;
      this.spreadOffZ[idx] = cz;

      const oldCell = cellChanged ? -1 : spatialHash.cellIndexOf(e);
      const path = this.enemySystem.getPath(false, e.lane);
      path.sampleEntityPose(e, _spreadPose);
      e.x = _spreadPose.x + cx;
      e.z = _spreadPose.z + cz;
      if (!cellChanged) {
        if (spatialHash.cellIndexOf(e) !== oldCell) {
          cellChanged = true;
        } else {
          spatialHash.updatePose(idx, e);
        }
      }
      if (cx !== 0 || cz !== 0) {
        anyOffset = true;
        s++;
      } else {
        inActiveSpread[idx] = 0;
        activeSpreadSlots[s] = activeSpreadSlots[--this.activeSpreadCount];
      }
    }

    if (cellChanged) {
      const activeCount = pool.getActiveCount();
      spatialHash.clear();
      for (let i = 0; i < activeCount; i++) {
        const idx = pool.getActiveIndex(i);
        const e = items[idx];
        if (!e.burrowed) spatialHash.insertEnemy(e);
      }
    }
    return anyOffset;
  }

  /**
   * Best enemy of the current engage list: one that still needs holding (fewer claims than its
   * holdCost), else (unless `needyOnly`) one with room for another soldier.
   */
  private pickTarget(needyOnly: boolean): EnemyEntity | null {
    const engageList = this.engageList;
    const engageLen = this.engageListLen;
    let best: EnemyEntity | null = null;
    let bestNeeds = false;
    for (let k = 0; k < engageLen; k++) {
      const e = this.pool.items[engageList[k]];
      const c = this.claims[e.poolIndex];
      const needs = c < ENEMY_MELEE[e.type].holdCost;
      if (!needs && (needyOnly || c >= SOLDIER_RULES.maxPerEnemy)) continue;
      if (best === null || this.better(e, needs, best, bestNeeds)) {
        best = e;
        bestNeeds = needs;
      }
    }
    return best;
  }

  private activeExtraHoldCount(s: SoldierEntity): number {
    let active = 0;
    for (let k = 0; k < s.extraHoldPoolIndices.length; k++) {
      const ep = s.extraHoldPoolIndices[k];
      const extra = this.pool.items[ep];
      if (extra && extra.active && extra.uid === s.extraHoldUids[k] && this.isHoldable(extra)) {
        active++;
      }
    }
    return active;
  }

  private holdUnitsOn(s: SoldierEntity, e: EnemyEntity): number {
    if (s.state !== 'fighting') return 0;
    let units = s.targetPoolIndex === e.poolIndex && s.targetUid === e.uid ? 1 : 0;
    for (let k = 0; k < s.extraHoldPoolIndices.length; k++) {
      if (s.extraHoldPoolIndices[k] === e.poolIndex && s.extraHoldUids[k] === e.uid) {
        units++;
      }
    }
    return units;
  }

  private spareExtraSlotsOnTarget(exclude: SoldierEntity, cur: EnemyEntity): number {
    let spare = 0;
    for (let i = 0; i < this.soldiers.length; i++) {
      const other = this.soldiers[i];
      if (other === exclude || other.state !== 'fighting' || other.holdCap <= 1) continue;
      if (this.target(other) !== cur) continue;
      const used = this.activeExtraHoldCount(other);
      if (other.holdCap - 1 > used) {
        spare += other.holdCap - 1 - used;
      }
    }
    return spare;
  }

  /**
   * For elite multi-hold soldiers (`holdCap > 1`), peeling off from `cur` to `needy` is only safe
   * when every non-`cur` extra-held enemy on `s` is either already co-held, absorbable by remaining
   * spare `holdCap` on squadmates still fighting `cur`, or strictly behind `needy` on the road.
   */
  private canPeelOffExtraHolds(
    s: SoldierEntity,
    cur: EnemyEntity,
    needy: EnemyEntity,
    spareExtraSlots: number,
  ): boolean {
    if (s.extraHoldPoolIndices.length === 0) return true;
    let spare = spareExtraSlots;
    for (let k = 0; k < s.extraHoldPoolIndices.length; k++) {
      const ep = s.extraHoldPoolIndices[k];
      const eu = s.extraHoldUids[k];
      if (ep === cur.poolIndex && eu === cur.uid) continue;
      let duplicate = false;
      for (let j = 0; j < k; j++) {
        if (s.extraHoldPoolIndices[j] === ep && s.extraHoldUids[j] === eu) {
          duplicate = true;
          break;
        }
      }
      if (duplicate) continue;
      const extra = this.pool.items[ep];
      if (!extra || !extra.active || extra.uid !== eu || !this.isHoldable(extra)) {
        continue;
      }
      const contactWithout = this.inContact(extra) - this.holdUnitsOn(s, extra);
      const needed = Math.max(0, ENEMY_MELEE[extra.type].holdCost - contactWithout);
      if (needed === 0) continue;
      if (spare >= needed) {
        spare -= needed;
        continue;
      }
      if (!this.better(needy, true, extra, true)) return false;
    }
    return true;
  }

  private claim(s: SoldierEntity, e: EnemyEntity): void {
    if (s.state === 'fighting' && s.extraHoldPoolIndices.length > 0) {
      for (let k = 0; k < s.extraHoldPoolIndices.length; k++) {
        const ep = s.extraHoldPoolIndices[k];
        const extra = this.pool.items[ep];
        if (extra && extra.active && extra.uid === s.extraHoldUids[k] && this.isHoldable(extra)) {
          if (this.claims[ep] > 0) this.claims[ep]--;
        }
      }
    }
    s.extraHoldPoolIndices.length = 0;
    s.extraHoldUids.length = 0;
    s.targetPoolIndex = e.poolIndex;
    s.targetUid = e.uid;
    s.state = 'engaging';
    this.claims[e.poolIndex]++;
  }

  /** Total hold units currently applied to `e` by fighting soldiers across all barracks. */
  private inContact(e: EnemyEntity): number {
    let n = 0;
    for (let i = 0; i < this.soldiers.length; i++) {
      n += this.holdUnitsOn(this.soldiers[i], e);
    }
    return n;
  }

  /** Free = alive, not claiming anything, and close enough to the rally point to help. */
  private isFree(b: BarracksState, s: SoldierEntity): boolean {
    if (s.state === 'idle') return true;
    if (s.state !== 'walking') return false;
    return Math.hypot(s.x - b.rallyX, s.z - b.rallyZ) <= SOLDIER_RULES.leashRadius;
  }

  /** Claim order: enemies that still need holding, then nearest to the goal, then oldest. */
  private better(a: EnemyEntity, aNeeds: boolean, b: EnemyEntity, bNeeds: boolean): boolean {
    if (aNeeds !== bNeeds) return aNeeds;
    const pa = a.dist + a.laneProgressOffset;
    const pb = b.dist + b.laneProgressOffset;
    if (pa !== pb) return pa > pb;
    return a.uid < b.uid;
  }

  /** Steps toward (tx, tz) at soldier speed; true once there. */
  private moveToward(s: SoldierEntity, tx: number, tz: number, dt: number): boolean {
    const dx = tx - s.x;
    const dz = tz - s.z;
    const d = Math.hypot(dx, dz);
    const step = SOLDIER_RULES.speed * dt;
    if (d <= step || d < 1e-6) {
      s.x = tx;
      s.z = tz;
      return true;
    }
    s.x += (dx / d) * step;
    s.z += (dz / d) * step;
    s.yaw = Math.atan2(dx, dz);
    return false;
  }

  private strike(tower: TowerEntity | null, s: SoldierEntity, e: EnemyEntity, damage: number, cleave: boolean): void {
    const res = this.enemySystem.applyDamageFast(e, damage);
    const actualDamage = res.actualDamage;
    const killed = res.killed;
    if (tower) {
      tower.totalDamageDealt += actualDamage;
      if (killed) tower.kills++;
    }
    if (this.events.hasListeners('soldierAttack')) {
      this.events.emit('soldierAttack', {
        soldierId: s.id,
        towerId: s.towerId,
        enemyId: e.uid,
        x: s.x,
        z: s.z,
        targetX: e.x,
        targetZ: e.z,
        damage: actualDamage,
        cleave,
      });
    }
    if (this.events.hasListeners('meleeHit')) {
      this.events.emit('meleeHit', {
        attacker: 'soldier',
        attackerId: s.id,
        targetId: e.uid,
        damage: actualDamage,
        x: s.x,
        z: s.z,
        targetX: e.x,
        targetZ: e.z,
        struck: 1,
        cleave,
        sweep: false,
        killed,
      });
    }
  }

  /** T3 Cleave: nearest other living ground enemy beside the struck one. */
  private cleaveTarget(primary: EnemyEntity): EnemyEntity | null {
    const r = SOLDIER_RULES.cleaveRadius;
    const candidates = this.candidates;
    const qb = this.spatialHash.queryBuf;
    qb[0] = primary.x;
    qb[1] = primary.z;
    qb[2] = r;
    const candCount = this.spatialHash.queryIntoFromBuf(candidates);
    let best: EnemyEntity | null = null;
    let bestSq = r * r;
    for (let k = 0; k < candCount; k++) {
      const e = this.pool.items[candidates[k]];
      if (e === primary || !e.active || e.hp <= 0 || e.flying || e.burrowed) continue;
      const dx = e.x - primary.x;
      const dz = e.z - primary.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq || (dSq === bestSq && best !== null && e.uid < best.uid)) {
        bestSq = dSq;
        best = e;
      }
    }
    return best;
  }

  /** Returns the damage dealt. */
  private hurt(s: SoldierEntity, e: EnemyEntity, raw: number): number {
    const stats = this.getBarracks(s.towerId)?.stats;
    const reducedRaw = e.heroDamageReduction > 0 ? raw * (1 - e.heroDamageReduction) : raw;
    const damage = Math.max(1, Math.round(reducedRaw - ((stats?.soldierArmor ?? 0) + s.bonusArmor)));
    s.hp = Math.max(0, s.hp - damage);
    s.hitFlashTimer = 0.12;
    s.sinceHurt = 0;
    const killedSoldier = s.hp <= 0;
    if (killedSoldier) {
      s.hp = 0;
      if (s.targetPoolIndex >= 0) {
        this.decrementEnemyHold(s.targetPoolIndex, s.targetUid, false);
      }
      for (let k = 0; k < s.extraHoldPoolIndices.length; k++) {
        this.decrementEnemyHold(s.extraHoldPoolIndices[k], s.extraHoldUids[k], false);
      }
      s.extraHoldPoolIndices.length = 0;
      s.extraHoldUids.length = 0;
      s.state = 'dead';
      s.swingArmed = false;
      s.targetPoolIndex = -1;
      s.targetUid = 0;
      s.respawnTimer = stats?.soldierRespawnSec ?? 8;
    }
    if (this.events.hasListeners('soldierHurt')) {
      this.events.emit('soldierHurt', { soldierId: s.id, towerId: s.towerId, enemyId: e.uid, damage, x: s.x, z: s.z });
    }
    if (this.abortedStep || !killedSoldier) return damage;
    if (this.getBarracks(s.towerId)) {
      this.events.emit('soldierDied', {
        soldierId: s.id,
        towerId: s.towerId,
        x: s.x,
        z: s.z,
        respawnSec: s.respawnTimer,
      });
    }
    return damage;
  }
}
