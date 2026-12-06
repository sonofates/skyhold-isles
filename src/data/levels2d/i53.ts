import { group, type ChapterIsland } from './chapterIsland.ts';
import { elite, sunspire, sunspireBuilds, withHp } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i53.json';

const layout2d = parseLevel2D(json);

export const I53 = {
  id: 'i53',
  index: 52,
  name: 'Dawnglass Works',
  subtitle: 'Stop both columns on the hot glass roads. Defend the furnace until the last lens cools.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1953,
  startingGold: 425,
  enemyHpScale: 3.4,
  waveHpGrowth: 0.05,
  // The furnace island: kiln-backed trains on both roads, glass kites over the cooling lenses. The losses build
  // up over the island (docs/sky6/polish-bal.md): a tough kite flight (Glass and Ash) and the stone procession cost
  // lives before the last lens (greedy 17 lost: waves 13 / 14 / 21 = 4 / 6 / 7); the second bell train runs tougher.
  waves: sunspire([
    ['Furnace Scouts', group('grunt', 8, 0.8), group('runner', 6, 0.5, 3, 1)],
    ['Glass Carriers', group('warden', 4, 1.6, 0, 1), group('kilnback', 2, 1.6, 4)],
    ['Hot Roads', group('bellrunner', 8, 0.55), group('grunt', 6, 0.8, 3, 1), group('mirage', 2, 2.6, 5, 1)],
    ['Kiln Fire', group('kilnback', 4, 1.4), group('healer', 2, 2, 5, 1)],
    ['Glass Kites', group('glasswing', 5, 0.8), group('splitter', 5, 0.9, 4, 1)],
    ['Sand in the Gears', group('mite', 14, 0.22, 0, 1), group('brute', 4, 1.3, 5)],
    ['Two Dust Clouds', group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 12, 1)],
    ['Cooling Lenses', group('sledguard', 4, 1.6, 0, 1), group('hexer', 2, 1.8, 3), group('mirage', 2, 2.4, 5)],
    ['Under the Furnace', group('burrower', 6, 0.9), group('blinker', 6, 0.9, 8, 1)],
    ['Kiln Train', group('kilnback', 5, 1.3, 0, 1), group('reedpiper', 2, 2.4, 4), group('grunt', 8, 0.7, 6)],
    ['Glass and Ash', withHp(group('glasswing', 6, 0.75), 1.6), group('duskhound', 5, 0.4, 6)],
    ['Stone Procession', elite(group('golem', 3, 2.2), 2), group('veilcaster', 2, 1.8, 5, 1)],
    ['The Second Bell', group('bellrunner', 8, 0.5), group('mirage', 3, 2.4, 6), withHp(group('bellrunner', 8, 0.5, 12, 1), 2.5)],
    ['Cargo in the Sky', group('carrier', 2, 3), group('runner', 10, 0.5, 5, 1), group('kilnback', 4, 1.4, 9)],
    ['Long Shadows', group('duskhound', 6, 0.38, 0, 1), group('sledguard', 4, 1.5, 8), group('glasswing', 5, 0.8, 10)],
    ['White Heat', group('kilnback', 5, 1.3), elite(group('golem', 1, 2.6, 5, 1), 2), group('mirage', 3, 2.4, 8, 1), group('healer', 2, 2, 10)],
    ['The Last Lens', elite(group('golem', 2, 2), 2.5), group('kilnback', 5, 1.3, 6, 1), group('glasswing', 6, 0.75, 10),
      group('mirage', 3, 2.4, 12), group('bellrunner', 9, 0.5, 18, 1)],
  ]),
  scriptedBuildOrder: sunspireBuilds([14, 16, 15, 13, 2, 12, 10, 5, 6, 1]),
  weakBuildOrder: sunspireBuilds([3, 4, 11, 0, 8, 7, 9]),
} satisfies ChapterIsland;
