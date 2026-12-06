import { group, type ChapterIsland } from './chapterIsland.ts';
import { elite, sunspire, sunspireBuilds, withHp } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i48.json';

const layout2d = parseLevel2D(json);

export const I48 = {
  id: 'i48',
  index: 47,
  name: 'Three Wells Oasis',
  subtitle: 'Three caravans approach the wells. Protect the shared aqueduct road without abandoning the outer gates.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1948,
  startingGold: 425,
  enemyHpScale: 3.39,
  waveHpGrowth: 0.05,
  // Caravans on three roads; Cloud Haulers carry the cargo, dancers walk in pairs.
  waves: sunspire([
    ['Three Caravans', group('grunt', 6, 0.8), group('runner', 5, 0.5, 2, 1), group('grunt', 6, 0.8, 4, 2)],
    ['Water Bearers', group('warden', 3, 1.6, 0, 1), group('healer', 2, 2, 3), group('bellrunner', 6, 0.6, 5, 2)],
    ['Dust on the Aqueduct', group('mite', 12, 0.23, 0, 2), group('splitter', 4, 1, 4)],
    ['Wheel Wardens', group('brute', 4, 1.3), group('grunt', 6, 0.7, 2, 1), group('mirage', 2, 2.6, 6, 1)],
    ['Cloud Haulers', withHp(group('carrier', 2, 3, 0, 1), 2), group('draftwing', 5, 0.9, 4), group('kilnback', 3, 1.4, 6, 2)],
    ['Two Dust Clouds', group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 12, 2)],
    ['The Well Guard', group('sledguard', 4, 1.6, 0, 1), group('reedpiper', 2, 2.4, 5), group('runner', 8, 0.45, 8, 2)],
    ['Under the Sand', group('burrower', 6, 0.9, 0, 2), group('blinker', 6, 0.9, 6), group('mirage', 2, 2.4, 9, 1)],
    ['Hot Stones', group('kilnback', 4, 1.4), group('healer', 2, 2, 5), group('bellrunner', 8, 0.5, 7, 1)],
    ['Cargo in the Sky', withHp(group('carrier', 3, 2.8), 2.5), group('grunt', 8, 0.7, 5, 2), group('warden', 3, 1.6, 8, 1)],
    ['Shifting Sands', group('splitter', 6, 1, 0, 1), group('hexer', 2, 1.8, 6), group('mite', 14, 0.24, 10, 2)],
    ['Veiled Wells', group('veilcaster', 2, 2), elite(group('golem', 1, 2.8, 4, 1), 3), group('mirage', 3, 2.4, 8, 2)],
    ['The Second Bell', group('bellrunner', 8, 0.5), withHp(group('carrier', 2, 3, 6, 1), 2), group('bellrunner', 8, 0.5, 12, 2)],
    ['Long Shadows', group('duskhound', 6, 0.38, 0, 1), group('sledguard', 4, 1.5, 8), group('healer', 2, 2, 10, 2)],
    ['The Dry Season', elite(group('golem', 1, 2.2, 0, 2), 2), group('kilnback', 4, 1.4, 5), group('mirage', 2, 2.4, 9, 1)],
    ['Last Water', elite(group('golem', 2, 2), 1), group('carrier', 3, 2.8, 6, 1), group('sledguard', 5, 1.5, 8, 2),
      group('mirage', 2, 2.4, 12), group('bellrunner', 9, 0.5, 16, 1)],
  ]),
  scriptedBuildOrder: sunspireBuilds([12, 13, 4, 14, 8, 15, 2, 11, 6, 3]),
  weakBuildOrder: sunspireBuilds([0, 5, 1, 7, 6, 9, 10]),
} satisfies ChapterIsland;
