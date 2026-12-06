import { group, type ChapterIsland } from './chapterIsland.ts';
import { elite, sunspire, sunspireBuilds, withHp } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i52.json';

const layout2d = parseLevel2D(json);

export const I52 = {
  id: 'i52',
  index: 51,
  name: 'Needlewind Ridge',
  subtitle: 'Spread your towers along the winding road between the sandstone needles. Use the turns beneath the sails.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1952,
  startingGold: 425,
  enemyHpScale: 3.937,
  waveHpGrowth: 0.05,
  // The windiest island: draftwing sails and glass kites share the sky over one long ridge road.
  waves: sunspire([
    ['Ridge Scouts', group('grunt', 8, 0.8), group('runner', 6, 0.5, 4)],
    ['Needle Guard', group('warden', 4, 1.6), group('hexer', 2, 1.8, 5)],
    ['Wind in the Needles', group('draftwing', 7, 0.8), group('grunt', 6, 0.8, 5)],
    ['Dancers on the Ridge', group('splitter', 5, 0.9), group('mirage', 2, 2.6, 4)],
    ['Kiln Climb', group('kilnback', 4, 1.4), group('healer', 2, 2, 6)],
    ['Glass Kites', group('glasswing', 5, 0.8), group('bellrunner', 8, 0.5, 5)],
    ['Two Dust Clouds', group('duskhound', 5, 0.4), group('duskhound', 5, 0.4, 12)],
    ['Sailcloth', group('draftwing', 8, 0.75), group('sledguard', 3, 1.6, 4)],
    ['Under the Ridge', group('burrower', 6, 0.9), group('mirage', 2, 2.4, 5), group('blinker', 6, 0.9, 8)],
    ['Stone Procession', elite(group('golem', 2, 2.2), 1.35), group('healer', 2, 2, 4)],
    ['Sand in the Gears', group('mite', 14, 0.22), group('runner', 10, 0.5, 6)],
    ['Glass and Sail', group('brute', 4, 1.3), group('glasswing', 5, 0.8, 3), group('draftwing', 6, 0.8, 5)],
    ['Veiled Needles', group('veilcaster', 3, 1.8), group('sledguard', 4, 1.5, 4), group('mirage', 2, 2.4, 9)],
    ['Long Shadows', group('duskhound', 6, 0.38), elite(group('kilnback', 2, 1.4, 6), 4)],
    ['Cargo in the Sky', group('carrier', 3, 2.8), withHp(group('bellrunner', 9, 0.5, 6), 2), group('warden', 4, 1.6, 10)],
    ['High Wind', group('reedpiper', 2, 2.4), group('glasswing', 6, 0.75, 3), group('duskhound', 6, 0.38, 6)],
    ['The Last Needle', elite(group('golem', 2, 2), 3), group('draftwing', 8, 0.75, 6), group('mirage', 3, 2.4, 9),
      group('sledguard', 3, 1.5, 12), group('bellrunner', 8, 0.5, 18)],
  ]),
  scriptedBuildOrder: sunspireBuilds([8, 16, 10, 9, 1, 4, 6, 14, 11, 13]),
  weakBuildOrder: sunspireBuilds([0, 12, 5, 3, 7, 15, 2]),
} satisfies ChapterIsland;
