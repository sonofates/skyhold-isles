import type { ChapterIsland } from './chapterIsland.ts';
import { sunspireBuilds, sunspireWaves } from './chapter6Waves.ts';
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
  enemyHpScale: 5.0,
  waveHpGrowth: 0.05,
  waves: sunspireWaves(21, 1),
  scriptedBuildOrder: sunspireBuilds([8, 16, 10, 9, 1, 4, 6, 14, 11, 13]),
  weakBuildOrder: sunspireBuilds([0, 12, 5, 3, 7, 15, 2]),
} satisfies ChapterIsland;
