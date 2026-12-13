import * as dm from './dmath.ts';
import type { Vec3 } from '../core/types.ts';
import { HERO_RULES } from '../data/heroes.ts';
import type { CompiledPath, NearestPointOut } from './path.ts';

export interface GroundWaypoint {
  readonly x: number;
  readonly z: number;
}

export interface GroundClampResult {
  x: number;
  z: number;
  roadX: number;
  roadZ: number;
  lane: number;
  dist: number;
}

interface GraphEdge {
  readonly to: number;
  readonly cost: number;
}

interface GraphNode {
  readonly x: number;
  readonly z: number;
  readonly lane: number;
  readonly edges: GraphEdge[];
}

const SAMPLE_STEP = 0.65;
const JUNCTION_DIST = 1.05;
const DIRECT_SAMPLE_STEP = 0.25;
const MAX_ROAD_JUMP = JUNCTION_DIST + 0.35;
const NODE_CHUNK_SIZE = 8;
const REACH_CACHE_SLOTS = 8;
const _v: Vec3 = { x: 0, y: 0, z: 0 };
const _v2: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * Undirected road graph built from a level's ground polylines (`groundPath` + `extraGroundPaths`).
 * Routes hero movement commands cleanly along roads, bridges, and lane merge junctions without
 * cutting across chasms, cliffs, or tower plots. Deterministic and zero-RNG.
 */
export class GroundGraph {
  readonly nodes: readonly GraphNode[];
  /** Zero-boxing argument buffer: `[ax, az, bx, bz, maxGraphDist]` or `[wantX, wantZ, maxOffRoad]`. */
  readonly queryBuf = new Float64Array(5);
  private readonly paths: readonly CompiledPath[];
  private readonly nodeX: Float64Array;
  private readonly nodeZ: Float64Array;
  private readonly nodeChunkCount: number;
  private readonly nodeChunkMinX: Float64Array;
  private readonly nodeChunkMaxX: Float64Array;
  private readonly nodeChunkMinZ: Float64Array;
  private readonly nodeChunkMaxZ: Float64Array;
  private readonly distBuf: Float64Array;
  private readonly prevBuf: Int32Array;
  private readonly visitedBuf: Uint8Array;
  private readonly walkDistBuf: Float64Array;
  private readonly walkVisitedBuf: Uint8Array;
  private readonly walkTouched: Int32Array;
  private readonly walkHeapNode: Int32Array;
  private readonly walkHeapDist: Float64Array;
  /** 8-slot pure reachability cache keyed by `(startIdx, maxGraphDist)` for `areNodesLocallyConnected`. */
  private readonly reachCacheStart = new Int32Array(REACH_CACHE_SLOTS).fill(-1);
  private readonly reachCacheLimit = new Float64Array(REACH_CACHE_SLOTS);
  private readonly reachCacheBits: Array<Uint8Array | null> = new Array<Uint8Array | null>(
    REACH_CACHE_SLOTS,
  ).fill(null);
  private reachCacheNext = 0;
  /** 8-slot pure cache for unbounded `clampToGroundOut(x, z, Infinity)` queries. */
  private readonly clampCacheX = new Float64Array(8);
  private readonly clampCacheZ = new Float64Array(8);
  private readonly clampCacheRoadX = new Float64Array(8);
  private readonly clampCacheRoadZ = new Float64Array(8);
  private readonly clampCacheLane = new Int32Array(8);
  private readonly clampCacheDist = new Float64Array(8);
  private clampCacheNext = 0;
  private readonly nearestScratch: NearestPointOut = {
    x: 0,
    z: 0,
    dist: 0,
    distSq: 0,
    projX: 0,
    projZ: 0,
  };
  private readonly findClampDest: GroundClampResult = { x: 0, z: 0, roadX: 0, roadZ: 0, lane: 0, dist: 0 };
  private readonly findClampFrom: GroundClampResult = { x: 0, z: 0, roadX: 0, roadZ: 0, lane: 0, dist: 0 };
  private readonly segClampA: GroundClampResult = { x: 0, z: 0, roadX: 0, roadZ: 0, lane: 0, dist: 0 };
  private readonly segClampB: GroundClampResult = { x: 0, z: 0, roadX: 0, roadZ: 0, lane: 0, dist: 0 };
  private readonly walkClampPrev: GroundClampResult = { x: 0, z: 0, roadX: 0, roadZ: 0, lane: 0, dist: 0 };
  private readonly walkClampCur: GroundClampResult = { x: 0, z: 0, roadX: 0, roadZ: 0, lane: 0, dist: 0 };
  private readonly chainScratch: number[] = [];

  constructor(groundPaths: readonly CompiledPath[]) {
    this.paths = groundPaths;
    const nodes: GraphNode[] = [];

    for (let lane = 0; lane < groundPaths.length; lane++) {
      const path = groundPaths[lane];
      if (path.totalLength <= 0) continue;
      const steps = dm.max(1, dm.ceil(path.totalLength / SAMPLE_STEP));
      let prevIdx = -1;
      for (let s = 0; s <= steps; s++) {
        const d = dm.min(path.totalLength, (s / steps) * path.totalLength);
        path.sample(d, _v);
        const idx = nodes.length;
        nodes.push({ x: _v.x, z: _v.z, lane, edges: [] });
        if (prevIdx >= 0) {
          const prev = nodes[prevIdx];
          const cost = dm.hypot(_v.x - prev.x, _v.z - prev.z);
          prev.edges.push({ to: idx, cost });
          nodes[idx].edges.push({ to: prevIdx, cost });
        }
        prevIdx = idx;
      }
    }

    // Link cross-lane junctions and closely kissing switchbacks.
    const jSq = JUNCTION_DIST * JUNCTION_DIST;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        if (a.lane === b.lane && j === i + 1) continue;
        // On the same lane, only bridge true self-crossings (not adjacent samples along a curve).
        if (a.lane === b.lane && j - i < 5) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq <= jSq) {
          const cost = Math.sqrt(dSq);
          a.edges.push({ to: j, cost });
          b.edges.push({ to: i, cost });
        }
      }
    }

    this.nodes = nodes;
    const nodeCount = nodes.length;
    this.nodeX = new Float64Array(nodeCount);
    this.nodeZ = new Float64Array(nodeCount);
    for (let i = 0; i < nodeCount; i++) {
      this.nodeX[i] = nodes[i].x;
      this.nodeZ[i] = nodes[i].z;
    }
    const chunkCount = dm.ceil(nodeCount / NODE_CHUNK_SIZE);
    this.nodeChunkCount = chunkCount;
    this.nodeChunkMinX = new Float64Array(chunkCount);
    this.nodeChunkMaxX = new Float64Array(chunkCount);
    this.nodeChunkMinZ = new Float64Array(chunkCount);
    this.nodeChunkMaxZ = new Float64Array(chunkCount);
    for (let c = 0; c < chunkCount; c++) {
      const start = c * NODE_CHUNK_SIZE;
      const end = dm.min(nodeCount, start + NODE_CHUNK_SIZE);
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = start; i < end; i++) {
        const nx = this.nodeX[i];
        const nz = this.nodeZ[i];
        if (nx < minX) minX = nx;
        if (nx > maxX) maxX = nx;
        if (nz < minZ) minZ = nz;
        if (nz > maxZ) maxZ = nz;
      }
      this.nodeChunkMinX[c] = minX;
      this.nodeChunkMaxX[c] = maxX;
      this.nodeChunkMinZ[c] = minZ;
      this.nodeChunkMaxZ[c] = maxZ;
    }

    this.distBuf = new Float64Array(nodeCount);
    this.prevBuf = new Int32Array(nodeCount);
    this.visitedBuf = new Uint8Array(nodeCount);
    this.walkDistBuf = new Float64Array(nodeCount);
    this.walkDistBuf.fill(Infinity);
    this.walkVisitedBuf = new Uint8Array(nodeCount);
    this.walkTouched = new Int32Array(nodeCount);
    const heapCap = dm.max(64, nodeCount * 4);
    this.walkHeapNode = new Int32Array(heapCap);
    this.walkHeapDist = new Float64Array(heapCap);
    this.clampCacheX.fill(NaN);
    this.clampCacheZ.fill(NaN);
  }

  /** Castle threshold position where the hero spawns at run start and respawns after death. */
  castleSpawnPoint(): { x: number; z: number; yaw: number } {
    const main = this.paths[0];
    if (!main || main.totalLength <= 0) return { x: 0, z: 0, yaw: 0 };
    const dist = dm.max(0, main.totalLength - HERO_RULES.castleSpawnBackoff);
    const roadYaw = main.sample(dist, _v);
    // Face back down the road toward approaching enemies.
    let yaw = roadYaw + dm.PI;
    if (yaw > dm.PI) yaw -= dm.PI * 2;
    return { x: _v.x, z: _v.z, yaw };
  }

  /**
   * Zero-allocation, zero-float-boxing clamp reading `(queryBuf[0], queryBuf[1], queryBuf[2])`
   * = `(wantX, wantZ, maxOffRoad)` and writing into `out`.
   */
  clampFromBuf(out: GroundClampResult): GroundClampResult {
    const buf = this.queryBuf;
    return this.clampCore(buf[0], buf[1], buf[2], out);
  }

  /**
   * Zero-allocation clamp of `(wantX, wantZ)` onto the road or its shoulder verge into `out`.
   */
  clampToGroundOut(
    wantX: number,
    wantZ: number,
    maxOffRoad: number,
    out: GroundClampResult,
  ): GroundClampResult {
    return this.clampCore(wantX, wantZ, maxOffRoad, out);
  }

  private clampCore(
    wantX: number,
    wantZ: number,
    maxOffRoad: number,
    out: GroundClampResult,
  ): GroundClampResult {
    if (!Number.isFinite(wantX) || !Number.isFinite(wantZ)) {
      const n0 = this.nodes[0];
      const fx = n0 ? n0.x : 0;
      const fz = n0 ? n0.z : 0;
      out.x = fx;
      out.z = fz;
      out.roadX = fx;
      out.roadZ = fz;
      out.lane = n0 ? n0.lane : 0;
      out.dist = 0;
      return out;
    }

    if (maxOffRoad === Infinity) {
      const cx = this.clampCacheX;
      const cz = this.clampCacheZ;
      for (let i = 0; i < 8; i++) {
        if (cx[i] === wantX && cz[i] === wantZ) {
          out.x = wantX;
          out.z = wantZ;
          out.roadX = this.clampCacheRoadX[i];
          out.roadZ = this.clampCacheRoadZ[i];
          out.lane = this.clampCacheLane[i];
          out.dist = this.clampCacheDist[i];
          return out;
        }
      }
    }

    let bestLane = 0;
    let bestDist = 0;
    let bestRoadX = wantX;
    let bestRoadZ = wantZ;
    let bestSq = Infinity;
    const ns = this.nearestScratch;
    ns.x = wantX;
    ns.z = wantZ;

    for (let lane = 0; lane < this.paths.length; lane++) {
      const path = this.paths[lane];
      if (path.points.length === 0) continue;
      path.nearestPointInto(ns);
      const dSq = ns.distSq;
      if (dSq < bestSq - 1e-9) {
        bestSq = dSq;
        bestLane = lane;
        bestDist = ns.dist;
        bestRoadX = ns.projX;
        bestRoadZ = ns.projZ;
      }
    }

    out.roadX = bestRoadX;
    out.roadZ = bestRoadZ;
    out.lane = bestLane;
    out.dist = bestDist;

    if (maxOffRoad === Infinity) {
      const slot = this.clampCacheNext;
      this.clampCacheNext = (slot + 1) & 7;
      this.clampCacheX[slot] = wantX;
      this.clampCacheZ[slot] = wantZ;
      this.clampCacheRoadX[slot] = bestRoadX;
      this.clampCacheRoadZ[slot] = bestRoadZ;
      this.clampCacheLane[slot] = bestLane;
      this.clampCacheDist[slot] = bestDist;
      out.x = wantX;
      out.z = wantZ;
      return out;
    }

    const safeMaxOff =
      maxOffRoad === Infinity
        ? Infinity
        : Number.isFinite(maxOffRoad)
          ? dm.max(0, maxOffRoad)
          : HERO_RULES.maxOffRoadDist;
    const offset = Math.sqrt(bestSq);
    if (!Number.isFinite(offset) || offset <= safeMaxOff || offset < 1e-9) {
      out.x = wantX;
      out.z = wantZ;
      return out;
    }
    const scale = safeMaxOff / offset;
    out.x = bestRoadX + (wantX - bestRoadX) * scale;
    out.z = bestRoadZ + (wantZ - bestRoadZ) * scale;
    return out;
  }

  /**
   * Clamps an arbitrary world point `(wantX, wantZ)` onto the road or its shoulder verge
   * (within `maxOffRoad` of the nearest road segment across all ground lanes).
   */
  clampToGround(
    wantX: number,
    wantZ: number,
    maxOffRoad: number = HERO_RULES.maxOffRoadDist,
  ): GroundClampResult {
    return this.clampCore(
      wantX,
      wantZ,
      maxOffRoad,
      { x: 0, z: 0, roadX: 0, roadZ: 0, lane: 0, dist: 0 },
    );
  }

  private nearestNodeIndex(x: number, z: number): number {
    const nodeCount = this.nodeX.length;
    if (nodeCount === 0) return -1;
    const nodeX = this.nodeX;
    const nodeZ = this.nodeZ;
    const chunkCount = this.nodeChunkCount;
    const cMinX = this.nodeChunkMinX;
    const cMaxX = this.nodeChunkMaxX;
    const cMinZ = this.nodeChunkMinZ;
    const cMaxZ = this.nodeChunkMaxZ;

    // Pass 1: closest node chunk AABB -> tight upper bound.
    let bestC = 0;
    let minChunkSq = Infinity;
    for (let c = 0; c < chunkCount; c++) {
      const cdx = x < cMinX[c] ? cMinX[c] - x : x > cMaxX[c] ? x - cMaxX[c] : 0;
      const cdz = z < cMinZ[c] ? cMinZ[c] - z : z > cMaxZ[c] ? z - cMaxZ[c] : 0;
      const cSq = cdx * cdx + cdz * cdz;
      if (cSq < minChunkSq) {
        minChunkSq = cSq;
        bestC = c;
        if (cSq === 0) break;
      }
    }

    let ubSq = Infinity;
    {
      const start = bestC * NODE_CHUNK_SIZE;
      const end = start + NODE_CHUNK_SIZE < nodeCount ? start + NODE_CHUNK_SIZE : nodeCount;
      for (let i = start; i < end; i++) {
        const dx = nodeX[i] - x;
        const dz = nodeZ[i] - z;
        const dSq = dx * dx + dz * dz;
        if (dSq < ubSq) ubSq = dSq;
      }
    }

    // Pass 2: exact ascending order over candidate chunks (preserves 1e-9 earliest-node tie-break).
    const pruneLimit = ubSq + 1e-5;
    let best = -1;
    let bestSq = Infinity;
    for (let c = 0; c < chunkCount; c++) {
      const cdx = x < cMinX[c] ? cMinX[c] - x : x > cMaxX[c] ? x - cMaxX[c] : 0;
      const cdz = z < cMinZ[c] ? cMinZ[c] - z : z > cMaxZ[c] ? z - cMaxZ[c] : 0;
      const cSq = cdx * cdx + cdz * cdz;
      if (cSq > pruneLimit || cSq >= bestSq) continue;
      const start = c * NODE_CHUNK_SIZE;
      const end = start + NODE_CHUNK_SIZE < nodeCount ? start + NODE_CHUNK_SIZE : nodeCount;
      for (let i = start; i < end; i++) {
        const dx = nodeX[i] - x;
        const dz = nodeZ[i] - z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestSq - 1e-9) {
          bestSq = dSq;
          best = i;
        }
      }
    }
    return best;
  }

  /**
   * Zero-float-boxing connectivity check reading `queryBuf = [ax, az, bx, bz, maxGraphDist]`.
   */
  isLocallyConnectedFromBuf(): boolean {
    const buf = this.queryBuf;
    const ax = buf[0];
    const az = buf[1];
    const bx = buf[2];
    const bz = buf[3];
    const maxGraphDist = buf[4];
    if (!Number.isFinite(ax) || !Number.isFinite(az) || !Number.isFinite(bx) || !Number.isFinite(bz)) {
      return false;
    }
    if (this.nodes.length === 0) return true;
    const ca = this.clampCore(ax, az, Infinity, this.walkClampPrev);
    const cb = this.clampCore(bx, bz, Infinity, this.walkClampCur);
    if (ca.lane === cb.lane && dm.abs(ca.dist - cb.dist) <= maxGraphDist) {
      return true;
    }
    return this.areNodeIndicesLocallyConnected(
      this.nearestNodeIndex(ca.roadX, ca.roadZ),
      this.nearestNodeIndex(cb.roadX, cb.roadZ),
      maxGraphDist,
    );
  }

  /**
   * True when the road points nearest `(ax, az)` and `(bx, bz)` are connected within `maxGraphDist`
   * along the walkable `GroundGraph` (same road bend or local merge junction — never across an
   * unconnected canyon, river chasm, or long hairpin switchback). Deterministic, zero-allocation.
   */
  isLocallyConnected(ax: number, az: number, bx: number, bz: number, maxGraphDist: number): boolean {
    const buf = this.queryBuf;
    buf[0] = ax;
    buf[1] = az;
    buf[2] = bx;
    buf[3] = bz;
    buf[4] = maxGraphDist;
    return this.isLocallyConnectedFromBuf();
  }

  private areNodesLocallyConnected(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    maxGraphDist: number,
  ): boolean {
    return this.areNodeIndicesLocallyConnected(
      this.nearestNodeIndex(ax, az),
      this.nearestNodeIndex(bx, bz),
      maxGraphDist,
    );
  }

  private areNodeIndicesLocallyConnected(
    startIdx: number,
    endIdx: number,
    maxGraphDist: number,
  ): boolean {
    if (startIdx < 0 || endIdx < 0) return false;
    if (startIdx === endIdx) return true;

    // 8-slot pure reachability cache keyed by (startIdx, maxGraphDist).
    const cacheStart = this.reachCacheStart;
    const cacheLimit = this.reachCacheLimit;
    const cacheBits = this.reachCacheBits;
    for (let s = 0; s < REACH_CACHE_SLOTS; s++) {
      if (cacheStart[s] === startIdx && cacheLimit[s] === maxGraphDist) {
        const bits = cacheBits[s];
        if (bits !== null) return bits[endIdx] === 1;
      }
    }

    const slot = this.reachCacheNext;
    this.reachCacheNext = (slot + 1) & (REACH_CACHE_SLOTS - 1);
    let bits = cacheBits[slot];
    if (bits === null) {
      bits = new Uint8Array(this.nodes.length);
      cacheBits[slot] = bits;
    } else {
      bits.fill(0);
    }
    cacheStart[slot] = startIdx;
    cacheLimit[slot] = maxGraphDist;

    const dist = this.walkDistBuf;
    const vis = this.walkVisitedBuf;
    const touched = this.walkTouched;
    const heapNode = this.walkHeapNode;
    const heapDist = this.walkHeapDist;
    const heapCap = heapNode.length;
    const nodes = this.nodes;

    let touchedCount = 0;
    dist[startIdx] = 0;
    touched[touchedCount++] = startIdx;
    heapNode[0] = startIdx;
    heapDist[0] = 0;
    let heapSize = 1;

    while (heapSize > 0) {
      const u = heapNode[0];
      const best = heapDist[0];
      heapSize--;
      if (heapSize > 0) {
        const lastN = heapNode[heapSize];
        const lastD = heapDist[heapSize];
        let p = 0;
        for (;;) {
          let left = (p << 1) + 1;
          if (left >= heapSize) break;
          const right = left + 1;
          if (right < heapSize && heapDist[right] < heapDist[left]) left = right;
          if (lastD <= heapDist[left]) break;
          heapNode[p] = heapNode[left];
          heapDist[p] = heapDist[left];
          p = left;
        }
        heapNode[p] = lastN;
        heapDist[p] = lastD;
      }

      if (vis[u]) continue;
      if (best > maxGraphDist) break;
      vis[u] = 1;
      bits[u] = 1;

      const edges = nodes[u].edges;
      for (let e = 0; e < edges.length; e++) {
        const edge = edges[e];
        const to = edge.to;
        if (vis[to]) continue;
        const cand = best + edge.cost;
        if (cand <= maxGraphDist && cand < dist[to] - 1e-9) {
          if (dist[to] === Infinity) {
            touched[touchedCount++] = to;
          }
          dist[to] = cand;
          if (heapSize < heapCap) {
            let c = heapSize++;
            while (c > 0) {
              const parent = (c - 1) >>> 1;
              if (heapDist[parent] <= cand) break;
              heapNode[c] = heapNode[parent];
              heapDist[c] = heapDist[parent];
              c = parent;
            }
            heapNode[c] = to;
            heapDist[c] = cand;
          }
        }
      }
    }

    for (let i = 0; i < touchedCount; i++) {
      const idx = touched[i];
      dist[idx] = Infinity;
      vis[idx] = 0;
    }
    return bits[endIdx] === 1;
  }

  /**
   * True when the straight segment `(ax, az) -> (bx, bz)` stays inside `maxOffRoad` of the road
   * network without jumping across unconnected parallel lanes, canyons, or hairpin switchbacks.
   * Deterministic and zero-allocation.
   */
  canWalkDirect(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    maxOffRoad: number = HERO_RULES.maxOffRoadDist,
  ): boolean {
    if (!Number.isFinite(ax) || !Number.isFinite(az) || !Number.isFinite(bx) || !Number.isFinite(bz)) {
      return false;
    }
    if (this.paths.length === 0) return true;
    const safeMaxOff =
      maxOffRoad === Infinity
        ? Infinity
        : Number.isFinite(maxOffRoad)
          ? dm.max(0, maxOffRoad)
          : HERO_RULES.maxOffRoadDist;

    const prev = this.clampToGroundOut(ax, az, Infinity, this.walkClampPrev);
    if (safeMaxOff !== Infinity && dm.square(ax - prev.roadX) + dm.square(az - prev.roadZ) > dm.square(safeMaxOff + 1e-4)) {
      return false;
    }

    const total = dm.hypot(bx - ax, bz - az);
    if (total < 1e-6) return true;

    const steps = dm.max(1, dm.ceil(total / DIRECT_SAMPLE_STEP));
    const maxJumpSq = MAX_ROAD_JUMP * MAX_ROAD_JUMP;
    const maxOffSq = safeMaxOff === Infinity ? Infinity : dm.square(safeMaxOff + 1e-4);
    const localGraphLimit = dm.max(7.5, total * 3.2);

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const sx = ax + (bx - ax) * t;
      const sz = az + (bz - az) * t;
      const cur = this.clampToGroundOut(sx, sz, Infinity, this.walkClampCur);
      if (dm.square(sx - cur.roadX) + dm.square(sz - cur.roadZ) > maxOffSq) {
        return false;
      }
      if (
        dm.square(cur.roadX - prev.roadX) + dm.square(cur.roadZ - prev.roadZ) > maxJumpSq &&
        !this.areNodesLocallyConnected(prev.roadX, prev.roadZ, cur.roadX, cur.roadZ, localGraphLimit)
      ) {
        return false;
      }
      prev.roadX = cur.roadX;
      prev.roadZ = cur.roadZ;
      prev.lane = cur.lane;
      prev.dist = cur.dist;
    }
    return true;
  }

  private segmentCorridorLimit(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    safeMaxOff: number,
  ): number {
    if (safeMaxOff === Infinity) return Infinity;
    const ca = this.clampToGroundOut(ax, az, Infinity, this.segClampA);
    const cb = this.clampToGroundOut(bx, bz, Infinity, this.segClampB);
    const offA = dm.hypot(ax - ca.roadX, az - ca.roadZ);
    const offB = dm.hypot(bx - cb.roadX, bz - cb.roadZ);
    const endpointMax = dm.max(offA, offB);
    if (dm.min(offA, offB) < 0.02) return -1;
    return dm.max(endpointMax, dm.min(safeMaxOff, endpointMax + 0.01));
  }

  /**
   * Populates `out` in-place with deterministic waypoints along the ground road graph from
   * `(fromX, fromZ)` to the clamped ground point for `(wantX, wantZ)`.
   */
  findPathInto(
    fromX: number,
    fromZ: number,
    wantX: number,
    wantZ: number,
    maxOffRoad: number,
    out: GroundWaypoint[],
  ): GroundWaypoint[] {
    out.length = 0;
    const safeMaxOff =
      maxOffRoad === Infinity
        ? Infinity
        : Number.isFinite(maxOffRoad)
          ? dm.max(0, maxOffRoad)
          : HERO_RULES.maxOffRoadDist;
    const clamped = this.clampToGroundOut(wantX, wantZ, safeMaxOff, this.findClampDest);
    let destX = clamped.x;
    let destZ = clamped.z;
    const targetX = Number.isFinite(wantX) && Number.isFinite(wantZ) ? wantX : destX;
    const targetZ = Number.isFinite(wantX) && Number.isFinite(wantZ) ? wantZ : destZ;

    if (this.nodes.length === 0) {
      out.push({ x: destX, z: destZ });
      return out;
    }

    const fromClamp = this.clampToGroundOut(fromX, fromZ, Infinity, this.findClampFrom);
    const startX = Number.isFinite(fromX) && Number.isFinite(fromZ) ? fromX : fromClamp.x;
    const startZ = Number.isFinite(fromX) && Number.isFinite(fromZ) ? fromZ : fromClamp.z;
    const sameNeighborhood =
      (fromClamp.lane === clamped.lane && dm.abs(fromClamp.dist - clamped.dist) <= 1.8) ||
      dm.hypot(fromClamp.roadX - clamped.roadX, fromClamp.roadZ - clamped.roadZ) <= JUNCTION_DIST;
    if (sameNeighborhood && dm.hypot(destX - startX, destZ - startZ) <= 1.4) {
      out.push({ x: destX, z: destZ });
      return out;
    }

    const directLim = this.segmentCorridorLimit(startX, startZ, destX, destZ, safeMaxOff);
    if (directLim >= 0 && this.canWalkDirect(startX, startZ, destX, destZ, directLim)) {
      out.push({ x: destX, z: destZ });
      return out;
    }

    const startIdx = this.nearestNodeIndex(startX, startZ);
    let endIdx = this.nearestNodeIndex(clamped.roadX, clamped.roadZ);
    if (startIdx < 0 || endIdx < 0 || startIdx === endIdx) {
      out.push({ x: destX, z: destZ });
      return out;
    }

    const count = this.nodes.length;
    this.distBuf.fill(Infinity);
    this.prevBuf.fill(-1);
    this.visitedBuf.fill(0);
    this.distBuf[startIdx] = 0;

    for (let step = 0; step < count; step++) {
      let u = -1;
      let best = Infinity;
      for (let i = 0; i < count; i++) {
        if (!this.visitedBuf[i] && this.distBuf[i] < best) {
          best = this.distBuf[i];
          u = i;
        }
      }
      if (u === -1 || u === endIdx) break;
      this.visitedBuf[u] = 1;
      const edges = this.nodes[u].edges;
      for (let e = 0; e < edges.length; e++) {
        const edge = edges[e];
        if (this.visitedBuf[edge.to]) continue;
        const cand = best + edge.cost;
        if (cand < this.distBuf[edge.to] - 1e-9) {
          this.distBuf[edge.to] = cand;
          this.prevBuf[edge.to] = u;
        }
      }
    }

    if (!Number.isFinite(this.distBuf[endIdx])) {
      // Disconnected graph component fallback: route to the closest reachable node instead of crossing a chasm.
      let bestReachIdx = startIdx;
      let bestReachSq = Infinity;
      for (let i = 0; i < count; i++) {
        if (!Number.isFinite(this.distBuf[i])) continue;
        const dSq = dm.square(this.nodes[i].x - targetX) + dm.square(this.nodes[i].z - targetZ);
        if (dSq < bestReachSq - 1e-9) {
          bestReachSq = dSq;
          bestReachIdx = i;
        }
      }
      endIdx = bestReachIdx;
      const rn = this.nodes[endIdx];
      const off = dm.hypot(targetX - rn.x, targetZ - rn.z);
      if (off <= safeMaxOff || off < 1e-9) {
        destX = targetX;
        destZ = targetZ;
      } else {
        const s = safeMaxOff / off;
        destX = rn.x + (targetX - rn.x) * s;
        destZ = rn.z + (targetZ - rn.z) * s;
      }
      if (endIdx === startIdx) {
        out.push({ x: destX, z: destZ });
        return out;
      }
    }

    const chain = this.chainScratch;
    chain.length = 0;
    for (let cur = endIdx; cur !== -1; cur = this.prevBuf[cur]) {
      chain.push(cur);
      if (cur === startIdx) break;
    }
    chain.reverse();

    // Trim the first graph node if stepping straight to chain[1] avoids a tiny backtrack.
    if (chain.length >= 2) {
      const n0 = this.nodes[chain[0]];
      const n1 = this.nodes[chain[1]];
      const segDx = n1.x - n0.x;
      const segDz = n1.z - n0.z;
      const fromDx = startX - n0.x;
      const fromDz = startZ - n0.z;
      if (fromDx * segDx + fromDz * segDz > 0) {
        chain.shift();
      }
    }

    // Trim the last graph node if `dest` lies between `chain[last - 1]` and `chain[last]`.
    if (chain.length >= 2) {
      const prev = this.nodes[chain[chain.length - 2]];
      const last = this.nodes[chain[chain.length - 1]];
      const segDx = last.x - prev.x;
      const segDz = last.z - prev.z;
      const destDx = destX - last.x;
      const destDz = destZ - last.z;
      if (destDx * segDx + destDz * segDz < 0) {
        chain.pop();
      }
    }

    for (let i = 0; i < chain.length; i++) {
      const n = this.nodes[chain[i]];
      if (dm.hypot(n.x - startX, n.z - startZ) < 0.05) continue;
      out.push({ x: n.x, z: n.z });
    }
    const prevWp = out[out.length - 1];
    if (!prevWp || dm.hypot(destX - prevWp.x, destZ - prevWp.z) > 0.03) {
      out.push({ x: destX, z: destZ });
    }
    if (out.length === 0) out.push({ x: destX, z: destZ });
    return out;
  }

  /**
   * Computes a deterministic waypoint list along the ground road graph from `(fromX, fromZ)`
   * to the clamped ground point for `(wantX, wantZ)`.
   */
  findPath(
    fromX: number,
    fromZ: number,
    wantX: number,
    wantZ: number,
    maxOffRoad: number = HERO_RULES.maxOffRoadDist,
  ): GroundWaypoint[] {
    return this.findPathInto(fromX, fromZ, wantX, wantZ, maxOffRoad, []);
  }
}

/**
 * Finds the road point where all ground lanes converge before the castle (or ~55% down a single-lane
 * road), suitable for scripted hero positioning (`npm run sim:heroes`).
 */
export function findMergePoint(groundPaths: readonly CompiledPath[]): GroundWaypoint {
  const main = groundPaths[0];
  if (!main || main.totalLength <= 0) return { x: 0, z: 0 };
  if (groundPaths.length === 1) {
    main.sample(main.totalLength * 0.55, _v);
    return { x: _v.x, z: _v.z };
  }

  // Walk backward from the goal along lane 0 until lanes diverge (> 0.7u apart).
  let earliestSharedDist = main.totalLength;
  const step = 0.25;
  for (let d = main.totalLength; d >= 0; d -= step) {
    main.sample(d, _v);
    let allClose = true;
    for (let l = 1; l < groundPaths.length; l++) {
      const other = groundPaths[l];
      const nd = other.nearestDist(_v.x, _v.z);
      other.sample(nd, _v2);
      if (dm.hypot(_v.x - _v2.x, _v.z - _v2.z) > 0.7) {
        allClose = false;
        break;
      }
    }
    if (allClose) {
      earliestSharedDist = d;
    } else {
      break;
    }
  }

  const anchorDist = dm.min(dm.max(0, main.totalLength - 1.5), earliestSharedDist + 0.8);
  main.sample(anchorDist, _v);
  return { x: _v.x, z: _v.z };
}
