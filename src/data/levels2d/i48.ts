import type { ChapterIsland } from './chapterIsland.ts';
import { sunspireBuilds, sunspireWaves } from './chapter6Waves.ts';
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
  enemyHpScale: 3.9,
  waveHpGrowth: 0.05,
  waves: sunspireWaves(19, 3),
  scriptedBuildOrder: sunspireBuilds([12, 13, 4, 14, 8, 15, 2, 11, 6, 3]),
  weakBuildOrder: sunspireBuilds([0, 5, 1, 7, 6, 9, 10]),
} satisfies ChapterIsland;
