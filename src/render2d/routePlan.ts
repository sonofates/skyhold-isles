import type { WaveGroupDef, WorldPoint } from '../data/levels/types.ts';
import { ENEMY_DEFS } from '../data/enemies.ts';
import type { TowerEntity } from '../sim/entities.ts';
import { attackReach } from '../sim/targeting.ts';
import { getTowerTierStats, TOWER_DEFS, towerStats } from '../data/towers.ts';
import type { CompiledPath } from '../sim/path.ts';
import type { TowerType } from '../core/types.ts';

export interface RouteMark extends WorldPoint {
  readonly angle: number;
  /** Distance remaining to the keep. Shared roads are sampled from the same end. */
  readonly remaining: number;
  readonly air: boolean;
}

export interface Routes {
  readonly groundPath: CompiledPath;
  readonly extraGroundPaths: readonly CompiledPath[];
  readonly flightPath: CompiledPath;
}

/** The cave counter may combine flyers and walkers. Their actual routes diverge. */
export function waveRoutes(groups: readonly WaveGroupDef[], routes: Routes): readonly RouteMark[] {
  const paths = new Set<CompiledPath>();
  for (const group of groups) {
    if (group.count <= 0) continue;
    const path = ENEMY_DEFS[group.enemyType].flying
      ? routes.flightPath
      : routes.extraGroundPaths[(group.lane ?? 0) - 1] ?? routes.groundPath;
    paths.add(path);
  }

  const marks: RouteMark[] = [];
  const p = { x: 0, y: 0, z: 0 };
  for (const path of paths) {
    const air = path === routes.flightPath;
    // Leave both thresholds clear. Two lanes sharing their final stretch use one set of marks.
    const prior = marks.length;
    const spacing = air ? 1.55 : 1.86;
    for (let remaining = 1.55; remaining < path.totalLength - 1; remaining += spacing) {
      const yaw = path.sample(path.totalLength - remaining, p);
      let duplicate = false;
      for (let j = 0; j < prior; j++) {
        const other = marks[j];
        if (other.air === air && Math.hypot(p.x - other.x, p.z - other.z) < spacing * 0.72) {
          duplicate = true;
          break;
        }
      }
      if (!duplicate) marks.push({ x: p.x, z: p.z, remaining, air, angle: Math.PI / 2 - yaw });
    }
  }
  return marks;
}

/** Like applyBeaconAuras, only the strongest active Beacon in range applies.
 * Use live specialization stats even before the next combat tick. */
export function buildReach(towers: readonly TowerEntity[], plot: WorldPoint, type: TowerType, base: number): number {
  if (TOWER_DEFS[type].role !== 'attack') return base;
  let auraRange = 0;
  for (const beacon of towers) {
    if (beacon.type !== 'beacon' || beacon.stunTimer > 0) continue;
    const stats = towerStats(beacon);
    if ((plot.x - beacon.x) ** 2 + (plot.z - beacon.z) ** 2 <= stats.range ** 2) {
      auraRange = Math.max(auraRange, stats.auraRange ?? 0);
    }
  }
  return attackReach({ auraRange }, base);
}

/** Build preview only. No promises of hits for buffs or rally circles. */
export function coversRoute(mark: RouteMark, plot: WorldPoint, type: TowerType, range?: number): boolean {
  const def = TOWER_DEFS[type];
  if (def.role !== 'attack' || (mark.air && !def.hitsFlyers)) return false;
  const stats = getTowerTierStats(type, 1);
  const d2 = (plot.x - mark.x) ** 2 + (plot.z - mark.z) ** 2;
  return d2 <= (range ?? stats.range) ** 2 && d2 >= stats.minRange ** 2;
}

export interface AirSpan { start: number; end: number }

/** Clip every flight segment to the attack annulus, in distance from the entrance.
 * A short chord near a bend or gate can fall entirely between two wing stamps. */
export function airSpans(path: CompiledPath, plot: WorldPoint, type: TowerType,
  range = getTowerTierStats(type, 1).range, min = getTowerTierStats(type, 1).minRange): AirSpan[] {
  const def = TOWER_DEFS[type];
  if (def.role !== 'attack' || !def.hitsFlyers) return [];
  const spans: AirSpan[] = [];
  for (let i = 1; i < path.points.length; i++) {
    const a = path.points[i - 1], b = path.points[i];
    const len = b.cumDist - a.cumDist;
    if (len <= 0) continue;
    const dx = plot.x - a.x, dz = plot.z - a.z;
    const along = (dx * (b.x - a.x) + dz * (b.z - a.z)) / len;
    const perpendicular2 = Math.max(0, dx * dx + dz * dz - along * along);
    if (perpendicular2 > range * range) continue;
    const outer = Math.sqrt(range * range - perpendicular2);
    const inner = Math.sqrt(Math.max(0, min * min - perpendicular2));
    for (const [lo, hi] of [[along - outer, along - inner], [along + inner, along + outer]]) {
      const start = a.cumDist + Math.max(0, lo);
      const end = a.cumDist + Math.min(len, hi);
      if (end < start) continue;
      const last = spans.at(-1);
      if (last && start <= last.end + 1e-8) last.end = end;
      else spans.push({ start, end });
    }
  }
  return spans;
}

export function fillAirGaps(marks: readonly RouteMark[], path: CompiledPath, spans: readonly AirSpan[]): readonly RouteMark[] {
  const extra: RouteMark[] = [];
  for (const { start, end } of spans) {
    if (marks.some(m => m.air && path.totalLength - m.remaining >= start && path.totalLength - m.remaining <= end)) continue;
    const d = (start + end) / 2;
    const p = { x: 0, y: 0, z: 0 };
    const yaw = path.sample(d, p);
    extra.push({ x: p.x, z: p.z, remaining: path.totalLength - d, angle: Math.PI / 2 - yaw, air: true });
  }
  return extra.length ? marks.concat(extra) : marks;
}

export type AirState = 'gap' | 'held' | 'added';
export type PlanningMark = RouteMark & { readonly coverage?: AirState };

/** Split at every range boundary. A preview never takes credit for an already held stretch. */
export function airPlan(marks: readonly RouteMark[], path: CompiledPath, built: readonly AirSpan[],
  preview: readonly AirSpan[]): readonly PlanningMark[] {
  const cuts = [...new Set([0, path.totalLength, ...[...built, ...preview].flatMap(s => [s.start, s.end])])].sort((a, b) => a - b);
  const inside = (spans: readonly AirSpan[], d: number) => spans.some(s => s.start <= d && s.end >= d);
  const coverage = (d: number): AirState => inside(built, d) ? 'held' : inside(preview, d) ? 'added' : 'gap';
  const stretches: (AirSpan & { kind: AirState })[] = [];
  for (let i = 1; i < cuts.length; i++) {
    const start = cuts[i - 1], end = cuts[i], kind = coverage((start + end) / 2);
    const prev = stretches.at(-1);
    if (prev?.kind === kind) prev.end = end;
    else stretches.push({ start, end, kind });
  }
  const filled = fillAirGaps(marks, path, stretches.filter(s => s.kind !== 'gap'));
  return filled.map(m => m.air ? { ...m, coverage: coverage(path.totalLength - m.remaining) } : m);
}

/** Choose a first archer by actual road length in reach, rewarding early contact on both lanes.
 * Counting editor vertices instead favoured the densely traced bend at the castle. */
export function openingPlot(plots: readonly WorldPoint[], routes: Routes): number {
  const range2 = getTowerTierStats('archer', 1).range ** 2;
  const p = { x: 0, y: 0, z: 0 };
  const scores = plots.map(() => 0);
  for (const lane of [routes.groundPath, ...routes.extraGroundPaths]) {
    for (let d = 0.25; d < lane.totalLength; d += 0.5) {
      lane.sample(d, p);
      const weight = 1 - d / lane.totalLength;
      for (let i = 0; i < plots.length; i++) {
        const site = plots[i];
        if ((site.x - p.x) ** 2 + (site.z - p.z) ** 2 <= range2) scores[i] += weight;
      }
    }
  }
  return scores.indexOf(Math.max(...scores));
}
