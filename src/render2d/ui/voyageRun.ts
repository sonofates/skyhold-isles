import type { ProgressData } from '../../core/types.ts';
import { finishStop, ready, ticket, voyageModifiers, type Voyage } from '../../data/expedition.ts';
import type { LevelDef } from '../../data/levels/types.ts';
import { LEVELS_2D } from '../../data/levels2d/index.ts';
import { isCampaignComplete, isUnlocked2D, updateExpedition2D } from './progress2d.ts';
import { canPlayIsland } from './store2d.ts';
import { resolveQueryRun2D, type ResolvedRun2D } from './modes2d.ts';

// Paid desktop build, including an offline shell. Neither the display policy
// (?desktop=1) nor the presence of a live Steam connection grants this mode.
export function voyageEnabled(p: ProgressData, levels: readonly LevelDef[] = LEVELS_2D): boolean {
  return import.meta.env.MODE === 'desktop' && import.meta.env.VITE_DISABLE_EXPEDITIONS !== '1'
    && isCampaignComplete(p, levels);
}

export function playableStop(p: ProgressData, island: string, levels: readonly LevelDef[] = LEVELS_2D): boolean {
  return isUnlocked2D(p, island, levels) && canPlayIsland(island);
}

export function voyageHref(v: Voyage): string {
  return location.pathname + '?' + new URLSearchParams({ level: v.route[v.stars.length], voyage: ticket(v) });
}

/** Rebuild the run from the committed save, never a URL difficulty, QA scene or bonus. */
export function resolveVoyage(q: URLSearchParams, p: ProgressData): ResolvedRun2D | null {
  const v = p.expedition?.last;
  const island = q.get('level') ?? '';
  let unexpected = false;
  q.forEach((_, key) => { if (key !== 'level' && key !== 'voyage') unexpected = true; });
  if (unexpected || !v || !voyageEnabled(p) || !playableStop(p, island) || !ready(v, q.get('voyage') ?? '', island)) return null;
  const run = resolveQueryRun2D(new URLSearchParams({ level: island }), p, { applySaveModifiers: false });
  return { ...run, modifiers: voyageModifiers(v, island) };
}

export function winVoyageStop(token: string, island: string, stars: number): boolean {
  return updateExpedition2D((e, p) => e && voyageEnabled(p) && playableStop(p, island)
    ? finishStop(e, token, island, stars) : null);
}
