import { group, type ChapterIsland } from './chapterIsland.ts';
import { elite, sunspire, sunspireBuilds } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i46.json';

const layout2d = parseLevel2D(json);

export const I46 = {
  id: 'i46',
  index: 45,
  name: 'Sailwake Landing',
  subtitle: 'Secure the caravan quay. The curling road gives the new Sun Lens time to hold its beam.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1946,
  startingGold: 425,
  enemyHpScale: 4.894,
  waveHpGrowth: 0.05,
  // Older foes only: the Sun Lens gets its armoured giants before the new dune foes arrive (i47 on).
  waves: sunspire([
    ['Quay Scouts', group('grunt', 8, 0.8), group('runner', 6, 0.5, 4)],
    ['Brass Shields', group('warden', 4, 1.6), group('healer', 2, 2, 5)],
    ['Sails on the Horizon', group('draftwing', 6, 0.9), group('bellrunner', 6, 0.6, 6)],
    ['The First Giant', group('golem', 2, 3), group('grunt', 8, 0.7, 3)],
    ['Sand in the Gears', group('mite', 14, 0.22), group('splitter', 5, 0.9, 6)],
    ['Kiln Carts', group('kilnback', 4, 1.4), group('hexer', 2, 1.8, 6)],
    ['Two Dust Clouds', group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 12)],
    ['Caravan Guard', group('sledguard', 4, 1.6), group('reedpiper', 2, 2.4, 5)],
    ['Under the Dunes', group('burrower', 6, 0.9), group('blinker', 6, 0.9, 8)],
    ['Veiled Sails', group('veilcaster', 2, 2), group('draftwing', 6, 0.85, 3), group('brute', 4, 1.3, 8)],
    ['Stone Procession', elite(group('golem', 3, 2.2), 1.51), group('healer', 3, 1.6, 4)],
    ['Hot Wind', group('bellrunner', 10, 0.45), group('kilnback', 4, 1.4, 7)],
    ['Cargo in the Sky', group('carrier', 2, 3), group('runner', 10, 0.5, 6), group('warden', 4, 1.6, 10)],
    ['Long Shadows', group('duskhound', 6, 0.38), group('hexer', 2, 1.8, 6), elite(group('sledguard', 3, 1.5, 10), 1.51)],
    ['Sun on the Sails', elite(group('golem', 3, 2), 4.46), group('sledguard', 5, 1.5, 8),
      group('veilcaster', 2, 1.8, 12), group('bellrunner', 9, 0.5, 16)],
  ]),
  scriptedBuildOrder: sunspireBuilds([10, 13, 3, 16, 12, 11, 5, 2, 14, 0]),
  weakBuildOrder: sunspireBuilds([1, 6, 4, 7, 8, 0, 9]),
} satisfies ChapterIsland;
