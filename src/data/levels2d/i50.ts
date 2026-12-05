import type { ChapterIsland } from './chapterIsland.ts';
import { sunspireBuilds, sunspireWaves } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i50.json';

const layout2d = parseLevel2D(json);

export const I50 = {
  id: 'i50',
  index: 49,
  name: 'Caravan Crown',
  subtitle: 'Hold both sides of the caravan court while the wind wagons unload. The inner curl is your last line.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1950,
  startingGold: 425,
  enemyHpScale: 3.3,
  waveHpGrowth: 0.05,
  waves: sunspireWaves(20, 2),
  scriptedBuildOrder: sunspireBuilds([13, 14, 6, 10, 2, 8, 7, 4, 0, 11]),
  weakBuildOrder: sunspireBuilds([3, 1, 5, 16, 15, 9, 12]),
} satisfies ChapterIsland;
