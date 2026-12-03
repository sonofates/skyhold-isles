import type { ObjectPool } from '../core/pool.ts';
import type { TargetingMode } from '../core/types.ts';
import { BALANCE } from '../data/balance.ts';
import { TOWER_DEFS, type TowerTierStats } from '../data/towers.ts';
import type { EnemyEntity, TowerEntity } from './entities.ts';
import type { SpatialHashGrid } from './spatialHash.ts';

let _candidates = new Int32Array(Math.max(512, BALANCE.pools.maxEnemies));

function ensureCandidates(cap: number): Int32Array {
  if (_candidates.length < cap) {
    _candidates = new Int32Array(cap);
  }
  return _candidates;
}

/**
 * A firing tower's attack reach: base range x (1 + Beacon aura + hero bonus) x (1 - rangeCut), the
 * last being a Veilcaster veil and / or the Eclipse Sovereign's eclipse (0 on every older island).
 */
export function attackReach(tower: TowerEntity, baseRange: number): number {
  return baseRange * (1 + tower.auraRange + (tower.heroRangeBonus ?? 0)) * (1 - (tower.rangeCut ?? 0));
}

export function acquireTarget(
  tower: TowerEntity,
  stats: TowerTierStats,
  enemyPool: ObjectPool<EnemyEntity>,
  spatialHash: SpatialHashGrid,
): EnemyEntity | null {
  const hitsFlyers = TOWER_DEFS[tower.type].hitsFlyers;
  const maxR = attackReach(tower, stats.range);
  const maxRSq = maxR * maxR;
  const minRSq = stats.minRange * stats.minRange;
  const tx = tower.x;
  const tz = tower.z;

  const candidates = ensureCandidates(spatialHash.capacity);
  const count = spatialHash.queryInto(tx, tz, maxR, candidates);
  if (count === 0) return null;

  const items = enemyPool.items;
  const posX = spatialHash.posX;
  const posZ = spatialHash.posZ;
  const mode: TargetingMode = tower.targetingMode;

  let best: EnemyEntity | null = null;

  if (mode === 'first') {
    let bestScore = -Infinity;
    for (let i = 0; i < count; i++) {
      const idx = candidates[i];
      const dx = posX[idx] - tx;
      const dz = posZ[idx] - tz;
      const distSq = dx * dx + dz * dz;
      if (distSq > maxRSq || distSq < minRSq) continue;
      const e = items[idx];
      if (!e.active || e.hp <= 0 || e.burrowed) continue;
      if (e.flying && !hitsFlyers) continue;
      const score = (e.dist + e.laneProgressOffset) / (e.totalDist + e.laneProgressOffset);
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  if (mode === 'strongest') {
    let bestScore = -Infinity;
    let bestProgDist = -Infinity;
    for (let i = 0; i < count; i++) {
      const idx = candidates[i];
      const dx = posX[idx] - tx;
      const dz = posZ[idx] - tz;
      const distSq = dx * dx + dz * dz;
      if (distSq > maxRSq || distSq < minRSq) continue;
      const e = items[idx];
      if (!e.active || e.hp <= 0 || e.burrowed) continue;
      if (e.flying && !hitsFlyers) continue;
      const score = e.hp;
      if (score > bestScore) {
        bestScore = score;
        bestProgDist = e.dist + e.laneProgressOffset;
        best = e;
      } else if (score === bestScore && best !== null) {
        const progDist = e.dist + e.laneProgressOffset;
        if (progDist > bestProgDist) {
          bestProgDist = progDist;
          best = e;
        }
      }
    }
    return best;
  }

  if (mode === 'closest') {
    let bestScore = Infinity;
    for (let i = 0; i < count; i++) {
      const idx = candidates[i];
      const dx = posX[idx] - tx;
      const dz = posZ[idx] - tz;
      const distSq = dx * dx + dz * dz;
      if (distSq > maxRSq || distSq < minRSq || distSq >= bestScore) continue;
      const e = items[idx];
      if (!e.active || e.hp <= 0 || e.burrowed) continue;
      if (e.flying && !hitsFlyers) continue;
      bestScore = distSq;
      best = e;
    }
    return best;
  }

  // mode === 'last'
  let bestScore = Infinity;
  for (let i = 0; i < count; i++) {
    const idx = candidates[i];
    const dx = posX[idx] - tx;
    const dz = posZ[idx] - tz;
    const distSq = dx * dx + dz * dz;
    if (distSq > maxRSq || distSq < minRSq) continue;
    const e = items[idx];
    if (!e.active || e.hp <= 0 || e.burrowed) continue;
    if (e.flying && !hitsFlyers) continue;
    const score = (e.dist + e.laneProgressOffset) / (e.totalDist + e.laneProgressOffset);
    if (score < bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}
