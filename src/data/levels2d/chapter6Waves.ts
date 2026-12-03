import { build, group, upgrade, type ChapterIsland } from './chapterIsland.ts';
import type { TowerType } from '../../core/types.ts';

/** Temporary Sunspire encounters. Only shipped foes; the merged ch6 foe pass replaces these.
 * Scout / armour / pulse / air / recovery beats alternate, with genuine gaps between pulses.
 */
export function sunspireWaves(count: number, lanes: number): ChapterIsland['waves'] {
  const formations = [
    [group('runner', 7, 0.7), group('warden', 2, 1.8, 6)],
    [group('brute', 4, 1.5), group('healer', 2, 2, 4)],
    [group('mite', 12, 0.23), group('runner', 6, 0.45, 11)],
    [group('draftwing', 4, 1.2), group('grunt', 9, 0.8, 5)],
    [group('golem', 2, 3.2), group('bellrunner', 6, 0.65, 9)],
    [group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 13)],
    [group('sledguard', 4, 1.6), group('reedpiper', 2, 2.4, 5)],
    [group('burrower', 7, 0.9), group('blinker', 5, 1, 9)],
    [group('kilnback', 5, 1.4), group('healer', 2, 2, 7)],
    [group('carrier', 2, 3), group('runner', 10, 0.5, 8)],
    [group('splitter', 6, 1), group('mite', 14, 0.24, 12)],
    [group('warden', 5, 1.8), group('veilcaster', 2, 2, 5)],
    [group('bellrunner', 8, 0.5), group('bellrunner', 8, 0.5, 14)],
    [group('golem', 3, 2), group('hexer', 2, 1.7, 4)],
    [group('draftwing', 5, 1.1), group('kilnback', 5, 1.3, 8)],
    [group('duskhound', 6, 0.38), group('burrower', 7, 0.85, 12)],
    [group('sledguard', 5, 1.5), group('healer', 3, 1.7, 5)],
    [group('splitter', 7, 0.9), group('veilcaster', 3, 1.6, 7)],
    [group('brute', 7, 1.2), group('bellrunner', 9, 0.5, 14)],
    [group('kilnback', 6, 1.4), group('hexer', 3, 1.8, 6)],
    [group('duskhound', 7, 0.4), group('sledguard', 5, 1.7, 12)],
  ];
  const names = ['Southern Scouts', 'Brass Shields', 'Sand in the Gears', 'High Sails', 'A Quiet Giant',
    'Two Dust Clouds', 'Caravan Guard', 'Under the Dunes', 'Hot Stones', 'Cargo in the Sky',
    'Shifting Sands', 'Veiled Mirrors', 'The Second Bell', 'Stone Procession', 'Noon Wings',
    'Long Shadows', 'The Water Convoy', 'Mirage Watch', 'Last Trade Wind', 'Temple Embers', 'Sunward Charge'];
  return Array.from({ length: count }, (_, wave) => ({
    name: wave === count - 1 ? 'Hold Until Sundown' : names[wave],
    clearBonus: wave === count - 1 ? 60 : 25 + wave * 2,
    groups: (wave === count - 1
      ? [{ ...group('golem', 3, 2), elite: true, hpScale: 2.4 }, group('sledguard', 5, 1.5, 8), group('bellrunner', 9, 0.5, 17)]
      : formations[wave]).map((g, column) => ({ ...g, lane: (wave + column) % lanes })),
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
