import type { EnemyType } from '../../core/types.ts';
import { ELITE_MODIFIERS, ENEMY_DEFS } from '../enemies.ts';
import type { WaveDef, WaveGroupDef } from '../levels/types.ts';

export type WaveRhythmKind = NonNullable<WaveDef['rhythm']>['kind'];
export interface RhythmPlan {
  readonly count: number;
  readonly featured: EnemyType;
  /** Extra beats are spread across the middle of the island; introductions and finale stay intact. */
  readonly beats: readonly ('breather' | 'rush' | 'air' | 'captain')[];
  /** Optional authored wave indices to place beats near; omitted means evenly spaced. */
  readonly anchors?: readonly number[];
}

/** Preview-visible composition, independent of group ordering, HP and flavour text. */
export function compositionSignature(wave: WaveDef): string {
  const counts = new Map<string, number>();
  for (const g of wave.groups) {
    const key = `${g.enemyType}:${g.lane ?? 0}:${g.elite ? 1 : 0}`;
    counts.set(key, (counts.get(key) ?? 0) + g.count);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([key, n]) => `${key}:${n}`).join('|');
}

function classify(wave: WaveDef, finale: boolean): WaveRhythmKind {
  if (finale) return 'finale';
  if (wave.groups.some(g => g.elite || ENEMY_DEFS[g.enemyType].isBoss)) return 'elite';
  const total = wave.groups.reduce((n, g) => n + g.count, 0);
  const air = wave.groups.reduce((n, g) => n + (ENEMY_DEFS[g.enemyType].flying ? g.count : 0), 0);
  if (air >= total * 0.4) return 'air';
  const fast = wave.groups.reduce((n, g) => n + (ENEMY_DEFS[g.enemyType].speed >= 2.5 ? g.count : 0), 0);
  if (fast >= total * 0.5) return 'rush';
  if (new Set(wave.groups.filter(g => !ENEMY_DEFS[g.enemyType].flying).map(g => g.lane ?? 0)).size > 1) return 'split';
  return 'build';
}

const TITLES: Record<WaveRhythmKind, string> = {
  build: 'Vanguard', breather: 'Supply Break', rush: 'Running the Gauntlet', elite: 'Heavy Column',
  air: 'Sky Raid', split: 'Crossfire', captain: 'The Captain', finale: 'Last Stand',
};

function promotionGold(group: WaveGroupDef): number {
  const reward = ENEMY_DEFS[group.enemyType].reward;
  return group.elite ? 0 : Math.round(reward * ELITE_MODIFIERS.rewardMul) - reward;
}

/**
 * Divide existing formations into contrasting encounters. No RNG, no copied late wave, no new
 * enemy types or lanes. Total foe counts and bounty stay fixed except for one promoted captain;
 * its extra bounty is paid from the clear bonus. This keeps the build/hero economy near its
 * authored budget while the extra approach and build pauses make the island last longer.
 */
export function arrangeWaveRhythm(source: readonly WaveDef[], plan: RhythmPlan): WaveDef[] {
  const extraCount = plan.count - source.length;
  if (extraCount < 0 || extraCount > source.length - 3 || plan.beats.length !== extraCount) {
    throw new Error('Wave rhythm needs one beat per extra wave, within the authored middle');
  }
  if (plan.anchors && (plan.anchors.length !== extraCount || plan.anchors.some(i => !Number.isInteger(i) || i < 2 || i >= source.length - 1))) {
    throw new Error('Rhythm anchors must point to authored middle waves');
  }
  const waves = source.map((w, i): WaveDef => ({
    ...w, groups: w.groups.map(g => ({ ...g })),
    rhythm: { kind: classify(w, i === source.length - 1), pressureIndex: i, sourceIndex: i },
  }));
  const insertions = new Map<number, WaveDef>();
  for (let beat = 0; beat < extraCount; beat++) {
    const kind = plan.beats[beat];
    const desired = plan.anchors?.[beat] ?? Math.round(2 + (source.length - 5) * (beat + 0.5) / extraCount);
    const candidates: { index: number; group: number; score: number }[] = [];
    for (let index = 2; index < source.length - 1; index++) {
      if (insertions.has(index) || source[index].groups.some(g => ENEMY_DEFS[g.enemyType].isBoss)) continue;
      waves[index].groups.forEach((g, group) => {
        const def = ENEMY_DEFS[g.enemyType];
        // Keep introductions, signature packs and the authored heavy pressure formations intact.
        if (g.count < 4 || g.enemyType === 'duskhound' || (g.hpScale ?? 1) > 1.4) return;
        if (kind === 'captain' && promotionGold(g) > waves[index].clearBonus) return;
        const suited = kind === 'breather' ? !def.flying && def.maxHp <= 120 && !g.elite
          : kind === 'rush' ? ['runner', 'bellrunner', 'mite', 'blinker'].includes(g.enemyType)
          : kind === 'air' ? def.flying && g.enemyType !== 'carrier'
          : !def.flying && def.armor >= 2;
        if (!suited) return;
        candidates.push({ index, group, score: Math.abs(index - desired) + (g.enemyType === plan.featured ? -0.25 : 0) });
      });
    }
    candidates.sort((a, b) => a.score - b.score || a.index - b.index || a.group - b.group);
    const choice = candidates[0];
    if (!choice) throw new Error(`No ${kind} formation for ${plan.featured}`);
    const { index, group: gi } = choice;
    const donor = waves[index];
    const g = donor.groups[gi];
    let count = kind === 'captain' ? 1 : kind === 'breather' ? Math.min(4, g.count - 2) : Math.max(2, Math.floor(g.count * 0.65));
    // An isolated formation must not turn into two visually identical half-waves.
    if (donor.groups.length === 1 && count * 2 === g.count) count += kind === 'breather' ? -1 : 1;
    const detached: WaveGroupDef = {
      ...g, count, startDelay: 0,
      spawnInterval: kind === 'rush' ? Math.min(0.3, g.spawnInterval) : kind === 'breather' ? 0.9 : g.spawnInterval,
      ...(kind === 'captain' ? { elite: true } : {}),
    };
    const promotedGold = kind === 'captain' ? promotionGold(g) : 0;
    const bonus = Math.min(donor.clearBonus - promotedGold, kind === 'breather' ? 24 : 8);
    waves[index] = { ...donor,
      clearBonus: donor.clearBonus - bonus - promotedGold,
      groups: donor.groups.map((old, j) => j === gi ? { ...old, count: old.count - count } : old),
    };
    insertions.set(index, {
      name: TITLES[kind], clearBonus: bonus, groups: [detached],
      rhythm: { kind, pressureIndex: index, extra: true },
    });
  }
  const arranged = waves.flatMap((w, i) => insertions.has(i) ? [w, insertions.get(i)!] : [w]);
  for (let i = 1; i < arranged.length; i++) {
    if (compositionSignature(arranged[i]) === compositionSignature(arranged[i - 1])) {
      throw new Error('Consecutive rhythm waves need distinct preview compositions');
    }
  }
  return arranged;
}
