import type { LevelDef, ScriptedBuildAction } from '../../src/data/levels/types.ts';
import { getTowerTierStats, type TowerAbilityId, type TowerSpecializationId } from '../../src/data/towers.ts';
import { towerUnlockedOn } from '../../src/data/towerUnlock.ts';

export type BalanceBuildAction = ScriptedBuildAction
  | { readonly action: 'specialize'; readonly col: number; readonly row: number; readonly id: TowerSpecializationId }
  | { readonly action: 'buyAbility'; readonly col: number; readonly row: number; readonly id: TowerAbilityId };

interface BranchPlan {
  /** Start buying immediately after this ordinary upgrade in the island's build order. */
  readonly after: { readonly wave: number; readonly plot: number };
  /** Move this earlier upgrade behind the ability to reserve the gold for the branch. */
  readonly deferUpgrade?: { readonly wave: number; readonly plot: number };
  readonly plot: number;
  readonly branch: TowerSpecializationId;
  readonly ability: TowerAbilityId;
}

const plans: Readonly<Partial<Record<string, readonly BranchPlan[]>>> = {
  i14: [{ after: { wave: 14, plot: 13 }, plot: 13, branch: 'snowbell', ability: 'drifts' }],
  i15: [{ after: { wave: 11, plot: 6 }, plot: 15, branch: 'cloudbreak', ability: 'stonepetals' }],
  i16: [
    { after: { wave: 17, plot: 15 }, plot: 15, branch: 'rimeglass', ability: 'coldfracture' },
    { after: { wave: 21, plot: 18 }, plot: 18, branch: 'loom', ability: 'silkline' },
  ],
  i18: [{ after: { wave: 8, plot: 0 }, plot: 0, branch: 'bellfoundry', ability: 'aftershock' }],
  i19: [{ after: { wave: 7, plot: 15 }, plot: 9, branch: 'relay', ability: 'livewire' }],
  i20: [{ after: { wave: 9, plot: 15 }, plot: 17, branch: 'stormheart', ability: 'thunderbeat' }],
  i21: [{ after: { wave: 10, plot: 18 }, plot: 18, branch: 'farwatch', ability: 'throughshot' }],
  i22: [{ after: { wave: 8, plot: 8 }, plot: 14, branch: 'honeycomb', ability: 'waxcaps' }],
  i23: [{
    after: { wave: 9, plot: 8 }, deferUpgrade: { wave: 6, plot: 17 },
    plot: 8, branch: 'anchor', ability: 'dragchain',
  }],
  i24: [{
    after: { wave: 13, plot: 9 }, deferUpgrade: { wave: 12, plot: 4 },
    plot: 9, branch: 'briar', ability: 'widesweep',
  }],
};

/** The two campaign simulators play the same purchases. Other clients still use the base build script. */
export function balanceBuildOrder(level: LevelDef, kind: 'greedy' | 'weak'): readonly BalanceBuildAction[] {
  return withSunLens(level, specializedOrder(level, kind));
}

/** Shortest distance (world units) from a point to any ground road of a plot map. */
function roadDistance(level: LevelDef, x: number, z: number): number {
  let best = Infinity;
  for (const path of level.layout2d?.paths ?? []) {
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i];
      const b = path[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len2 = dx * dx + dz * dz;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2)) : 0;
      best = Math.min(best, Math.hypot(a.x + dx * t - x, a.z + dz * t - z));
    }
  }
  return best;
}

/**
 * [sky6-tower] The campaign kit plays the Sun Lens from the island that introduces it (i46) on, never
 * before (towerUnlock.ts), so chapter one to five sims stay identical. When the island's own script
 * builds no Sun Lens, its first Skypiercer Ballista (else Tesla, else Archer) on a plot with road well
 * inside a tier-I lens's reach becomes a Sun Lens holding the strongest foe; once that lens reaches tier III it takes Solar
 * Flare and Corona (the boss branch), like the scripted tier-IV plans above.
 */
export function withSunLens(level: LevelDef, order: readonly BalanceBuildAction[]): readonly BalanceBuildAction[] {
  if (!/^i\d+$/.test(level.id) || !towerUnlockedOn('sunlens', level.id) || !level.layout2d) return order;
  if (order.some((a) => a.action === 'build' && a.towerType === 'sunlens')) return order;
  const reach = getTowerTierStats('sunlens', 1).range * 0.8;
  const plots = level.layout2d.plots;
  // The Ballista is the lens's closest relative (single target, armor, bosses); islands without one
  // near the road give up their first Tesla, else their first Archer.
  let at = -1;
  for (const type of ['ballista', 'tesla', 'archer'] as const) {
    at = order.findIndex((a) => a.action === 'build' && a.towerType === type && !!plots[a.col] && roadDistance(level, plots[a.col].x, plots[a.col].z) <= reach);
    if (at >= 0) break;
  }
  if (at < 0) return order;
  const swap = order[at] as ScriptedBuildAction;
  const out: BalanceBuildAction[] = [...order];
  out[at] = { ...swap, towerType: 'sunlens', targetingMode: 'strongest' };
  let ups = 0;
  for (let i = at + 1; i < out.length; i++) {
    const a = out[i];
    if (a.action === 'build' && a.col === swap.col) break;
    if (a.action !== 'upgrade' || a.col !== swap.col) continue;
    if (++ups === 2) {
      out.splice(i + 1, 0,
        { action: 'specialize', col: swap.col, row: 0, id: 'flare' },
        { action: 'buyAbility', col: swap.col, row: 0, id: 'corona' });
      break;
    }
  }
  return out;
}

function specializedOrder(level: LevelDef, kind: 'greedy' | 'weak'): readonly BalanceBuildAction[] {
  if (kind === 'weak') return level.weakBuildOrder ?? [];
  const base = level.scriptedBuildOrder ?? [];
  const branches = plans[level.id];
  if (!branches || !level.layout2d) return base;
  const order: BalanceBuildAction[] = [...base];
  for (const plan of branches) {
    const index = order.findIndex(a => a.action === 'upgrade' && a.col === plan.after.plot && a.waveIndex === plan.after.wave);
    if (index < 0) throw new Error(`Missing upgrade for the ${level.id} specialization plan`);
    const deferred: BalanceBuildAction[] = [];
    if (plan.deferUpgrade) {
      const { plot, wave } = plan.deferUpgrade;
      const at = order.findIndex(a => a.action === 'upgrade' && a.col === plot && a.waveIndex === wave);
      if (at < 0 || at >= index) throw new Error(`Missing earlier upgrade for the ${level.id} specialization plan`);
      deferred.push(...order.splice(at, 1));
    }
    order.splice(index + 1 - deferred.length, 0,
      { action: 'specialize', col: plan.plot, row: 0, id: plan.branch },
      { action: 'buyAbility', col: plan.plot, row: 0, id: plan.ability },
      ...deferred,
    );
  }
  return order;
}

/** Keep about 85% of the planned plots. Each retry skips a different set of plots.
 * Drop dependent purchases with their plot, without changing the other targets. */
export function mediumBuildOrder(level: LevelDef, retry: number): readonly BalanceBuildAction[] {
  const actions = balanceBuildOrder(level, 'greedy');
  const plots = actions.filter(a => a.action === 'build');
  const omit = plots.length - Math.round(plots.length * 0.85);
  const key = (a: BalanceBuildAction) => `${a.col},${a.row}`;
  const skipped = new Set<string>();
  for (let i = 0; i < omit; i++) {
    const index = Math.floor((i + 1) * plots.length / omit) - 1 - retry;
    skipped.add(key(plots[index]));
  }
  return actions.filter(a => !skipped.has(key(a)));
}
