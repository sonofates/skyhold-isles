import { group, type ChapterIsland } from './chapterIsland.ts';
import { elite, sunspire, sunspireBuilds } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i49.json';

const layout2d = parseLevel2D(json);

export const I49 = {
  id: 'i49',
  index: 48,
  name: 'Mirror Crossing',
  subtitle: 'Use towers that see the crossing twice. Guard the last turn between the mirrors.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1949,
  startingGold: 425,
  enemyHpScale: 4.888,
  waveHpGrowth: 0.05,
  // Mirrors and veils: Veilcasters cut the reach of towers that see the crossing twice.
  waves: sunspire([
    ['Glints on the Road', group('grunt', 8, 0.8), group('runner', 6, 0.5, 4)],
    ['Brass Mirrors', group('warden', 4, 1.6), group('hexer', 2, 1.8, 5)],
    ['Twice Seen', group('grunt', 8, 0.7), group('mirage', 2, 2.6, 5)],
    ['Sails over the Crossing', group('draftwing', 6, 0.85), group('bellrunner', 6, 0.6, 5)],
    ['Veil Bearers', group('veilcaster', 2, 2), group('brute', 4, 1.3, 3)],
    ['Sand in the Gears', group('mite', 14, 0.22), group('splitter', 5, 0.9, 6)],
    ['Two Dust Clouds', group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 12)],
    ['Mirror Guard', group('sledguard', 4, 1.6), group('healer', 2, 2, 3), group('mirage', 2, 2.4, 6)],
    ['Under the Dunes', group('burrower', 6, 0.9), group('blinker', 6, 0.9, 8)],
    ['The Crossing', group('kilnback', 4, 1.4), group('veilcaster', 3, 1.8, 4), group('grunt', 8, 0.7, 8)],
    ['High Glare', group('draftwing', 7, 0.8), group('carrier', 2, 3, 5)],
    ['Stone Procession', elite(group('golem', 3, 2.2), 1.8), group('mirage', 3, 2.4, 6)],
    ['The Second Bell', group('bellrunner', 8, 0.5), group('reedpiper', 2, 2.4, 5), group('warden', 4, 1.5, 9)],
    ['Long Shadows', group('duskhound', 6, 0.38), group('veilcaster', 2, 1.8, 6), group('sledguard', 4, 1.5, 10)],
    ['Polished Brass', elite(group('golem', 2, 2.8), 1.8), group('kilnback', 4, 1.4, 4), group('healer', 3, 1.7, 7)],
    ['The Great Mirror', elite(group('golem', 3, 2), 1.43), group('veilcaster', 3, 1.6, 6), group('mirage', 3, 2.4, 9),
      group('sledguard', 5, 1.5, 12), group('bellrunner', 9, 0.5, 18)],
  ]),
  scriptedBuildOrder: sunspireBuilds([11, 13, 9, 8, 0, 10, 16, 5, 2, 1]),
  weakBuildOrder: sunspireBuilds([11, 6, 7, 14, 15, 12, 4]),
} satisfies ChapterIsland;
