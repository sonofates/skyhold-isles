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
  /** Zero-boxing query argument buffer: `[x, z, radius, minRSq, maxRSq]`. */
  readonly queryBuf = new Float64Array(5);
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly gridCols: number;
  private readonly gridRows: number;
  private readonly originX: number;
  private readonly originZ: number;
  private readonly head: Int32Array;
  private readonly next: Int32Array;
  private readonly insertedIndices: Int32Array;
  private readonly rowMask: Uint32Array;
  private readonly useRowMask: boolean;
  /** Contiguous position cache matching the latest `insert` / `updatePos` for each pool index. */
  readonly posX: Float64Array;
  readonly posZ: Float64Array;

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

    this.head = new Int32Array(this.gridCols * this.gridRows);
    this.head.fill(-1);
    this.next = new Int32Array(safeMax);
    this.next.fill(UNLINKED);
    this.insertedIndices = new Int32Array(safeMax);
    this.posX = new Float64Array(safeMax);
    this.posZ = new Float64Array(safeMax);
    this.useRowMask = this.gridCols <= 32;
    this.rowMask = new Uint32Array(this.useRowMask ? this.gridRows : 0);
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
    if (count === 0) return;
    const cols = this.gridCols;
    const head = this.head;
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
          head[rowBase + cx] = -1;
          mask &= mask - 1;
        }
      }
    } else {
      for (let cz = this.activeMinCz; cz <= this.activeMaxCz; cz++) {
        const rowBase = cz * cols;
        for (let cx = this.activeMinCx; cx <= this.activeMaxCx; cx++) {
          head[rowBase + cx] = -1;
        }
      }
    }

    const next = this.next;
    const inserted = this.insertedIndices;
    for (let i = 0; i < count; i++) {
      next[inserted[i]] = UNLINKED;
    }
    this.insertedCount = 0;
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
      this.rowMask[cz] = (this.rowMask[cz] | (1 << cx)) >>> 0;
    }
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
      this.rowMask[cz] = (this.rowMask[cz] | (1 << cx)) >>> 0;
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
    const tx = tower.x;
    const tz = tower.z;
    const maxR =
      stats.range *
      (1 + tower.auraRange + (tower.heroRangeBonus ?? 0)) *
      (1 - (tower.rangeCut ?? 0));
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

    const maxRSq = maxR * maxR;
    const minR = stats.minRange;
    const minRSq = minR * minR;
    const head = this.head;
    const next = this.next;
    const posX = this.posX;
    const posZ = this.posZ;
    const useRowMask = this.useRowMask;
    const rowMask = this.rowMask;
    const colMask = useRowMask
      ? (((minCx === 0 ? 0xffffffff : ~((1 << minCx) - 1)) >>> 0) &
          ((maxCx === 31 ? 0xffffffff : (1 << (maxCx + 1)) - 1) >>> 0)) >>>
        0
      : 0;

    const mode = tower.targetingMode;
    let best: EnemyEntity | null = null;

    if (mode === 'first') {
      let bestScore = -Infinity;
      if (useRowMask) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          let mask = (rowMask[cz] & colMask) >>> 0;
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

    if (mode === 'strongest') {
      let bestScore = -Infinity;
      let bestProgDist = -Infinity;
      if (useRowMask) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          let mask = (rowMask[cz] & colMask) >>> 0;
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
              idx = next[idx];
            }
          }
        }
      }
      return best;
    }

    if (mode === 'closest') {
      let bestScore = Infinity;
      if (useRowMask) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          let mask = (rowMask[cz] & colMask) >>> 0;
          if (mask === 0) continue;
          const rowBase = cz * cols;
          while (mask !== 0) {
            const cx = 31 - Math.clz32(mask & -mask);
            let idx = head[rowBase + cx];
            while (idx !== -1) {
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
              if (dSq < bestScore && dSq <= maxRSq && dSq >= minRSq) {
                const e = items[idx];
                if (e.active && e.hp > 0 && !e.burrowed && (hitsFlyers || !e.flying)) {
                  bestScore = dSq;
                  best = e;
                }
              }
              idx = next[idx];
            }
          }
        }
      }
      return best;
    }

    // mode === 'last'
    let bestScore = Infinity;
    if (useRowMask) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = (rowMask[cz] & colMask) >>> 0;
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
      const loMask = minCx === 0 ? 0xffffffff : (~((1 << minCx) - 1)) >>> 0;
      const hiMask = maxCx === 31 ? 0xffffffff : ((1 << (maxCx + 1)) - 1) >>> 0;
      const colMask = (loMask & hiMask) >>> 0;
      const rowMask = this.rowMask;
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = (rowMask[cz] & colMask) >>> 0;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const lowBit = mask & -mask;
          const cx = 31 - Math.clz32(lowBit);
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
      const loMask = minCx === 0 ? 0xffffffff : (~((1 << minCx) - 1)) >>> 0;
      const hiMask = maxCx === 31 ? 0xffffffff : ((1 << (maxCx + 1)) - 1) >>> 0;
      const colMask = (loMask & hiMask) >>> 0;
      const rowMask = this.rowMask;
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = (rowMask[cz] & colMask) >>> 0;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const lowBit = mask & -mask;
          const cx = 31 - Math.clz32(lowBit);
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
      const loMask = minCx === 0 ? 0xffffffff : (~((1 << minCx) - 1)) >>> 0;
      const hiMask = maxCx === 31 ? 0xffffffff : ((1 << (maxCx + 1)) - 1) >>> 0;
      const colMask = (loMask & hiMask) >>> 0;
      const rowMask = this.rowMask;
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = (rowMask[cz] & colMask) >>> 0;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const lowBit = mask & -mask;
          const cx = 31 - Math.clz32(lowBit);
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
      const loMask = minCx === 0 ? 0xffffffff : (~((1 << minCx) - 1)) >>> 0;
      const hiMask = maxCx === 31 ? 0xffffffff : ((1 << (maxCx + 1)) - 1) >>> 0;
      const colMask = (loMask & hiMask) >>> 0;
      const rowMask = this.rowMask;
      for (let cz = minCz; cz <= maxCz; cz++) {
        let mask = (rowMask[cz] & colMask) >>> 0;
        if (mask === 0) continue;
        const rowBase = cz * cols;
        while (mask !== 0) {
          const lowBit = mask & -mask;
          const cx = 31 - Math.clz32(lowBit);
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
