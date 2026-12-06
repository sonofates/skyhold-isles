import { group, type ChapterIsland } from './chapterIsland.ts';
import { elite, sunspire, sunspireBuilds, withHp } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i47.json';

const layout2d = parseLevel2D(json);

export const I47 = {
  id: 'i47',
  index: 46,
  name: 'Windscar Steps',
  subtitle: 'Heat shimmers on the road. Strike the dancers, not their mirages.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1947,
  startingGold: 425,
  enemyHpScale: 2.376,
  waveHpGrowth: 0.05,
  // The Mirage Dancer arrives on wave 4, two of them behind a known grunt file (docs/sky6/sky6-foes.md §4).
  waves: sunspire([
    ['Stair Scouts', group('grunt', 8, 0.8), group('runner', 6, 0.5, 3, 1)],
    ['Chime Wardens', group('warden', 4, 1.6, 0, 1), group('grunt', 6, 0.8, 4)],
    ['Wind Bowls', group('draftwing', 5, 0.9), group('brute', 3, 1.4, 4), group('bellrunner', 6, 0.6, 6, 1)],
    ['Heat Shimmer', group('grunt', 8, 0.8), group('mirage', 2, 2.6, 5)],
    ['Sand in the Gears', group('mite', 12, 0.23, 0, 1), group('splitter', 5, 0.9, 5)],
    ['Kiln Steps', group('kilnback', 4, 1.4), group('healer', 2, 2, 5, 1), group('hexer', 2, 1.8, 7)],
    ['Two Dust Clouds', group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 12, 1)],
    ['Dancers on the Stairs', group('mirage', 2, 2.5, 0, 1), group('sledguard', 4, 1.6, 2), group('grunt', 6, 0.7, 5, 1)],
    ['Under the Dunes', group('burrower', 6, 0.9), group('blinker', 6, 0.9, 8, 1)],
    ['High Sails', withHp(group('draftwing', 6, 0.85), 1.3), group('warden', 4, 1.5, 3, 1), group('reedpiper', 2, 2.4, 6)],
    ['Mirage Watch', group('mirage', 3, 2.4), group('brute', 4, 1.3, 3, 1), group('healer', 2, 2, 6)],
    ['Stone Procession', elite(group('golem', 3, 2.2, 0, 1), 4), group('bellrunner', 8, 0.5, 6)],
    ['Long Shadows', group('duskhound', 6, 0.38, 0, 1), group('sledguard', 4, 1.5, 8), group('mirage', 2, 2.4, 10)],
    ['Cargo in the Sky', group('carrier', 2, 3), group('runner', 10, 0.5, 5, 1), elite(group('kilnback', 3, 1.4, 9), 3)],
    ['The Last Wind', elite(group('golem', 3, 2), 2.5), group('mirage', 3, 2.4, 6, 1),
      group('sledguard', 5, 1.5, 8, 1), group('bellrunner', 9, 0.5, 16)],
  ]),
  scriptedBuildOrder: sunspireBuilds([14, 16, 3, 13, 10, 5, 1, 11, 12, 7]),
  weakBuildOrder: sunspireBuilds([4, 7, 8, 9, 0, 6, 2]),
} satisfies ChapterIsland;
