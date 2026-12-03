import type { ChapterIsland } from './chapterIsland.ts';
import { sunspireBuilds, sunspireWaves } from './chapter6Waves.ts';
import { gridSizeFor, parseLevel2D } from './loader.ts';
import json from './i53.json';

const layout2d = parseLevel2D(json);

export const I53 = {
  id: 'i53',
  index: 52,
  name: 'Dawnglass Works',
  subtitle: 'Stop both columns on the hot glass roads. Defend the furnace until the last lens cools.',
  difficulty: 'Master',
  ...gridSizeFor(layout2d),
  layout2d,
  pathWaypoints: [],
  flightPath: [],
  decorationSeed: 1953,
  startingGold: 425,
  enemyHpScale: 5.0,
  waveHpGrowth: 0.05,
  waves: sunspireWaves(21, 2),
  scriptedBuildOrder: sunspireBuilds([14, 16, 15, 13, 2, 12, 10, 5, 6, 1]),
  weakBuildOrder: sunspireBuilds([3, 4, 11, 0, 8, 7, 9]),
} satisfies ChapterIsland;
