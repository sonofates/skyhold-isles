import { build, upgrade, type ChapterIsland } from './chapterIsland.ts';
import type { TowerType } from '../../core/types.ts';

type Wave = ChapterIsland['waves'][number];
type Group = Wave['groups'][number];

/** An empowered formation: the elite ring plus its own HP multiplier. */
export function elite(g: Group, hpScale: number): Group {
  return { ...g, elite: true, hpScale };
}

/** A formation with its own HP multiplier (no elite ring), e.g. the finale boss. */
export function withHp(g: Group, hpScale: number): Group {
  return { ...g, hpScale };
}

/**
 * Sunspire authored encounters: `[name, ...groups]` per wave. Clear gold climbs 25 → +2 per wave like
 * the Eclipse islands; the finale pays 60. The campaign rhythm layer (campaignRhythm.ts) then splits
 * breathers, rushes, captains and air raids out of the middle waves.
 */
export function sunspire(list: readonly (readonly [string, ...Group[]])[]): Wave[] {
  return list.map(([name, ...groups], i) => ({
    name,
    clearBonus: i === list.length - 1 ? 60 : 25 + 2 * i,
    groups,
  }));
}

/** Ten complementary towers; the weaker route uses seven. Plot choices are authored per island. */
export function sunspireBuilds(plots: readonly number[]) {
  const types: readonly TowerType[] = ['tesla', 'barracks', 'archer', 'frost', 'ballista', 'mortar', 'cannon', 'tesla', 'ballista', 'archer'];
  const at = [0, 0, 0, 1, 1, 2, 3, 4, 5, 6];
  return plots.flatMap((plot, slot) => [
    build(at[slot], plot, types[slot]),
    upgrade(Math.max(3, at[slot] + 2), plot),
    upgrade(Math.max(8, at[slot] + 5), plot),
  ]).sort((a, b) => a.waveIndex - b.waveIndex);
}
