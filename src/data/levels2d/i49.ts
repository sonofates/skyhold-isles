import type { ChapterIsland } from './chapterIsland.ts';
import { sunspireBuilds, sunspireWaves } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i49.json';

const layout2d = parseLevel2D(json);

export const I49 = {
  id: 'i49',
  index: 48,
  name: 'Mirror Crossing',
  subtitle: 'Use towers that see the crossing twice. Guard the last turn between the mirrors.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1949,
  startingGold: 425,
  enemyHpScale: 5.6,
  waveHpGrowth: 0.05,
  waves: sunspireWaves(19, 1),
  scriptedBuildOrder: sunspireBuilds([11, 13, 9, 8, 0, 10, 16, 5, 2, 1]),
  weakBuildOrder: sunspireBuilds([4, 3, 6, 7, 14, 15, 12]),
} satisfies ChapterIsland;
