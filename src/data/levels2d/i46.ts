import type { ChapterIsland } from './chapterIsland.ts';
import { sunspireBuilds, sunspireWaves } from './chapter6Waves.ts';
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
  enemyHpScale: 5.3,
  waveHpGrowth: 0.05,
  waves: sunspireWaves(18, 1),
  scriptedBuildOrder: sunspireBuilds([10, 13, 3, 16, 12, 11, 5, 2, 14, 0]),
  weakBuildOrder: sunspireBuilds([1, 6, 4, 7, 8, 0, 9]),
} satisfies ChapterIsland;
