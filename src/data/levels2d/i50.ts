import { group, type ChapterIsland } from './chapterIsland.ts';
import { elite, sunspire, sunspireBuilds } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i50.json';

const layout2d = parseLevel2D(json);

export const I50 = {
  id: 'i50',
  index: 49,
  name: 'Caravan Crown',
  subtitle: 'Glass kites ride the hot wind. Quick shots crack what heavy bolts cannot.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1950,
  startingGold: 425,
  enemyHpScale: 2.951,
  waveHpGrowth: 0.05,
  // The Glasswing arrives on wave 5 as a flight of four (docs/sky6/sky6-foes.md §4); later flights of
  // five or six ride with hound packs and draftwings.
  waves: sunspire([
    ['Wagon Scouts', group('grunt', 8, 0.8), group('runner', 6, 0.5, 3, 1)],
    ['Market Guards', group('warden', 4, 1.6, 0, 1), group('healer', 2, 2, 4)],
    ['Dancers in the Arcade', group('grunt', 8, 0.7), group('bellrunner', 6, 0.6, 4, 1), group('mirage', 2, 2.6, 5)],
    ['Brass and Dust', group('brute', 4, 1.3), group('mite', 12, 0.23, 4, 1)],
    ['Glass Kites', group('glasswing', 4, 0.8), group('grunt', 6, 0.8, 6, 1)],
    ['Kiln Wagons', group('kilnback', 4, 1.4), group('hexer', 2, 1.8, 5, 1)],
    ['Two Dust Clouds', group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 12, 1)],
    ['Sails Unfurled', group('draftwing', 6, 0.85), group('sledguard', 4, 1.6, 3, 1)],
    ['Under the Market', group('burrower', 6, 0.9, 0, 1), group('mirage', 2, 2.4, 5), group('blinker', 6, 0.9, 8)],
    ['Glass Crown', group('glasswing', 5, 0.8), group('duskhound', 5, 0.4, 5)],
    ['Cargo in the Sky', group('carrier', 2, 3), group('runner', 10, 0.5, 5, 1), group('warden', 4, 1.6, 9)],
    ['Stone Procession', elite(group('golem', 3, 2.2), 1.82), group('healer', 2, 2, 4, 1), group('bellrunner', 8, 0.5, 8, 1)],
    ['Noon Wings', group('glasswing', 6, 0.75), group('splitter', 5, 0.9, 3, 1), group('draftwing', 5, 0.9, 6)],
    ['Mirage Market', group('mirage', 3, 2.4, 0, 1), elite(group('sledguard', 3, 1.5, 3), 1.82), group('reedpiper', 2, 2.4, 6, 1)],
    ['Long Shadows', group('duskhound', 6, 0.38, 0, 1), group('kilnback', 4, 1.4, 6), group('glasswing', 4, 0.8, 10)],
    ['The Wind Wagon', elite(group('golem', 3, 2), 4.26), group('glasswing', 6, 0.75, 8), group('sledguard', 5, 1.5, 10, 1),
      group('mirage', 2, 2.4, 12, 1), group('bellrunner', 9, 0.5, 16)],
  ]),
  scriptedBuildOrder: sunspireBuilds([13, 14, 6, 10, 2, 8, 7, 4, 0, 11]),
  weakBuildOrder: sunspireBuilds([3, 1, 5, 16, 15, 9, 12]),
} satisfies ChapterIsland;
