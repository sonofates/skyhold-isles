import type { TargetingMode } from '../core/types.ts';
import { BALANCE } from '../data/balance.ts';
import type { TowerTierStats } from '../data/towers.ts';
import type { EnemyEntity, TowerEntity } from './entities.ts';

const UNLINKED = -2;

/**
 * Fixed-cell zero-allocation spatial hash grid for fast local enemy queries.
 * Tracks per-row occupancy bitmasks, active cell bounds, and contiguous position caches
 * while preserving exact (cz, cx) cell traversal and bucket linked-list order.
 */
export class SpatialHashGrid {
  /** Zero-boxing query argument buffer: `[x, z, radius/maxR, minR, maxRSq, minRSq]`. */
  readonly queryBuf = new Float64Array(6);
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly gridCols: number;
  private readonly gridRows: number;
  private readonly originX: number;
  private readonly originZ: number;
  private readonly head: Int32Array;
  private readonly next: Int32Array;
  private readonly insertedIndices: Int32Array;
  private readonly rowMask: Int32Array;
  private readonly useRowMask: boolean;
  /** Contiguous position cache matching the latest `insert` / `updatePos` for each pool index. */
  readonly posX: Float64Array;
  readonly posZ: Float64Array;
  /** Precomputed path progress & flying flags populated by `insertEnemy`. */
  private readonly progress: Float64Array;
  private readonly flying: Uint8Array;
  private readonly cellMaxProgress: Float64Array;
  private readonly cellMaxGroundProgress: Float64Array;
  private readonly cellMinProgress: Float64Array;
  private readonly cellMinGroundProgress: Float64Array;
  private readonly pickBuckets: Int32Array;
  private hasEnemyMeta = true;

  private insertedCount = 0;
  private activeMinCx = 0;
  private activeMaxCx = -1;
  private activeMinCz = 0;
  private activeMaxCz = -1;

  constructor(worldWidth: number, worldDepth: number, maxEntities: number) {
    this.cellSize = BALANCE.spatialHashCellSize;
    this.invCellSize = 1 / this.cellSize;
    const pad = this.cellSize * 2;
    const safeW = Number.isFinite(worldWidth) ? Math.max(0, worldWidth) : 0;
    const safeD = Number.isFinite(worldDepth) ? Math.max(0, worldDepth) : 0;
    const safeMax = Number.isFinite(maxEntities) ? Math.max(0, Math.floor(maxEntities)) : 0;
    this.gridCols = Math.max(4, Math.ceil((safeW + pad * 2) * this.invCellSize));
    this.gridRows = Math.max(4, Math.ceil((safeD + pad * 2) * this.invCellSize));
    this.originX = -(this.gridCols * this.cellSize) * 0.5;
    this.originZ = -(this.gridRows * this.cellSize) * 0.5;

    const totalCells = this.gridCols * this.gridRows;
    this.head = new Int32Array(totalCells);
    this.head.fill(-1);
    this.next = new Int32Array(safeMax);
    this.next.fill(UNLINKED);
    this.insertedIndices = new Int32Array(safeMax);
    this.posX = new Float64Array(safeMax);
    this.posZ = new Float64Array(safeMax);
    this.progress = new Float64Array(safeMax);
    this.flying = new Uint8Array(safeMax);
    this.cellMaxProgress = new Float64Array(totalCells);
    this.cellMaxProgress.fill(-Infinity);
    this.cellMaxGroundProgress = new Float64Array(totalCells);
    this.cellMaxGroundProgress.fill(-Infinity);
    this.cellMinProgress = new Float64Array(totalCells);
    this.cellMinProgress.fill(Infinity);
    this.cellMinGroundProgress = new Float64Array(totalCells);
    this.cellMinGroundProgress.fill(Infinity);
    this.pickBuckets = new Int32Array(totalCells);
    this.useRowMask = this.gridCols <= 32;
    this.rowMask = new Int32Array(this.useRowMask ? this.gridRows : 0);
    this.activeMinCx = this.gridCols;
    this.activeMaxCx = -1;
    this.activeMinCz = this.gridRows;
    this.activeMaxCz = -1;
  }

  get capacity(): number {
    return this.next.length;
  }

  clear(): void {
    const count = this.insertedCount;
    if (count === 0) {
      this.hasEnemyMeta = true;
      return;
    }
    const cols = this.gridCols;
    const head = this.head;
    const cellMaxProgress = this.cellMaxProgress;
    const cellMaxGroundProgress = this.cellMaxGroundProgress;
    const cellMinProgress = this.cellMinProgress;
    const cellMinGroundProgress = this.cellMinGroundProgress;
    if (this.useRowMask) {
      const rowMask = this.rowMask;
      for (let cz = this.activeMinCz; cz <= this.activeMaxCz; cz++) {
        let mask = rowMask[cz];
        if (mask === 0) continue;
        rowMask[cz] = 0;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const lowBit = mask & -mask;
          const cx = 31 - Math.clz32(lowBit);
          const bucket = rowBase + cx;
          head[bucket] = -1;
          cellMaxProgress[bucket] = -Infinity;
          cellMaxGroundProgress[bucket] = -Infinity;
          cellMinProgress[bucket] = Infinity;
          cellMinGroundProgress[bucket] = Infinity;
          mask &= mask - 1;
        }
      }
    } else {
      for (let cz = this.activeMinCz; cz <= this.activeMaxCz; cz++) {
        const rowBase = cz * cols;
        for (let cx = this.activeMinCx; cx <= this.activeMaxCx; cx++) {
          const bucket = rowBase + cx;
          head[bucket] = -1;
          cellMaxProgress[bucket] = -Infinity;
          cellMaxGroundProgress[bucket] = -Infinity;
          cellMinProgress[bucket] = Infinity;
          cellMinGroundProgress[bucket] = Infinity;
        }
      }
    }

    const next = this.next;
    const inserted = this.insertedIndices;
    for (let i = 0; i < count; i++) {
      next[inserted[i]] = UNLINKED;
    }
    this.insertedCount = 0;
    this.hasEnemyMeta = true;
    this.activeMinCx = cols;
    this.activeMaxCx = -1;
    this.activeMinCz = this.gridRows;
    this.activeMaxCz = -1;
  }

  private cellCoordX(x: number): number {
    const cx = Math.floor((x - this.originX) * this.invCellSize);
    return cx < 0 ? 0 : cx >= this.gridCols ? this.gridCols - 1 : cx;
  }

  private cellCoordZ(z: number): number {
    const cz = Math.floor((z - this.originZ) * this.invCellSize);
    return cz < 0 ? 0 : cz >= this.gridRows ? this.gridRows - 1 : cz;
  }

  /** Flat bucket index for `(x, z)` — used to detect cell crossings without rebuilding. */
  cellIndex(x: number, z: number): number {
    return this.cellCoordZ(z) * this.gridCols + this.cellCoordX(x);
  }

  /** Zero-float-boxing bucket index for an entity pose `{ x, z }`. */
  cellIndexOf(pose: { readonly x: number; readonly z: number }): number {
    return this.cellCoordZ(pose.z) * this.gridCols + this.cellCoordX(pose.x);
  }

  /** Updates cached `(x, z)` for an entity that stayed in the same hash cell. */
  updatePos(entityIdx: number, x: number, z: number): void {
    this.posX[entityIdx] = x;
    this.posZ[entityIdx] = z;
  }

  /** Zero-float-boxing cached position update reading `(pose.x, pose.z)`. */
  updatePose(entityIdx: number, pose: { readonly x: number; readonly z: number }): void {
    this.posX[entityIdx] = pose.x;
    this.posZ[entityIdx] = pose.z;
  }

  insert(entityIdx: number, x: number, z: number): void {
    if (
      !Number.isInteger(entityIdx) ||
      entityIdx < 0 ||
      entityIdx >= this.next.length ||
      this.next[entityIdx] !== UNLINKED ||
      !Number.isFinite(x) ||
      !Number.isFinite(z)
    ) {
      return;
    }
    const cx = this.cellCoordX(x);
    const cz = this.cellCoordZ(z);
    const bucket = cz * this.gridCols + cx;
    this.next[entityIdx] = this.head[bucket];
    this.head[bucket] = entityIdx;
    this.posX[entityIdx] = x;
    this.posZ[entityIdx] = z;
    this.insertedIndices[this.insertedCount++] = entityIdx;
    if (cx < this.activeMinCx) this.activeMinCx = cx;
    if (cx > this.activeMaxCx) this.activeMaxCx = cx;
    if (cz < this.activeMinCz) this.activeMinCz = cz;
    if (cz > this.activeMaxCz) this.activeMaxCz = cz;
    if (this.useRowMask) {
      this.rowMask[cz] |= 1 << cx;
    }
    this.hasEnemyMeta = false;
  }

  /** Fast internal insert reading `(x, z)` from a pose object (avoids float64 argument boxing). */
  insertPose(entityIdx: number, pose: { readonly x: number; readonly z: number }): void {
    const x = pose.x;
    const z = pose.z;
    if (
      entityIdx < 0 ||
      entityIdx >= this.next.length ||
      this.next[entityIdx] !== UNLINKED ||
      !Number.isFinite(x) ||
      !Number.isFinite(z)
    ) {
      return;
    }
    const cx = this.cellCoordX(x);
    const cz = this.cellCoordZ(z);
    const bucket = cz * this.gridCols + cx;
    this.next[entityIdx] = this.head[bucket];
    this.head[bucket] = entityIdx;
    this.posX[entityIdx] = x;
    this.posZ[entityIdx] = z;
    this.insertedIndices[this.insertedCount++] = entityIdx;
    if (cx < this.activeMinCx) this.activeMinCx = cx;
    if (cx > this.activeMaxCx) this.activeMaxCx = cx;
    if (cz < this.activeMinCz) this.activeMinCz = cz;
    if (cz > this.activeMaxCz) this.activeMaxCz = cz;
    if (this.useRowMask) {
      this.rowMask[cz] |= 1 << cx;
    }
    this.hasEnemyMeta = false;
  }

  /**
   * Zero-float-boxing insert for an `EnemyEntity` that caches path progress, flying flag,
   * and per-cell min/max progress bounds so `pickTarget` can prune whole cells and skip
   * per-enemy division & object dereferences.
   */
  insertEnemy(e: EnemyEntity): void {
    const entityIdx = e.poolIndex;
    const x = e.x;
    const z = e.z;
    if (
      entityIdx < 0 ||
      entityIdx >= this.next.length ||
      this.next[entityIdx] !== UNLINKED ||
      !Number.isFinite(x) ||
      !Number.isFinite(z)
    ) {
      return;
    }
    const cx = this.cellCoordX(x);
    const cz = this.cellCoordZ(z);
    const bucket = cz * this.gridCols + cx;
    this.next[entityIdx] = this.head[bucket];
    this.head[bucket] = entityIdx;
    this.posX[entityIdx] = x;
    this.posZ[entityIdx] = z;

    const prog = (e.dist + e.laneProgressOffset) / (e.totalDist + e.laneProgressOffset);
    this.progress[entityIdx] = prog;
    if (prog > this.cellMaxProgress[bucket]) this.cellMaxProgress[bucket] = prog;
    if (prog < this.cellMinProgress[bucket]) this.cellMinProgress[bucket] = prog;
    if (e.flying) {
      this.flying[entityIdx] = 1;
    } else {
      this.flying[entityIdx] = 0;
      if (prog > this.cellMaxGroundProgress[bucket]) this.cellMaxGroundProgress[bucket] = prog;
      if (prog < this.cellMinGroundProgress[bucket]) this.cellMinGroundProgress[bucket] = prog;
    }

    this.insertedIndices[this.insertedCount++] = entityIdx;
    if (cx < this.activeMinCx) this.activeMinCx = cx;
    if (cx > this.activeMaxCx) this.activeMaxCx = cx;
    if (cz < this.activeMinCz) this.activeMinCz = cz;
    if (cz > this.activeMaxCz) this.activeMaxCz = cz;
    if (this.useRowMask) {
      this.rowMask[cz] |= 1 << cx;
    }
  }

  /**
   * Single-pass fused target acquisition with zero float64 arguments and zero candidate buffer
   * traffic. Preserves exact `(cz, cx)` cell traversal, bucket order, and tie-breaking.
   */
  pickTarget(
    tower: TowerEntity,
    stats: TowerTierStats,
    items: readonly EnemyEntity[],
    hitsFlyers: boolean,
  ): EnemyEntity | null {
    if (this.insertedCount === 0) return null;
    const qb = this.queryBuf;
    qb[0] = tower.x;
    qb[1] = tower.z;
    qb[2] =
      stats.range *
      (1 + tower.auraRange + (tower.heroRangeBonus ?? 0)) *
      (1 - (tower.rangeCut ?? 0));
    qb[3] = stats.minRange;
    return this.pickTargetFromBuf(tower.targetingMode, items, hitsFlyers);
  }

  /**
   * Zero-megamorphic, zero-float-boxing target acquisition reading `[tx, tz, maxR, minR]` from
   * `this.queryBuf[0..3]`. Splits per-mode loops so V8 compiles each mode cleanly without
   * megamorphic `TowerTierStats` loads or register spills.
   */
  pickTargetFromBuf(
    mode: TargetingMode,
    items: readonly EnemyEntity[],
    hitsFlyers: boolean,
  ): EnemyEntity | null {
    if (this.insertedCount === 0) return null;
    const qb = this.queryBuf;
    const tx = qb[0];
    const tz = qb[1];
    const maxR = qb[2];
    if (!Number.isFinite(tx) || !Number.isFinite(tz) || !(maxR >= 0)) return null;

    const inv = this.invCellSize;
    const ox = this.originX;
    const oz = this.originZ;
    const cols = this.gridCols;
    const rows = this.gridRows;

    let minCx = Math.floor((tx - maxR - ox) * inv);
    if (minCx < 0) minCx = 0;
    else if (minCx >= cols) minCx = cols - 1;
    let maxCx = Math.floor((tx + maxR - ox) * inv);
    if (maxCx < 0) maxCx = 0;
    else if (maxCx >= cols) maxCx = cols - 1;
    if (minCx < this.activeMinCx) minCx = this.activeMinCx;
    if (maxCx > this.activeMaxCx) maxCx = this.activeMaxCx;
    if (minCx > maxCx) return null;

    let minCz = Math.floor((tz - maxR - oz) * inv);
    if (minCz < 0) minCz = 0;
    else if (minCz >= rows) minCz = rows - 1;
    let maxCz = Math.floor((tz + maxR - oz) * inv);
    if (maxCz < 0) maxCz = 0;
    else if (maxCz >= rows) maxCz = rows - 1;
    if (minCz < this.activeMinCz) minCz = this.activeMinCz;
    if (maxCz > this.activeMaxCz) maxCz = this.activeMaxCz;
    if (minCz > maxCz) return null;

    const minR = qb[3];
    qb[4] = maxR * maxR;
    qb[5] = minR * minR;
    const colMask = this.useRowMask
      ? ((-1) << minCx) & (maxCx === 31 ? -1 : ~((-1) << (maxCx + 1)))
      : 0;

    if (mode === 'first') {
      return this.pickFirst(items, hitsFlyers, minCx, maxCx, minCz, maxCz, colMask);
    }
    if (mode === 'strongest') {
      return this.pickStrongest(items, hitsFlyers, minCx, maxCx, minCz, maxCz, colMask);
    }
    if (mode === 'closest') {
      return this.pickClosest(items, hitsFlyers, minCx, maxCx, minCz, maxCz, colMask);
    }
    return this.pickLast(items, hitsFlyers, minCx, maxCx, minCz, maxCz, colMask);
  }

  private pickFirst(
    items: readonly EnemyEntity[],
    hitsFlyers: boolean,
    minCx: number,
    maxCx: number,
    minCz: number,
    maxCz: number,
    colMask: number,
  ): EnemyEntity | null {
    const qb = this.queryBuf;
    const tx = qb[0];
    const tz = qb[1];
    const maxRSq = qb[4];
    const minRSq = qb[5];
    const cols = this.gridCols;
    const colsMinus1 = cols - 1;
    const rowsMinus1 = this.gridRows - 1;
    const ox = this.originX;
    const oz = this.originZ;
    const cellSize = this.cellSize;
    const head = this.head;
    const next = this.next;
    const posX = this.posX;
    const posZ = this.posZ;
    const useRowMask = this.useRowMask;
    const rowMask = this.rowMask;
    let best: EnemyEntity | null = null;

    if (this.hasEnemyMeta) {
      const cellMax = hitsFlyers ? this.cellMaxProgress : this.cellMaxGroundProgress;
      const buckets = this.pickBuckets;
      let bucketCount = 0;
      let topBucket = -1;
      let topMax = -Infinity;

      if (useRowMask) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          let mask = rowMask[cz] & colMask;
          if (mask === 0) continue;
          const cellZ0 = oz + cz * cellSize;
          const cellZ1 = cellZ0 + cellSize;
          const dzCell =
            cz > 0 && tz < cellZ0 ? cellZ0 - tz : cz < rowsMinus1 && tz > cellZ1 ? tz - cellZ1 : 0;
          const remRSq = maxRSq - dzCell * dzCell + 1e-9;
          if (remRSq < 0) continue;
          const rowBase = cz * cols;
          while (mask !== 0) {
            const cx = 31 - Math.clz32(mask & -mask);
            mask &= mask - 1;
            const b = rowBase + cx;
            const cMax = cellMax[b];
            if (cMax === -Infinity) continue;
            const cellX0 = ox + cx * cellSize;
            const cellX1 = cellX0 + cellSize;
            const dxCell =
              cx > 0 && tx < cellX0 ? cellX0 - tx : cx < colsMinus1 && tx > cellX1 ? tx - cellX1 : 0;
            if (dxCell * dxCell > remRSq) continue;
            buckets[bucketCount++] = b;
            if (cMax > topMax) {
              topMax = cMax;
              topBucket = b;
            }
          }
        }
      } else {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const cellZ0 = oz + cz * cellSize;
          const cellZ1 = cellZ0 + cellSize;
          const dzCell =
            cz > 0 && tz < cellZ0 ? cellZ0 - tz : cz < rowsMinus1 && tz > cellZ1 ? tz - cellZ1 : 0;
          const remRSq = maxRSq - dzCell * dzCell + 1e-9;
          if (remRSq < 0) continue;
          const rowBase = cz * cols;
          for (let cx = minCx; cx <= maxCx; cx++) {
            const b = rowBase + cx;
            const cMax = cellMax[b];
            if (cMax === -Infinity) continue;
            const cellX0 = ox + cx * cellSize;
            const cellX1 = cellX0 + cellSize;
            const dxCell =
              cx > 0 && tx < cellX0 ? cellX0 - tx : cx < colsMinus1 && tx > cellX1 ? tx - cellX1 : 0;
            if (dxCell * dxCell > remRSq) continue;
            buckets[bucketCount++] = b;
            if (cMax > topMax) {
              topMax = cMax;
              topBucket = b;
            }
          }
        }
      }
      if (bucketCount === 0) return null;

      const progress = this.progress;
      const flying = this.flying;
      let bestScore = -Infinity;
      let bestBucket = 0x7fffffff;

      let idx = head[topBucket];
      while (idx !== -1) {
        const score = progress[idx];
        if (score > bestScore && (hitsFlyers || flying[idx] === 0)) {
          const dx = posX[idx] - tx;
          const dz = posZ[idx] - tz;
          const dSq = dx * dx + dz * dz;
          if (dSq <= maxRSq && dSq >= minRSq) {
            const e = items[idx];
            if (e.active && e.hp > 0 && !e.burrowed) {
              bestScore = score;
              best = e;
              bestBucket = topBucket;
            }
          }
        }
        idx = next[idx];
      }
      if (bucketCount === 1) return best;

      for (let i = 0; i < bucketCount; i++) {
        const b = buckets[i];
        if (b === topBucket) continue;
        const cMax = cellMax[b];
        if (b > bestBucket) {
          if (cMax <= bestScore) continue;
          idx = head[b];
          while (idx !== -1) {
            const score = progress[idx];
            if (score > bestScore && (hitsFlyers || flying[idx] === 0)) {
              const dx = posX[idx] - tx;
              const dz = posZ[idx] - tz;
              const dSq = dx * dx + dz * dz;
              if (dSq <= maxRSq && dSq >= minRSq) {
                const e = items[idx];
                if (e.active && e.hp > 0 && !e.burrowed) {
                  bestScore = score;
                  best = e;
                  bestBucket = b;
                }
              }
            }
            idx = next[idx];
          }
        } else {
          if (cMax < bestScore) continue;
          idx = head[b];
          while (idx !== -1) {
            const score = progress[idx];
            if (
              (score > bestScore || (score === bestScore && b < bestBucket)) &&
              (hitsFlyers || flying[idx] === 0)
            ) {
              const dx = posX[idx] - tx;
              const dz = posZ[idx] - tz;
              const dSq = dx * dx + dz * dz;
              if (dSq <= maxRSq && dSq >= minRSq) {
                const e = items[idx];
                if (e.active && e.hp > 0 && !e.burrowed) {
                  bestScore = score;
                  best = e;
                  bestBucket = b;
                }
              }
            }
            idx = next[idx];
          }
        }
      }
      return best;
    }

    let bestScore = -Infinity;
    if (useRowMask) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = rowMask[cz] & colMask;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const cx = 31 - Math.clz32(mask & -mask);
          let idx = head[rowBase + cx];
          while (idx !== -1) {
            const dx = posX[idx] - tx;
            const dz = posZ[idx] - tz;
            const dSq = dx * dx + dz * dz;
            if (dSq <= maxRSq && dSq >= minRSq) {
              const e = items[idx];
              if (e.active && e.hp > 0 && !e.burrowed && (hitsFlyers || !e.flying)) {
                const score = (e.dist + e.laneProgressOffset) / (e.totalDist + e.laneProgressOffset);
                if (score > bestScore) {
                  bestScore = score;
                  best = e;
                }
              }
            }
            idx = next[idx];
          }
          mask &= mask - 1;
        }
      }
    } else {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const rowBase = cz * cols;
        for (let cx = minCx; cx <= maxCx; cx++) {
          let idx = head[rowBase + cx];
          while (idx !== -1) {
            const dx = posX[idx] - tx;
            const dz = posZ[idx] - tz;
            const dSq = dx * dx + dz * dz;
            if (dSq <= maxRSq && dSq >= minRSq) {
              const e = items[idx];
              if (e.active && e.hp > 0 && !e.burrowed && (hitsFlyers || !e.flying)) {
                const score = (e.dist + e.laneProgressOffset) / (e.totalDist + e.laneProgressOffset);
                if (score > bestScore) {
                  bestScore = score;
                  best = e;
                }
              }
            }
            idx = next[idx];
          }
        }
      }
    }
    return best;
  }

  private pickStrongest(
    items: readonly EnemyEntity[],
    hitsFlyers: boolean,
    minCx: number,
    maxCx: number,
    minCz: number,
    maxCz: number,
    colMask: number,
  ): EnemyEntity | null {
    const qb = this.queryBuf;
    const tx = qb[0];
    const tz = qb[1];
    const maxRSq = qb[4];
    const minRSq = qb[5];
    const cols = this.gridCols;
    const colsMinus1 = cols - 1;
    const rowsMinus1 = this.gridRows - 1;
    const ox = this.originX;
    const oz = this.originZ;
    const cellSize = this.cellSize;
    const head = this.head;
    const next = this.next;
    const posX = this.posX;
    const posZ = this.posZ;
    const useRowMask = this.useRowMask;
    const rowMask = this.rowMask;
    let best: EnemyEntity | null = null;
    let bestScore = -Infinity;
    let bestProgDist = -Infinity;
    const skipFlyerCells = !hitsFlyers && this.hasEnemyMeta;
    const cellMaxGround = this.cellMaxGroundProgress;
    const flying = this.flying;

    if (useRowMask) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = rowMask[cz] & colMask;
        if (mask === 0) continue;
        const cellZ0 = oz + cz * cellSize;
        const cellZ1 = cellZ0 + cellSize;
        const dzCell =
          cz > 0 && tz < cellZ0 ? cellZ0 - tz : cz < rowsMinus1 && tz > cellZ1 ? tz - cellZ1 : 0;
        const remRSq = maxRSq - dzCell * dzCell + 1e-9;
        if (remRSq < 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const cx = 31 - Math.clz32(mask & -mask);
          mask &= mask - 1;
          const b = rowBase + cx;
          if (skipFlyerCells && cellMaxGround[b] === -Infinity) continue;
          const cellX0 = ox + cx * cellSize;
          const cellX1 = cellX0 + cellSize;
          const dxCell =
            cx > 0 && tx < cellX0 ? cellX0 - tx : cx < colsMinus1 && tx > cellX1 ? tx - cellX1 : 0;
          if (dxCell * dxCell > remRSq) continue;
          let idx = head[b];
          while (idx !== -1) {
            if (!skipFlyerCells || flying[idx] === 0) {
              const dx = posX[idx] - tx;
              const dz = posZ[idx] - tz;
              const dSq = dx * dx + dz * dz;
              if (dSq <= maxRSq && dSq >= minRSq) {
                const e = items[idx];
                if (e.active && e.hp > 0 && !e.burrowed && (hitsFlyers || !e.flying)) {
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
              }
            }
            idx = next[idx];
          }
        }
      }
    } else {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const cellZ0 = oz + cz * cellSize;
        const cellZ1 = cellZ0 + cellSize;
        const dzCell =
          cz > 0 && tz < cellZ0 ? cellZ0 - tz : cz < rowsMinus1 && tz > cellZ1 ? tz - cellZ1 : 0;
        const remRSq = maxRSq - dzCell * dzCell + 1e-9;
        if (remRSq < 0) continue;
        const rowBase = cz * cols;
        for (let cx = minCx; cx <= maxCx; cx++) {
          const b = rowBase + cx;
          let idx = head[b];
          if (idx === -1 || (skipFlyerCells && cellMaxGround[b] === -Infinity)) continue;
          const cellX0 = ox + cx * cellSize;
          const cellX1 = cellX0 + cellSize;
          const dxCell =
            cx > 0 && tx < cellX0 ? cellX0 - tx : cx < colsMinus1 && tx > cellX1 ? tx - cellX1 : 0;
          if (dxCell * dxCell > remRSq) continue;
          while (idx !== -1) {
            if (!skipFlyerCells || flying[idx] === 0) {
              const dx = posX[idx] - tx;
              const dz = posZ[idx] - tz;
              const dSq = dx * dx + dz * dz;
              if (dSq <= maxRSq && dSq >= minRSq) {
                const e = items[idx];
                if (e.active && e.hp > 0 && !e.burrowed && (hitsFlyers || !e.flying)) {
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
              }
            }
            idx = next[idx];
          }
        }
      }
    }
    return best;
  }

  private pickClosest(
    items: readonly EnemyEntity[],
    hitsFlyers: boolean,
    minCx: number,
    maxCx: number,
    minCz: number,
    maxCz: number,
    colMask: number,
  ): EnemyEntity | null {
    const qb = this.queryBuf;
    const tx = qb[0];
    const tz = qb[1];
    const maxRSq = qb[4];
    const minRSq = qb[5];
    const cols = this.gridCols;
    const colsMinus1 = cols - 1;
    const rowsMinus1 = this.gridRows - 1;
    const ox = this.originX;
    const oz = this.originZ;
    const cellSize = this.cellSize;
    const head = this.head;
    const next = this.next;
    const posX = this.posX;
    const posZ = this.posZ;
    const useRowMask = this.useRowMask;
    const rowMask = this.rowMask;
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;
    const skipFlyerCells = !hitsFlyers && this.hasEnemyMeta;
    const cellMaxGround = this.cellMaxGroundProgress;
    const flying = this.flying;

    if (useRowMask) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = rowMask[cz] & colMask;
        if (mask === 0) continue;
        const cellZ0 = oz + cz * cellSize;
        const cellZ1 = cellZ0 + cellSize;
        const dzCell =
          cz > 0 && tz < cellZ0 ? cellZ0 - tz : cz < rowsMinus1 && tz > cellZ1 ? tz - cellZ1 : 0;
        const dzCellSq = dzCell * dzCell;
        const limitSq = bestScore < maxRSq ? bestScore : maxRSq;
        if (dzCellSq > limitSq + 1e-9) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const cx = 31 - Math.clz32(mask & -mask);
          mask &= mask - 1;
          const b = rowBase + cx;
          if (skipFlyerCells && cellMaxGround[b] === -Infinity) continue;
          const cellX0 = ox + cx * cellSize;
          const cellX1 = cellX0 + cellSize;
          const dxCell =
            cx > 0 && tx < cellX0 ? cellX0 - tx : cx < colsMinus1 && tx > cellX1 ? tx - cellX1 : 0;
          const curLim = bestScore < maxRSq ? bestScore : maxRSq;
          if (dxCell * dxCell + dzCellSq > curLim + 1e-9) continue;
          let idx = head[b];
          while (idx !== -1) {
            if (!skipFlyerCells || flying[idx] === 0) {
              const dx = posX[idx] - tx;
              const dz = posZ[idx] - tz;
              const dSq = dx * dx + dz * dz;
              if (dSq < bestScore && dSq <= maxRSq && dSq >= minRSq) {
                const e = items[idx];
                if (e.active && e.hp > 0 && !e.burrowed && (hitsFlyers || !e.flying)) {
                  bestScore = dSq;
                  best = e;
                }
              }
            }
            idx = next[idx];
          }
        }
      }
    } else {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const cellZ0 = oz + cz * cellSize;
        const cellZ1 = cellZ0 + cellSize;
        const dzCell =
          cz > 0 && tz < cellZ0 ? cellZ0 - tz : cz < rowsMinus1 && tz > cellZ1 ? tz - cellZ1 : 0;
        const dzCellSq = dzCell * dzCell;
        const limitSq = bestScore < maxRSq ? bestScore : maxRSq;
        if (dzCellSq > limitSq + 1e-9) continue;
        const rowBase = cz * cols;
        for (let cx = minCx; cx <= maxCx; cx++) {
          const b = rowBase + cx;
          let idx = head[b];
          if (idx === -1 || (skipFlyerCells && cellMaxGround[b] === -Infinity)) continue;
          const cellX0 = ox + cx * cellSize;
          const cellX1 = cellX0 + cellSize;
          const dxCell =
            cx > 0 && tx < cellX0 ? cellX0 - tx : cx < colsMinus1 && tx > cellX1 ? tx - cellX1 : 0;
          const curLim = bestScore < maxRSq ? bestScore : maxRSq;
          if (dxCell * dxCell + dzCellSq > curLim + 1e-9) continue;
          while (idx !== -1) {
            if (!skipFlyerCells || flying[idx] === 0) {
              const dx = posX[idx] - tx;
              const dz = posZ[idx] - tz;
              const dSq = dx * dx + dz * dz;
              if (dSq < bestScore && dSq <= maxRSq && dSq >= minRSq) {
                const e = items[idx];
                if (e.active && e.hp > 0 && !e.burrowed && (hitsFlyers || !e.flying)) {
                  bestScore = dSq;
                  best = e;
                }
              }
            }
            idx = next[idx];
          }
        }
      }
    }
    return best;
  }

  private pickLast(
    items: readonly EnemyEntity[],
    hitsFlyers: boolean,
    minCx: number,
    maxCx: number,
    minCz: number,
    maxCz: number,
    colMask: number,
  ): EnemyEntity | null {
    const qb = this.queryBuf;
    const tx = qb[0];
    const tz = qb[1];
    const maxRSq = qb[4];
    const minRSq = qb[5];
    const cols = this.gridCols;
    const colsMinus1 = cols - 1;
    const rowsMinus1 = this.gridRows - 1;
    const ox = this.originX;
    const oz = this.originZ;
    const cellSize = this.cellSize;
    const head = this.head;
    const next = this.next;
    const posX = this.posX;
    const posZ = this.posZ;
    const useRowMask = this.useRowMask;
    const rowMask = this.rowMask;
    let best: EnemyEntity | null = null;

    if (this.hasEnemyMeta) {
      const cellMin = hitsFlyers ? this.cellMinProgress : this.cellMinGroundProgress;
      const buckets = this.pickBuckets;
      let bucketCount = 0;
      let topBucket = -1;
      let topMin = Infinity;

      if (useRowMask) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          let mask = rowMask[cz] & colMask;
          if (mask === 0) continue;
          const cellZ0 = oz + cz * cellSize;
          const cellZ1 = cellZ0 + cellSize;
          const dzCell =
            cz > 0 && tz < cellZ0 ? cellZ0 - tz : cz < rowsMinus1 && tz > cellZ1 ? tz - cellZ1 : 0;
          const remRSq = maxRSq - dzCell * dzCell + 1e-9;
          if (remRSq < 0) continue;
          const rowBase = cz * cols;
          while (mask !== 0) {
            const cx = 31 - Math.clz32(mask & -mask);
            mask &= mask - 1;
            const b = rowBase + cx;
            const cMin = cellMin[b];
            if (cMin === Infinity) continue;
            const cellX0 = ox + cx * cellSize;
            const cellX1 = cellX0 + cellSize;
            const dxCell =
              cx > 0 && tx < cellX0 ? cellX0 - tx : cx < colsMinus1 && tx > cellX1 ? tx - cellX1 : 0;
            if (dxCell * dxCell > remRSq) continue;
            buckets[bucketCount++] = b;
            if (cMin < topMin) {
              topMin = cMin;
              topBucket = b;
            }
          }
        }
      } else {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const cellZ0 = oz + cz * cellSize;
          const cellZ1 = cellZ0 + cellSize;
          const dzCell =
            cz > 0 && tz < cellZ0 ? cellZ0 - tz : cz < rowsMinus1 && tz > cellZ1 ? tz - cellZ1 : 0;
          const remRSq = maxRSq - dzCell * dzCell + 1e-9;
          if (remRSq < 0) continue;
          const rowBase = cz * cols;
          for (let cx = minCx; cx <= maxCx; cx++) {
            const b = rowBase + cx;
            const cMin = cellMin[b];
            if (cMin === Infinity) continue;
            const cellX0 = ox + cx * cellSize;
            const cellX1 = cellX0 + cellSize;
            const dxCell =
              cx > 0 && tx < cellX0 ? cellX0 - tx : cx < colsMinus1 && tx > cellX1 ? tx - cellX1 : 0;
            if (dxCell * dxCell > remRSq) continue;
            buckets[bucketCount++] = b;
            if (cMin < topMin) {
              topMin = cMin;
              topBucket = b;
            }
          }
        }
      }
      if (bucketCount === 0) return null;

      const progress = this.progress;
      const flying = this.flying;
      let bestScore = Infinity;
      let bestBucket = 0x7fffffff;

      let idx = head[topBucket];
      while (idx !== -1) {
        const score = progress[idx];
        if (score < bestScore && (hitsFlyers || flying[idx] === 0)) {
          const dx = posX[idx] - tx;
          const dz = posZ[idx] - tz;
          const dSq = dx * dx + dz * dz;
          if (dSq <= maxRSq && dSq >= minRSq) {
            const e = items[idx];
            if (e.active && e.hp > 0 && !e.burrowed) {
              bestScore = score;
              best = e;
              bestBucket = topBucket;
            }
          }
        }
        idx = next[idx];
      }
      if (bucketCount === 1) return best;

      for (let i = 0; i < bucketCount; i++) {
        const b = buckets[i];
        if (b === topBucket) continue;
        const cMin = cellMin[b];
        if (b > bestBucket) {
          if (cMin >= bestScore) continue;
          idx = head[b];
          while (idx !== -1) {
            const score = progress[idx];
            if (score < bestScore && (hitsFlyers || flying[idx] === 0)) {
              const dx = posX[idx] - tx;
              const dz = posZ[idx] - tz;
              const dSq = dx * dx + dz * dz;
              if (dSq <= maxRSq && dSq >= minRSq) {
                const e = items[idx];
                if (e.active && e.hp > 0 && !e.burrowed) {
                  bestScore = score;
                  best = e;
                  bestBucket = b;
                }
              }
            }
            idx = next[idx];
          }
        } else {
          if (cMin > bestScore) continue;
          idx = head[b];
          while (idx !== -1) {
            const score = progress[idx];
            if (
              (score < bestScore || (score === bestScore && b < bestBucket)) &&
              (hitsFlyers || flying[idx] === 0)
            ) {
              const dx = posX[idx] - tx;
              const dz = posZ[idx] - tz;
              const dSq = dx * dx + dz * dz;
              if (dSq <= maxRSq && dSq >= minRSq) {
                const e = items[idx];
                if (e.active && e.hp > 0 && !e.burrowed) {
                  bestScore = score;
                  best = e;
                  bestBucket = b;
                }
              }
            }
            idx = next[idx];
          }
        }
      }
      return best;
    }

    let bestScore = Infinity;
    if (useRowMask) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = rowMask[cz] & colMask;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const cx = 31 - Math.clz32(mask & -mask);
          let idx = head[rowBase + cx];
          while (idx !== -1) {
            const dx = posX[idx] - tx;
            const dz = posZ[idx] - tz;
            const dSq = dx * dx + dz * dz;
            if (dSq <= maxRSq && dSq >= minRSq) {
              const e = items[idx];
              if (e.active && e.hp > 0 && !e.burrowed && (hitsFlyers || !e.flying)) {
                const score = (e.dist + e.laneProgressOffset) / (e.totalDist + e.laneProgressOffset);
                if (score < bestScore) {
                  bestScore = score;
                  best = e;
                }
              }
            }
            idx = next[idx];
          }
          mask &= mask - 1;
        }
      }
    } else {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const rowBase = cz * cols;
        for (let cx = minCx; cx <= maxCx; cx++) {
          let idx = head[rowBase + cx];
          while (idx !== -1) {
            const dx = posX[idx] - tx;
            const dz = posZ[idx] - tz;
            const dSq = dx * dx + dz * dz;
            if (dSq <= maxRSq && dSq >= minRSq) {
              const e = items[idx];
              if (e.active && e.hp > 0 && !e.burrowed && (hitsFlyers || !e.flying)) {
                const score = (e.dist + e.laneProgressOffset) / (e.totalDist + e.laneProgressOffset);
                if (score < bestScore) {
                  bestScore = score;
                  best = e;
                }
              }
            }
            idx = next[idx];
          }
        }
      }
    }
    return best;
  }

  /** Zero-float-boxing `queryInto` reading `(x, z, radius)` from `this.queryBuf[0..2]`. */
  queryIntoFromBuf(out: Int32Array): number {
    const qb = this.queryBuf;
    const x = qb[0];
    const z = qb[1];
    const radius = qb[2];
    if (this.insertedCount === 0 || !Number.isFinite(x) || !Number.isFinite(z) || !(radius >= 0)) {
      return 0;
    }
    const inv = this.invCellSize;
    const ox = this.originX;
    const oz = this.originZ;
    const cols = this.gridCols;
    const rows = this.gridRows;

    let minCx = Math.floor((x - radius - ox) * inv);
    if (minCx < 0) minCx = 0;
    else if (minCx >= cols) minCx = cols - 1;
    let maxCx = Math.floor((x + radius - ox) * inv);
    if (maxCx < 0) maxCx = 0;
    else if (maxCx >= cols) maxCx = cols - 1;
    let minCz = Math.floor((z - radius - oz) * inv);
    if (minCz < 0) minCz = 0;
    else if (minCz >= rows) minCz = rows - 1;
    let maxCz = Math.floor((z + radius - oz) * inv);
    if (maxCz < 0) maxCz = 0;
    else if (maxCz >= rows) maxCz = rows - 1;

    if (minCx < this.activeMinCx) minCx = this.activeMinCx;
    if (maxCx > this.activeMaxCx) maxCx = this.activeMaxCx;
    if (minCz < this.activeMinCz) minCz = this.activeMinCz;
    if (maxCz > this.activeMaxCz) maxCz = this.activeMaxCz;
    if (minCx > maxCx || minCz > maxCz) return 0;

    const head = this.head;
    const next = this.next;
    let count = 0;

    if (this.useRowMask) {
      const colMask = ((-1) << minCx) & (maxCx === 31 ? -1 : ~((-1) << (maxCx + 1)));
      const rowMask = this.rowMask;
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = rowMask[cz] & colMask;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const cx = 31 - Math.clz32(mask & -mask);
          let idx = head[rowBase + cx];
          while (idx !== -1) {
            out[count++] = idx;
            idx = next[idx];
          }
          mask &= mask - 1;
        }
      }
      return count;
    }

    for (let cz = minCz; cz <= maxCz; cz++) {
      const rowBase = cz * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        let idx = head[rowBase + cx];
        while (idx !== -1) {
          out[count++] = idx;
          idx = next[idx];
        }
      }
    }
    return count;
  }

  /**
   * Like `queryInto`, but filters by exact squared Euclidean distance `[minRSq, maxRSq]` against
   * the cached contiguous `posX`/`posZ` arrays during the cell walk. Preserves exact traversal order.
   */
  queryInRangeSq(
    x: number,
    z: number,
    radius: number,
    minRSq: number,
    maxRSq: number,
    out: Int32Array,
  ): number {
    if (this.insertedCount === 0 || !Number.isFinite(x) || !Number.isFinite(z) || !(radius >= 0)) {
      return 0;
    }
    let minCx = this.cellCoordX(x - radius);
    let maxCx = this.cellCoordX(x + radius);
    let minCz = this.cellCoordZ(z - radius);
    let maxCz = this.cellCoordZ(z + radius);

    if (minCx < this.activeMinCx) minCx = this.activeMinCx;
    if (maxCx > this.activeMaxCx) maxCx = this.activeMaxCx;
    if (minCz < this.activeMinCz) minCz = this.activeMinCz;
    if (maxCz > this.activeMaxCz) maxCz = this.activeMaxCz;
    if (minCx > maxCx || minCz > maxCz) return 0;

    const head = this.head;
    const next = this.next;
    const posX = this.posX;
    const posZ = this.posZ;
    const cols = this.gridCols;
    let count = 0;

    if (this.useRowMask) {
      const colMask = ((-1) << minCx) & (maxCx === 31 ? -1 : ~((-1) << (maxCx + 1)));
      const rowMask = this.rowMask;
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = rowMask[cz] & colMask;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const cx = 31 - Math.clz32(mask & -mask);
          let idx = head[rowBase + cx];
          while (idx !== -1) {
            const dx = posX[idx] - x;
            const dz = posZ[idx] - z;
            const dSq = dx * dx + dz * dz;
            if (dSq <= maxRSq && dSq >= minRSq) {
              out[count++] = idx;
            }
            idx = next[idx];
          }
          mask &= mask - 1;
        }
      }
      return count;
    }

    for (let cz = minCz; cz <= maxCz; cz++) {
      const rowBase = cz * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        let idx = head[rowBase + cx];
        while (idx !== -1) {
          const dx = posX[idx] - x;
          const dz = posZ[idx] - z;
          const dSq = dx * dx + dz * dz;
          if (dSq <= maxRSq && dSq >= minRSq) {
            out[count++] = idx;
          }
          idx = next[idx];
        }
      }
    }
    return count;
  }

  /**
   * Writes candidate entity indices inside the bounding cells of (x, z, radius) into a
   * pre-allocated `Int32Array` and returns the count. True zero-allocation hot query
   * (avoids V8 `Array.length = 0` backing-store reallocations).
   */
  queryInto(x: number, z: number, radius: number, out: Int32Array): number {
    if (this.insertedCount === 0 || !Number.isFinite(x) || !Number.isFinite(z) || !(radius >= 0)) {
      return 0;
    }
    let minCx = this.cellCoordX(x - radius);
    let maxCx = this.cellCoordX(x + radius);
    let minCz = this.cellCoordZ(z - radius);
    let maxCz = this.cellCoordZ(z + radius);

    if (minCx < this.activeMinCx) minCx = this.activeMinCx;
    if (maxCx > this.activeMaxCx) maxCx = this.activeMaxCx;
    if (minCz < this.activeMinCz) minCz = this.activeMinCz;
    if (maxCz > this.activeMaxCz) maxCz = this.activeMaxCz;
    if (minCx > maxCx || minCz > maxCz) return 0;

    const head = this.head;
    const next = this.next;
    const cols = this.gridCols;
    let count = 0;

    if (this.useRowMask) {
      const colMask = ((-1) << minCx) & (maxCx === 31 ? -1 : ~((-1) << (maxCx + 1)));
      const rowMask = this.rowMask;
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = rowMask[cz] & colMask;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const cx = 31 - Math.clz32(mask & -mask);
          let idx = head[rowBase + cx];
          while (idx !== -1) {
            out[count++] = idx;
            idx = next[idx];
          }
          mask &= mask - 1;
        }
      }
      return count;
    }

    for (let cz = minCz; cz <= maxCz; cz++) {
      const rowBase = cz * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        let idx = head[rowBase + cx];
        while (idx !== -1) {
          out[count++] = idx;
          idx = next[idx];
        }
      }
    }
    return count;
  }

  /**
   * Appends candidate entity indices inside the bounding cells of (x, z, radius) to `out`.
   * Caller checks exact distance squared.
   */
  query(x: number, z: number, radius: number, out: number[]): void {
    out.length = 0;
    if (this.insertedCount === 0 || !Number.isFinite(x) || !Number.isFinite(z) || !(radius >= 0)) {
      return;
    }
    let minCx = this.cellCoordX(x - radius);
    let maxCx = this.cellCoordX(x + radius);
    let minCz = this.cellCoordZ(z - radius);
    let maxCz = this.cellCoordZ(z + radius);

    if (minCx < this.activeMinCx) minCx = this.activeMinCx;
    if (maxCx > this.activeMaxCx) maxCx = this.activeMaxCx;
    if (minCz < this.activeMinCz) minCz = this.activeMinCz;
    if (maxCz > this.activeMaxCz) maxCz = this.activeMaxCz;
    if (minCx > maxCx || minCz > maxCz) return;

    const head = this.head;
    const next = this.next;
    const cols = this.gridCols;

    if (this.useRowMask) {
      const colMask = ((-1) << minCx) & (maxCx === 31 ? -1 : ~((-1) << (maxCx + 1)));
      const rowMask = this.rowMask;
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = rowMask[cz] & colMask;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const cx = 31 - Math.clz32(mask & -mask);
          let idx = head[rowBase + cx];
          while (idx !== -1) {
            out.push(idx);
            idx = next[idx];
          }
          mask &= mask - 1;
        }
      }
      return;
    }

    for (let cz = minCz; cz <= maxCz; cz++) {
      const rowBase = cz * cols;
      for (let cx = minCx; cx <= maxCx; cx++) {
        let idx = head[rowBase + cx];
        while (idx !== -1) {
          out.push(idx);
          idx = next[idx];
        }
      }
    }
  }
}
