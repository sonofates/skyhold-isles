import * as dm from './dmath.ts';
import type { EventBus } from '../core/eventBus.ts';
import type { ObjectPool } from '../core/pool.ts';
import { sunBeamRamp, TOWER_DEFS, towerStats, type TowerTierStats } from '../data/towers.ts';
import { createSunBeamState, type EnemyEntity, type SunBeamState, type TowerEntity } from './entities.ts';
import type { EnemySystem } from './enemySystem.ts';
import type { SpatialHashGrid } from './spatialHash.ts';
import { acquireTarget, attackReach } from './targeting.ts';

export { releaseSunBeams } from './entities.ts';

const _beamCandidates: number[] = [];

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (dm.PI * 2);
  if (diff > dm.PI) diff -= dm.PI * 2;
  if (diff < -dm.PI) diff += dm.PI * 2;
  return diff;
}

/**
 * The Sun Lens beam (kept out of `CombatSystem` so the tower code stays small). `CombatSystem.update`
 * ticks stun / reload first and hands every Sun Lens here instead of firing shots.
 * `generation()` is the combat system's reset counter: when it changes mid-call (a kill ended the
 * run), the beam stops at once, like every other tower loop.
 */
export class SunBeamSystem {
  private readonly enemyPool: ObjectPool<EnemyEntity>;
  private readonly spatialHash: SpatialHashGrid;
  private readonly enemySystem: EnemySystem;
  private readonly events: EventBus;
  private readonly generation: () => number;

  constructor(
    enemyPool: ObjectPool<EnemyEntity>,
    spatialHash: SpatialHashGrid,
    enemySystem: EnemySystem,
    events: EventBus,
    generation: () => number,
  ) {
    this.enemyPool = enemyPool;
    this.spatialHash = spatialHash;
    this.enemySystem = enemySystem;
    this.events = events;
    this.generation = generation;
  }

  /** The foe in beam slot `i` if the beam can stay on it (alive, surfaced, in reach), else null. */
  private beamFoe(tower: TowerEntity, beam: SunBeamState, i: number, reachSq: number, hitsFlyers: boolean): EnemyEntity | null {
    const uid = beam.uids[i];
    if (!uid) return null;
    const e = this.enemyPool.items[beam.poolIdx[i]];
    if (!e || !e.active || e.uid !== uid || e.hp <= 0 || e.burrowed || (e.flying && !hitsFlyers)) return null;
    const dx = e.x - tower.x;
    const dz = e.z - tower.z;
    return dx * dx + dz * dz <= reachSq ? e : null;
  }

  private lockBeam(beam: SunBeamState, i: number, e: EnemyEntity | null): void {
    beam.uids[i] = e ? e.uid : 0;
    beam.poolIdx[i] = e ? e.poolIndex : -1;
    beam.times[i] = 0;
  }

  /**
   * Sun Lens: keeps each beam on its foe while it can (a beam never jumps to a "better" target; the
   * targeting order only picks a new foe once the old one is lost), heats it by `dt`, and pulses
   * every slot on the reload clock. Losing or changing a foe resets that beam's heat.
   */
  update(tower: TowerEntity, dt: number, turnSpeed: number, gen: number): void {
    const stats = towerStats(tower);
    const beam = tower.beam ?? (tower.beam = createSunBeamState());
    const hitsFlyers = TOWER_DEFS[tower.type].hitsFlyers;
    const reach = attackReach(tower, stats.range);
    const reachSq = reach * reach;
    const slots = dm.max(1, dm.floor(stats.beamTargets ?? 1));
    while (beam.uids.length < slots) {
      beam.uids.push(0);
      beam.poolIdx.push(-1);
      beam.times.push(0);
    }
    if (beam.flareTimer > 0) beam.flareTimer = dm.max(0, beam.flareTimer - dt);

    let primary = this.beamFoe(tower, beam, 0, reachSq, hitsFlyers);
    if (primary) {
      beam.times[0] += dt;
    } else {
      primary = acquireTarget(tower, stats, this.enemyPool, this.spatialHash);
      // A Prism beam already on that foe becomes the first beam and keeps its heat.
      const kept = primary ? beam.uids.indexOf(primary.uid, 1) : -1;
      const heat = kept > 0 ? beam.times[kept] + dt : 0;
      this.lockBeam(beam, 0, primary);
      beam.times[0] = heat;
      if (kept > 0) this.lockBeam(beam, kept, null);
      if (primary) {
        this.events.emit('towerFired', {
          towerId: tower.id,
          type: tower.type,
          tier: stats.tier,
          x: tower.x,
          y: TOWER_DEFS[tower.type].turretHeight + 0.15,
          z: tower.z,
          yaw: tower.yaw,
          special: false,
        });
        if (this.generation() !== gen) return;
      }
    }

    // Prism Split: the other beams hold their own foes; empty ones take the foe nearest the first.
    for (let i = 1; i < beam.uids.length; i++) {
      const held = i < slots ? this.beamFoe(tower, beam, i, reachSq, hitsFlyers) : null;
      if (held && held !== primary) {
        beam.times[i] += dt;
        continue;
      }
      this.lockBeam(beam, i, i < slots && primary ? this.nearestFreeFoe(tower, beam, primary, reachSq, hitsFlyers) : null);
    }

    if (!primary) {
      tower.yaw += dt * 0.35;
      return;
    }
    tower.targetYaw = dm.atan2(primary.x - tower.x, primary.z - tower.z);
    const diff = shortestAngleDiff(tower.yaw, tower.targetYaw);
    const maxStep = turnSpeed * dt;
    tower.yaw = dm.abs(diff) <= maxStep ? tower.targetYaw : tower.yaw + dm.sign(diff) * maxStep;

    if (tower.cooldownTimer > 0) return;
    tower.cooldownTimer = 1 / stats.fireRate;
    tower.shotCount++;
    const max = stats.beamRampMax ?? 0;
    const pierce = stats.armorPierce ?? 0;
    let flareAt: EnemyEntity | null = null;
    for (let i = 0; i < beam.uids.length; i++) {
      if (!beam.uids[i]) continue;
      const e = this.enemyPool.items[beam.poolIdx[i]];
      if (!e.active || e.uid !== beam.uids[i] || e.hp <= 0) continue;
      const ramp = sunBeamRamp(stats, beam.times[i]);
      const full = max > 0 && ramp >= max;
      const searing = full && stats.beamSearing === true;
      const dmg = stats.damage * (1 + ramp);
      const res = this.enemySystem.applyDamage(e, searing ? dmg : dmg + dm.min(e.armor, pierce), searing);
      tower.totalDamageDealt += res.actualDamage;
      if (res.killed) tower.kills++;
      if (this.generation() !== gen) return;
      if (i === 0 && full) flareAt = e;
    }
    if (flareAt && (stats.flareDamage ?? 0) > 0 && beam.flareTimer <= 0) {
      beam.flareTimer = stats.flareCooldown ?? 2;
      this.solarFlare(tower, stats, flareAt, gen);
    }
  }

  /** The live foe in reach nearest `primary` that no beam of this tower holds yet. */
  private nearestFreeFoe(
    tower: TowerEntity,
    beam: SunBeamState,
    primary: EnemyEntity,
    reachSq: number,
    hitsFlyers: boolean,
  ): EnemyEntity | null {
    this.spatialHash.query(tower.x, tower.z, Math.sqrt(reachSq), _beamCandidates);
    let best: EnemyEntity | null = null;
    let bestSq = Infinity;
    for (let k = 0; k < _beamCandidates.length; k++) {
      const e = this.enemyPool.items[_beamCandidates[k]];
      if (!e.active || e.hp <= 0 || e.burrowed || (e.flying && !hitsFlyers) || e === primary) continue;
      if (beam.uids.includes(e.uid)) continue;
      const tx = e.x - tower.x;
      const tz = e.z - tower.z;
      if (tx * tx + tz * tz > reachSq) continue;
      const dx = e.x - primary.x;
      const dz = e.z - primary.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq || (dSq === bestSq && best && e.uid < best.uid)) {
        bestSq = dSq;
        best = e;
      }
    }
    return best;
  }

  /** Solar Flare: damages every other foe (ground and air) within `flareRadius` of the beam's target. */
  private solarFlare(tower: TowerEntity, stats: TowerTierStats, center: EnemyEntity, gen: number): void {
    const radius = stats.flareRadius ?? 0;
    const cx = center.x;
    const cz = center.z;
    const pierce = stats.armorPierce ?? 0;
    this.spatialHash.query(cx, cz, radius, _beamCandidates);
    let hits = 0;
    for (let k = 0; k < _beamCandidates.length; k++) {
      const e = this.enemyPool.items[_beamCandidates[k]];
      if (e === center || !e.active || e.hp <= 0 || e.burrowed) continue;
      const dx = e.x - cx;
      const dz = e.z - cz;
      if (dx * dx + dz * dz > radius * radius) continue;
      const res = this.enemySystem.applyDamage(e, (stats.flareDamage ?? 0) + dm.min(e.armor, pierce));
      tower.totalDamageDealt += res.actualDamage;
      if (res.killed) tower.kills++;
      hits++;
      if (this.generation() !== gen) return;
    }
    this.events.emit('sunFlare', { towerId: tower.id, x: cx, z: cz, radius, hits });
  }
}
