import type { ChapterIsland } from './chapterIsland.ts';
import { sunspireBuilds, sunspireWaves } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i51.json';

const layout2d = parseLevel2D(json);

export const I51 = {
  id: 'i51',
  index: 50,
  name: 'The Hanging Cistern',
  subtitle: 'Watch the cistern gate. Follow the broad water court around to its sheltered inner keep.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1951,
  startingGold: 425,
  enemyHpScale: 3.6,
  waveHpGrowth: 0.05,
  waves: sunspireWaves(20, 1),
  scriptedBuildOrder: sunspireBuilds([16, 0, 1, 15, 2, 7, 8, 12, 14, 3]),
  weakBuildOrder: sunspireBuilds([9, 6, 5, 4, 10, 11, 13]),
} satisfies ChapterIsland;
