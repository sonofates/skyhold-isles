import * as dm from './dmath.ts';
import type { EventBus } from '../core/eventBus.ts';
import type { ObjectPool } from '../core/pool.ts';
import type { AbilityId } from '../core/types.ts';
import { ABILITY_DEFS, ABILITY_IDS, computeMeteorDamage } from '../data/abilities.ts';
import { BALANCE } from '../data/balance.ts';
import type { EnemyEntity, TowerEntity } from './entities.ts';
import type { EnemySystem } from './enemySystem.ts';
import type { SpatialHashGrid } from './spatialHash.ts';

export interface ReadonlyPendingMeteor {
  readonly x: number;
  readonly z: number;
  readonly remaining: number;
  readonly radius: number;
  readonly damage: number;
}

interface PendingMeteor extends ReadonlyPendingMeteor {
  remaining: number;
  readonly slowRatio: number;
  readonly slowDuration: number;
}

const EMPTY_TOWER_IDS: readonly number[] = [];

export class AbilitySystem {
  private readonly events: EventBus;
  private meteorCandidates = new Int32Array(dm.max(512, BALANCE.pools.maxEnemies));
  private readonly cooldowns: Record<AbilityId, number> = {
    meteor: 0,
    overcharge: 0,
  };
  private overchargeRemaining = 0;
  private readonly pendingMeteors: PendingMeteor[] = [];
  private resetGen = 0;
  /** Scales every ability cooldown (Workshop upgrade); 1 = classic. */
  cooldownMul = 1;

  constructor(events: EventBus) {
    this.events = events;
  }

  reset(): void {
    this.resetGen++;
    this.cooldowns.meteor = 0;
    this.cooldowns.overcharge = 0;
    this.overchargeRemaining = 0;
    this.pendingMeteors.length = 0;
  }

  /** Drops in-flight meteors and active buffs at run end or wave skip while preserving cooldowns. */
  clearPending(): void {
    this.resetGen++;
    this.pendingMeteors.length = 0;
    this.overchargeRemaining = 0;
  }

  getPendingMeteorCount(): number {
    return this.pendingMeteors.length;
  }

  getPendingMeteors(): readonly ReadonlyPendingMeteor[] {
    return this.pendingMeteors;
  }

  canCast(id: AbilityId): boolean {
    return this.cooldowns[id] <= 0;
  }

  getCooldown(id: AbilityId): number {
    return this.cooldowns[id];
  }

  getMaxCooldown(id: AbilityId): number {
    return ABILITY_DEFS[id].cooldownSec * this.cooldownMul;
  }

  isOverchargeActive(): boolean {
    return this.overchargeRemaining > 0;
  }

  getOverchargeRemaining(): number {
    return this.overchargeRemaining;
  }

  getFireRateMultiplier(): number {
    return this.overchargeRemaining > 0 ? ABILITY_DEFS.overcharge.fireRateMultiplier : 1;
  }

  castMeteor(x: number, z: number, waveOneBased: number): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
    if (!this.canCast('meteor')) return false;
    const def = ABILITY_DEFS.meteor;
    this.cooldowns.meteor = this.getMaxCooldown('meteor');
    this.pendingMeteors.push({
      x,
      z,
      remaining: def.impactDelaySec,
      radius: def.radius,
      damage: computeMeteorDamage(waveOneBased),
      slowRatio: def.slowRatio,
      slowDuration: def.slowDuration,
    });

    this.events.emit('abilityTargeted', {
      abilityId: 'meteor',
      x,
      z,
      radius: def.radius,
    });
    return true;
  }

  castOvercharge(towers: readonly TowerEntity[]): boolean {
    if (!this.canCast('overcharge')) return false;
    const def = ABILITY_DEFS.overcharge;
    this.cooldowns.overcharge = this.getMaxCooldown('overcharge');
    this.overchargeRemaining = def.durationSec;

    let cleansedTowerIds: number[] | null = null;
    for (let i = 0; i < towers.length; i++) {
      const tower = towers[i];
      if (tower.stunTimer > 0) {
        tower.stunTimer = 0;
        if (!cleansedTowerIds) cleansedTowerIds = [];
        cleansedTowerIds.push(tower.id);
      }
    }

    this.events.emit('overchargeActivated', {
      duration: def.durationSec,
      cleansedTowerIds: cleansedTowerIds ?? EMPTY_TOWER_IDS,
    });
    return true;
  }

  update(
    dt: number,
    isCombatActive: boolean,
    enemyPool: ObjectPool<EnemyEntity>,
    spatialHash: SpatialHashGrid,
    enemySystem: EnemySystem,
    _onKilledEnemy?: (enemy: EnemyEntity) => void,
  ): void {
    void _onKilledEnemy;
    if (dt <= 0) return;

    if (this.overchargeRemaining > 0) {
      this.overchargeRemaining = dm.max(0, this.overchargeRemaining - dt);
    }

    if (isCombatActive) {
      for (let i = 0; i < ABILITY_IDS.length; i++) {
        const id = ABILITY_IDS[i];
        if (this.cooldowns[id] > 0) {
          this.cooldowns[id] = dm.max(0, this.cooldowns[id] - dt);
        }
      }
    }

    // Pending meteor impacts resolve even if wave ends mid-flight; lethal hits set hp = 0
    // so EnemySystem.update processes kills, splits, rewards, and pool release uniformly.
    const gen = this.resetGen;
    let i = 0;
    while (i < this.pendingMeteors.length) {
      if (this.resetGen !== gen) return;
      const meteor = this.pendingMeteors[i];
      meteor.remaining -= dt;
      if (meteor.remaining > 0) {
        i++;
        continue;
      }

      this.pendingMeteors.splice(i, 1);

      if (this.meteorCandidates.length < spatialHash.capacity) {
        this.meteorCandidates = new Int32Array(spatialHash.capacity);
      }
      const candidates = this.meteorCandidates;
      const qb = spatialHash.queryBuf;
      qb[0] = meteor.x;
      qb[1] = meteor.z;
      qb[2] = meteor.radius;
      const candCount = spatialHash.queryIntoFromBuf(candidates);
      const rSq = meteor.radius * meteor.radius;
      for (let k = 0; k < candCount; k++) {
        if (this.resetGen !== gen) return;
        const enemy = enemyPool.items[candidates[k]];
        if (!enemy.active || enemy.hp <= 0 || enemy.burrowed) continue;
        const dx = enemy.x - meteor.x;
        const dz = enemy.z - meteor.z;
        if (dx * dx + dz * dz > rSq) continue;

        enemySystem.applyDamageFast(enemy, meteor.damage, true);
        if (this.resetGen !== gen) return;
        if (enemy.hp > 0 && meteor.slowRatio > 0) {
          enemySystem.applySlow(enemy, meteor.slowRatio, meteor.slowDuration);
        }
      }

      if (this.resetGen !== gen) return;
      this.events.emit('meteorImpact', {
        x: meteor.x,
        y: 0.25,
        z: meteor.z,
        radius: meteor.radius,
      });
    }
  }
}
