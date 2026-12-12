import type { WaveGroupDef, WorldPoint } from '../data/levels/types.ts';
import { ENEMY_DEFS } from '../data/enemies.ts';
import { getTowerTierStats, TOWER_DEFS } from '../data/towers.ts';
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

/** Build preview only. No promises of hits for buffs or rally circles. */
export function coversRoute(mark: RouteMark, plot: WorldPoint, type: TowerType): boolean {
  const def = TOWER_DEFS[type];
  if (def.role !== 'attack' || (mark.air && !def.hitsFlyers)) return false;
  const stats = getTowerTierStats(type, 1);
  const d2 = (plot.x - mark.x) ** 2 + (plot.z - mark.z) ** 2;
  return d2 <= stats.range ** 2 && d2 >= stats.minRange ** 2;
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
