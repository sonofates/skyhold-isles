import { group, type ChapterIsland } from './chapterIsland.ts';
import { elite, sunspire, sunspireBuilds, withHp } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i51.json';

const layout2d = parseLevel2D(json);

export const I51 = {
  id: 'i51',
  index: 50,
  name: 'The Hanging Cistern',
  subtitle: 'Watch the cistern gate. Follow the broad water court around to its sheltered inner keep.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1951,
  startingGold: 425,
  enemyHpScale: 2.347,
  waveHpGrowth: 0.05,
  // Burrowers dive under the water court; glass kites and dancers now come together.
  waves: sunspire([
    ['Cistern Scouts', group('grunt', 8, 0.8), group('runner', 6, 0.5, 4)],
    ['Turquoise Guard', group('warden', 4, 1.6), group('healer', 2, 2, 5)],
    ['Under the Water Court', group('burrower', 6, 0.9), group('grunt', 6, 0.8, 6)],
    ['Sails over Water', group('draftwing', 5, 0.85), group('bellrunner', 6, 0.6, 4)],
    ['Shimmer', group('brute', 4, 1.3), group('mirage', 2, 2.6, 4)],
    ['Sand in the Gears', group('mite', 14, 0.22), group('splitter', 5, 0.9, 6)],
    ['Two Dust Clouds', group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 12)],
    ['Deep Diggers', group('burrower', 7, 0.85), group('hexer', 2, 1.8, 3), group('sledguard', 3, 1.6, 6)],
    ['Kiln Steam', group('kilnback', 4, 1.4), group('mirage', 2, 2.4, 5), group('healer', 2, 2, 8)],
    ['High Sails', group('draftwing', 4, 0.85), group('blinker', 6, 0.9, 5)],
    ['Stone Procession', elite(group('golem', 2, 2.2), 4), group('reedpiper', 2, 2.4, 4)],
    ['Glass Flight', group('glasswing', 5, 0.8), group('duskhound', 5, 0.4, 6)],
    ['The Spiral', group('burrower', 6, 0.9), withHp(group('bellrunner', 8, 0.5, 6), 2), group('veilcaster', 2, 1.8, 10)],
    ['Cargo in the Sky', group('carrier', 2, 3), withHp(group('runner', 10, 0.5, 5), 2), group('warden', 4, 1.6, 9)],
    ['Long Shadows', group('duskhound', 6, 0.38), group('mirage', 3, 2.4, 6), elite(group('sledguard', 3, 1.5, 10), 4.5)],
    ['The Cistern Gate', elite(group('golem', 2, 2), 3), group('burrower', 6, 0.9, 6), group('glasswing', 3, 0.9, 10),
      group('sledguard', 4, 1.5, 12), group('bellrunner', 9, 0.5, 18)],
  ]),
  scriptedBuildOrder: sunspireBuilds([16, 0, 1, 15, 2, 7, 8, 12, 14, 3]),
  weakBuildOrder: sunspireBuilds([16, 6, 1, 4, 10, 11, 13]),
} satisfies ChapterIsland;
