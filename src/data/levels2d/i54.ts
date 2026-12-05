import { group, type ChapterIsland } from './chapterIsland.ts';
import { elite, sunspire, sunspireBuilds, withHp } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i54.json';

const layout2d = parseLevel2D(json);

export const I54 = {
  id: 'i54',
  index: 53,
  name: 'Sunspire Sanctum',
  subtitle: 'Break the Dune Wyrm’s coils, then its head. If the wyrm reaches the keep, Skyhold falls.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1954,
  startingGold: 425,
  enemyHpScale: 3.283,
  waveHpGrowth: 0.05,
  defeatOnStoryLeak: ['dune_wyrm'],
  waves: sunspire([
    ['Temple Scouts', group('grunt', 6, 0.8), group('runner', 6, 0.5, 2, 1), group('grunt', 6, 0.8, 4, 2)],
    ['Ceremonial Guard', group('warden', 4, 1.6, 0, 1), group('healer', 2, 2, 3), group('bellrunner', 6, 0.6, 5, 2)],
    ['Shimmering Steps', group('grunt', 6, 0.7), group('brute', 4, 1.3, 3, 2), group('mirage', 2, 2.6, 4)],
    ['Glass Kites', group('glasswing', 4, 0.8), group('splitter', 5, 0.9, 4, 1)],
    ['Sand in the Gears', group('mite', 14, 0.22, 0, 2), group('kilnback', 4, 1.4, 5)],
    ['Two Dust Clouds', group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 12, 1)],
    ['Gate Wardens', group('sledguard', 4, 1.6, 0, 2), group('reedpiper', 2, 2.4, 4), group('mirage', 2, 2.4, 6, 1)],
    ['Under the Temple', group('burrower', 6, 0.9, 0, 1), group('blinker', 6, 0.9, 8)],
    ['Sun Wings', group('glasswing', 6, 0.75), group('warden', 3, 1.6, 3, 2), group('draftwing', 6, 0.8, 5)],
    ['Stone Procession', elite(group('golem', 3, 2.2), 2.67), group('healer', 2, 2, 4, 1), group('bellrunner', 8, 0.5, 6, 2)],
    ['Veiled Court', group('veilcaster', 3, 1.8, 0, 1), group('grunt', 8, 0.7, 3, 2), group('mirage', 3, 2.4, 5)],
    ['Kiln Fire', group('kilnback', 5, 1.3, 0, 2), group('hexer', 2, 1.8, 4), group('runner', 10, 0.5, 6, 1)],
    ['Long Shadows', group('duskhound', 6, 0.38), group('sledguard', 4, 1.5, 8, 1), group('glasswing', 4, 0.8, 10)],
    ['Cargo in the Sky', group('carrier', 3, 2.8), group('bellrunner', 9, 0.5, 6, 2), group('warden', 4, 1.6, 9)],
    ['The Second Bell', group('bellrunner', 8, 0.5, 0, 1), group('mirage', 3, 2.4, 6), group('bellrunner', 8, 0.5, 12, 2)],
    ['Mirror Towers', elite(group('golem', 3, 2.2, 0, 1), 2.67), group('kilnback', 4, 1.4, 5), group('glasswing', 5, 0.75, 8)],
    ['Sandstorm', group('duskhound', 6, 0.38, 0, 2), group('sledguard', 5, 1.5, 6), group('mirage', 3, 2.4, 9, 1),
      group('healer', 2, 2, 12, 1)],
    // The side gates send the vanguard; the Wyrm takes the main road with a glass escort behind it.
    ['The Dune Wyrm', group('duskhound', 5, 0.4, 4, 1), group('sledguard', 4, 1.5, 6, 2), group('mirage', 2, 2.4, 10),
      withHp(group('dune_wyrm', 1, 1, 18), 0.68), group('glasswing', 4, 0.9, 21)],
  ]),
  scriptedBuildOrder: sunspireBuilds([12, 13, 16, 11, 0, 10, 6, 4, 1, 9]),
  weakBuildOrder: sunspireBuilds([2, 5, 16, 3, 14, 8, 15]),
} satisfies ChapterIsland;
