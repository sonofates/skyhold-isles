import type { ChapterIsland } from './chapterIsland.ts';
import { sunspireBuilds, sunspireWaves } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i47.json';

const layout2d = parseLevel2D(json);

export const I47 = {
  id: 'i47',
  index: 46,
  name: 'Windscar Steps',
  subtitle: 'Watch both stair gates. The wind-carved bowls bring the two columns back toward the inner keep.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1947,
  startingGold: 425,
  enemyHpScale: 3.0,
  waveHpGrowth: 0.05,
  waves: sunspireWaves(18, 2),
  scriptedBuildOrder: sunspireBuilds([14, 16, 3, 13, 10, 5, 1, 11, 12, 7]),
  weakBuildOrder: sunspireBuilds([0, 6, 2, 4, 7, 8, 9]),
} satisfies ChapterIsland;
