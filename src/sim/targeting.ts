import type { ObjectPool } from '../core/pool.ts';
import { TOWER_DEFS, type TowerTierStats } from '../data/towers.ts';
import type { EnemyEntity, TowerEntity } from './entities.ts';
import type { SpatialHashGrid } from './spatialHash.ts';

/**
 * A firing tower's attack reach: base range x (1 + Beacon aura + hero bonus) x (1 - rangeCut), the
 * last being a Veilcaster veil and / or the Eclipse Sovereign's eclipse (0 on every older island).
 */
export function attackReach(tower: Pick<TowerEntity, 'auraRange' | 'heroRangeBonus' | 'rangeCut'>, baseRange: number): number {
  return baseRange * (1 + tower.auraRange + (tower.heroRangeBonus ?? 0)) * (1 - (tower.rangeCut ?? 0));
}

export function acquireTarget(
  tower: TowerEntity,
  stats: TowerTierStats,
  enemyPool: ObjectPool<EnemyEntity>,
  spatialHash: SpatialHashGrid,
): EnemyEntity | null {
  return spatialHash.pickTarget(tower, stats, enemyPool.items, TOWER_DEFS[tower.type].hitsFlyers);
}
