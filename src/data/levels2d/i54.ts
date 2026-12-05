import type { ChapterIsland } from './chapterIsland.ts';
import { sunspireBuilds, sunspireWaves } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i54.json';

const layout2d = parseLevel2D(json);

export const I54 = {
  id: 'i54',
  index: 53,
  name: 'Sunspire Sanctum',
  subtitle: 'Hold three ceremonial gates and the long approach to the temple. Make your final stand in the sun court.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1954,
  startingGold: 425,
  enemyHpScale: 4.2,
  waveHpGrowth: 0.05,
  waves: sunspireWaves(22, 3),
  scriptedBuildOrder: sunspireBuilds([12, 13, 16, 11, 0, 10, 6, 4, 1, 9]),
  weakBuildOrder: sunspireBuilds([2, 5, 7, 3, 14, 8, 15]),
} satisfies ChapterIsland;
