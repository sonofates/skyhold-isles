import type { GridCoord, Vec3 } from '../core/types.ts';
import { BALANCE } from '../data/balance.ts';
import type { WorldPoint } from '../data/levels/index.ts';
import { gridToWorldX, gridToWorldZ } from './grid.ts';

interface PathPoint {
  x: number;
  y: number;
  z: number;
  cumDist: number;
}

export interface PathPoseOut {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const NEAREST_CHUNK_SIZE = 8;

export class CompiledPath {
  readonly points: PathPoint[];
  readonly totalLength: number;

  private readonly xs: Float64Array;
  private readonly ys: Float64Array;
  private readonly zs: Float64Array;
  private readonly cumDists: Float64Array;
  private readonly segCount: number;
  private readonly segLens: Float64Array;
  private readonly segYaws: Float64Array;
  private readonly segAbx: Float64Array;
  private readonly segAbz: Float64Array;
  private readonly segLenSq: Float64Array;
  private readonly chunkCount: number;
  private readonly chunkMinX: Float64Array;
  private readonly chunkMaxX: Float64Array;
  private readonly chunkMinZ: Float64Array;
  private readonly chunkMaxZ: Float64Array;

  /** Polyline already in world units (2D plot maps); `cols`/`rows` are ignored. */
  static fromWorld(points: readonly WorldPoint[], yLevel: number, bevelCorners: boolean): CompiledPath {
    return new CompiledPath({ world: points }, 0, 0, yLevel, bevelCorners);
  }

  constructor(
    waypoints: readonly GridCoord[] | { readonly world: readonly WorldPoint[] },
    cols: number,
    rows: number,
    yLevel: number,
    bevelCorners: boolean,
  ) {
    const raw: Array<{ x: number; y: number; z: number }> = [];
    if ('world' in waypoints) {
      const pts = waypoints.world;
      for (let i = 0; i < pts.length; i++) raw.push({ x: pts[i].x, y: yLevel, z: pts[i].z });
    } else {
      for (let i = 0; i < waypoints.length; i++) {
        raw.push({
          x: gridToWorldX(waypoints[i].col, cols),
          y: yLevel,
          z: gridToWorldZ(waypoints[i].row, rows),
        });
      }
    }

    const smoothed: Array<{ x: number; y: number; z: number }> = [];
    if (bevelCorners && raw.length >= 3) {
      smoothed.push(raw[0]);
      const bevelDist = BALANCE.tileSize * 0.34;
      for (let i = 1; i < raw.length - 1; i++) {
        const prev = raw[i - 1];
        const curr = raw[i];
        const next = raw[i + 1];

        const dx1 = curr.x - prev.x;
        const dz1 = curr.z - prev.z;
        const len1 = Math.hypot(dx1, dz1) || 1;

        const dx2 = next.x - curr.x;
        const dz2 = next.z - curr.z;
        const len2 = Math.hypot(dx2, dz2) || 1;

        const b1 = Math.min(bevelDist, len1 * 0.42);
        const b2 = Math.min(bevelDist, len2 * 0.42);

        const pIn = {
          x: curr.x - (dx1 / len1) * b1,
          y: yLevel,
          z: curr.z - (dz1 / len1) * b1,
        };
        const pOut = {
          x: curr.x + (dx2 / len2) * b2,
          y: yLevel,
          z: curr.z + (dz2 / len2) * b2,
        };
        const pMid = {
          x: (pIn.x + curr.x * 2 + pOut.x) * 0.25,
          y: yLevel,
          z: (pIn.z + curr.z * 2 + pOut.z) * 0.25,
        };

        smoothed.push(pIn, pMid, pOut);
      }
      smoothed.push(raw[raw.length - 1]);
    } else {
      for (let i = 0; i < raw.length; i++) {
        smoothed.push(raw[i]);
      }
    }

    const n = smoothed.length;
    this.points = new Array<PathPoint>(n);
    this.xs = new Float64Array(n);
    this.ys = new Float64Array(n);
    this.zs = new Float64Array(n);
    this.cumDists = new Float64Array(n);

    let cum = 0;
    for (let i = 0; i < n; i++) {
      const p = smoothed[i];
      if (i > 0) {
        const prev = smoothed[i - 1];
        cum += Math.hypot(p.x - prev.x, p.z - prev.z);
      }
      this.points[i] = { x: p.x, y: p.y, z: p.z, cumDist: cum };
      this.xs[i] = p.x;
      this.ys[i] = p.y;
      this.zs[i] = p.z;
      this.cumDists[i] = cum;
    }
    this.totalLength = cum;

    const segCount = Math.max(0, n - 1);
    this.segCount = segCount;
    this.segLens = new Float64Array(segCount);
    this.segYaws = new Float64Array(segCount);
    this.segAbx = new Float64Array(segCount);
    this.segAbz = new Float64Array(segCount);
    this.segLenSq = new Float64Array(segCount);

    for (let i = 0; i < segCount; i++) {
      const abx = this.xs[i + 1] - this.xs[i];
      const abz = this.zs[i + 1] - this.zs[i];
      this.segAbx[i] = abx;
      this.segAbz[i] = abz;
      this.segLenSq[i] = abx * abx + abz * abz;
      this.segLens[i] = Math.max(0.0001, this.cumDists[i + 1] - this.cumDists[i]);
      this.segYaws[i] = Math.atan2(abx, abz);
    }

    const chunkCount = Math.ceil(segCount / NEAREST_CHUNK_SIZE);
    this.chunkCount = chunkCount;
    this.chunkMinX = new Float64Array(chunkCount);
    this.chunkMaxX = new Float64Array(chunkCount);
    this.chunkMinZ = new Float64Array(chunkCount);
    this.chunkMaxZ = new Float64Array(chunkCount);

    for (let c = 0; c < chunkCount; c++) {
      const start = c * NEAREST_CHUNK_SIZE;
      const end = Math.min(segCount, start + NEAREST_CHUNK_SIZE);
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = start; i <= end; i++) {
        const px = this.xs[i];
        const pz = this.zs[i];
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
      this.chunkMinX[c] = minX;
      this.chunkMaxX[c] = maxX;
      this.chunkMinZ[c] = minZ;
      this.chunkMaxZ[c] = maxZ;
    }
  }

  /**
   * Path distance of the point on the path closest to (x, z) in the ground plane. Zero-alloc.
   * Ties resolve to the earliest segment so results are deterministic.
   */
  nearestDist(x: number, z: number): number {
    const segCount = this.segCount;
    if (segCount === 0 || !Number.isFinite(x) || !Number.isFinite(z)) return 0;
    const xs = this.xs;
    const zs = this.zs;
    const cumDists = this.cumDists;
    const segAbx = this.segAbx;
    const segAbz = this.segAbz;
    const segLenSq = this.segLenSq;
    const chunkCount = this.chunkCount;
    const chunkMinX = this.chunkMinX;
    const chunkMaxX = this.chunkMaxX;
    const chunkMinZ = this.chunkMinZ;
    const chunkMaxZ = this.chunkMaxZ;

    let bestDistSq = Infinity;
    let bestCum = 0;

    for (let c = 0; c < chunkCount; c++) {
      const cMinX = chunkMinX[c];
      const cMaxX = chunkMaxX[c];
      const cMinZ = chunkMinZ[c];
      const cMaxZ = chunkMaxZ[c];
      const cdx = x < cMinX ? cMinX - x : x > cMaxX ? x - cMaxX : 0;
      const cdz = z < cMinZ ? cMinZ - z : z > cMaxZ ? z - cMaxZ : 0;
      if (cdx * cdx + cdz * cdz >= bestDistSq) continue;

      const start = c * NEAREST_CHUNK_SIZE;
      const end = start + NEAREST_CHUNK_SIZE < segCount ? start + NEAREST_CHUNK_SIZE : segCount;
      for (let i = start; i < end; i++) {
        const ax = xs[i];
        const az = zs[i];
        const abx = segAbx[i];
        const abz = segAbz[i];
        const lenSq = segLenSq[i];
        let t = lenSq > 1e-9 ? ((x - ax) * abx + (z - az) * abz) / lenSq : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = ax + abx * t;
        const pz = az + abz * t;
        const dx = x - px;
        const dz = z - pz;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq - 1e-9) {
          bestDistSq = dSq;
          bestCum = cumDists[i] + (cumDists[i + 1] - cumDists[i]) * t;
        }
      }
    }
    return bestCum;
  }

  private findSegment(distance: number): number {
    const cumDists = this.cumDists;
    let lo = 0;
    let hi = this.segCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cumDists[mid + 1] < distance) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return lo;
  }

  /**
   * Zero-alloc sample of world position & yaw along path distance using a monotonic segment hint.
   * Returns the integer segment index (Smi, no float boxing) and writes `x, y, z, yaw` to `out`.
   */
  sampleWithHint(distance: number, hintSeg: number, out: PathPoseOut): number {
    const n = this.xs.length;
    if (n === 0) {
      out.x = 0;
      out.y = 0;
      out.z = 0;
      out.yaw = 0;
      return 0;
    }
    if (n === 1 || !(distance > 0)) {
      out.x = this.xs[0];
      out.y = this.ys[0];
      out.z = this.zs[0];
      out.yaw = this.segCount > 0 ? this.segYaws[0] : 0;
      return 0;
    }
    const segCount = this.segCount;
    if (distance >= this.totalLength) {
      const last = n - 1;
      out.x = this.xs[last];
      out.y = this.ys[last];
      out.z = this.zs[last];
      out.yaw = this.segYaws[segCount - 1];
      return segCount - 1;
    }

    const cumDists = this.cumDists;
    let segIdx: number;
    if (
      hintSeg >= 0 &&
      hintSeg < segCount &&
      cumDists[hintSeg + 1] >= distance &&
      (hintSeg === 0 || cumDists[hintSeg] < distance)
    ) {
      segIdx = hintSeg;
    } else if (
      hintSeg >= 0 &&
      hintSeg + 1 < segCount &&
      cumDists[hintSeg + 1] < distance &&
      cumDists[hintSeg + 2] >= distance
    ) {
      segIdx = hintSeg + 1;
    } else {
      segIdx = this.findSegment(distance);
    }

    const t = (distance - cumDists[segIdx]) / this.segLens[segIdx];
    const ax = this.xs[segIdx];
    const ay = this.ys[segIdx];
    const az = this.zs[segIdx];
    out.x = ax + (this.xs[segIdx + 1] - ax) * t;
    out.y = ay + (this.ys[segIdx + 1] - ay) * t;
    out.z = az + (this.zs[segIdx + 1] - az) * t;
    out.yaw = this.segYaws[segIdx];
    return segIdx;
  }

  /**
   * Zero-alloc sample of world position & yaw along path distance.
   */
  sample(distance: number, outPos: Vec3): number {
    const n = this.xs.length;
    if (n === 0) {
      outPos.x = 0;
      outPos.y = 0;
      outPos.z = 0;
      return 0;
    }
    if (n === 1 || !(distance > 0)) {
      outPos.x = this.xs[0];
      outPos.y = this.ys[0];
      outPos.z = this.zs[0];
      return this.segCount > 0 ? this.segYaws[0] : 0;
    }
    const segCount = this.segCount;
    if (distance >= this.totalLength) {
      const last = n - 1;
      outPos.x = this.xs[last];
      outPos.y = this.ys[last];
      outPos.z = this.zs[last];
      return this.segYaws[segCount - 1];
    }

    const segIdx = this.findSegment(distance);
    const t = (distance - this.cumDists[segIdx]) / this.segLens[segIdx];
    const ax = this.xs[segIdx];
    const ay = this.ys[segIdx];
    const az = this.zs[segIdx];
    outPos.x = ax + (this.xs[segIdx + 1] - ax) * t;
    outPos.y = ay + (this.ys[segIdx + 1] - ay) * t;
    outPos.z = az + (this.zs[segIdx + 1] - az) * t;
    return this.segYaws[segIdx];
  }
}
