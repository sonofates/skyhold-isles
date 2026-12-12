import { Container, Sprite, type Texture } from 'pixi.js';
import { tryTexture } from './assets2d.ts';

// Reuse the original biome paintings. Vite fingerprints the files, Pixi fetches only this island's set.
const art = {
  apple: new URL('../../design/art-2d/v2/biomes/orchard/apple-tree.webp', import.meta.url).href,
  buds: new URL('../../design/art-2d/v2/biomes/orchard/buttercups.webp', import.meta.url).href,
  fence: new URL('../../design/art-2d/v2/biomes/orchard/fence-corner.webp', import.meta.url).href,
  cypress: new URL('../../design/art-2d/v2/biomes/orchard/cypress.webp', import.meta.url).href,
  hay: new URL('../../design/art-2d/v2/biomes/orchard/hay-sheaf.webp', import.meta.url).href,
  rail: new URL('../../design/art-2d/v2/biomes/orchard/balustrade.webp', import.meta.url).href,
  rush: new URL('../../design/art-2d/v2/biomes/tidal/salt-grass.webp', import.meta.url).href,
  palm: new URL('../../design/art-2d/v2/biomes/tidal/fan-palm.webp', import.meta.url).href,
  drift: new URL('../../design/art-2d/v2/biomes/tidal/driftwood.webp', import.meta.url).href,
  fir: new URL('../../design/art-2d/v2/biomes/highlands/snow-fir.webp', import.meta.url).href,
  cairn: new URL('../../design/art-2d/v2/biomes/highlands/cairn.webp', import.meta.url).href,
  oats: new URL('../../design/art-2d/v2/biomes/highlands/silver-grass.webp', import.meta.url).href,
  flag: new URL('../../design/art-2d/v2/biomes/highlands/torn-standard.webp', import.meta.url).href,
  ruin: new URL('../../design/art-2d/v2/biomes/highlands/broken-wall.webp', import.meta.url).href,
  reeds: new URL('../../design/art-2d/v2/biomes/terraces/cattails.webp', import.meta.url).href,
  fern: new URL('../../design/art-2d/v2/biomes/terraces/fern.webp', import.meta.url).href,
  willow: new URL('../../design/art-2d/v2/biomes/terraces/willow.webp', import.meta.url).href,
  jade: new URL('../../design/art-2d/v2/biomes/terraces/jade-cluster.webp', import.meta.url).href,
  lantern: new URL('../../design/art-2d/v2/biomes/terraces/lantern-hook.webp', import.meta.url).href,
};

// Map pixels at the feet, then height. Negative height faces the prop the other way.
// Each cluster sits outside the build rings and travel lanes, behind all interactive layers.
type Prop = readonly [key: keyof typeof art, x: number, y: number, height: number];
export const OPENING_SCENERY: Readonly<Record<string, readonly Prop[]>> = {
  l1c: [
    ['apple', 628, 315, 86], ['buds', 611, 328, 26],
    ['apple', 1117, 546, -93], ['buds', 1153, 553, 29], ['buds', 1085, 547, 20],
    ['hay', 1580, 339, 47], ['hay', 1609, 342, -35], ['fence', 1557, 350, -32],
    ['lantern', 340, 380, 40], ['buds', 1017, 626, 31], ['buds', 1047, 635, 21],
    ['buds', 801, 221, 24], ['fence', 1377, 626, 44], ['buds', 1407, 634, 32],
  ],
  i01: [
    ['apple', 820, 204, 124], ['buds', 780, 211, 35], ['fence', 881, 215, 46],
    ['apple', 395, 514, -82], ['buds', 461, 542, 26], ['buds', 1092, 709, 35],
    ['fence', 635, 668, -41], ['buds', 595, 671, 24], ['buds', 1386, 475, 25],
  ],
  i02: [
    ['rush', 810, 214, 60], ['rush', 834, 219, -38], ['rush', 1070, 678, 56],
    ['palm', 350, 486, 119], ['rush', 382, 493, 38], ['drift', 1446, 678, -45],
    ['palm', 1491, 201, -109], ['rush', 1471, 202, 31],
  ],
  i03: [
    ['fir', 578, 523, 91], ['cairn', 426, 499, 38],
    ['fir', 1335, 646, -105], ['oats', 1311, 664, 36],
    ['cairn', 754, 300, 56], ['oats', 717, 301, 34], ['oats', 1192, 459, -31],
  ],
  i04: [
    ['willow', 1500, 446, 112], ['fern', 1451, 455, 38], ['fern', 515, 683, 41],
    ['jade', 748, 475, 65], ['fern', 712, 478, -34], ['fern', 1060, 535, 36],
    ['reeds', 568, 247, 48], ['reeds', 1203, 281, -41],
  ],
  i05: [
    ['hay', 321, 413, 80], ['hay', 365, 424, 56], ['fence', 321, 434, -41],
    ['hay', 1274, 694, 65], ['hay', 1312, 702, -51], ['fence', 1354, 699, 43],
    ['oats', 647, 518, -45], ['oats', 676, 513, 31], ['hay', 1001, 214, 47],
  ],
  i06: [
    ['rush', 566, 717, 36],
    ['palm', 1368, 447, -98], ['rush', 1404, 419, 39], ['drift', 880, 244, -38],
    ['rush', 575, 276, -42], ['rush', 1104, 595, 38],
  ],
  i07: [
    ['flag', 509, 275, 76], ['ruin', 567, 285, 58], ['oats', 487, 277, 40],
    ['flag', 1133, 640, -67], ['oats', 1148, 671, -45],
    ['oats', 1401, 272, 40], ['cairn', 429, 671, 45],
  ],
  i08: [
    ['reeds', 695, 409, 45], ['reeds', 1141, 263, -42],
    ['willow', 536, 648, 96], ['reeds', 575, 650, -39], ['reeds', 1260, 672, 45],
    ['ruin', 1479, 477, 55],
  ],
  i09: [
    ['cypress', 478, 211, 115], ['cypress', 539, 211, 89], ['rail', 511, 226, 47],
    ['cypress', 1121, 631, 99], ['cypress', 1170, 637, 71], ['rail', 1145, 649, 40],
    ['flag', 1180, 440, 69], ['flag', 1405, 361, -69], ['cypress', 353, 716, 99],
  ],
};

export function isOpeningIsland(id: string): boolean {
  return Object.hasOwn(OPENING_SCENERY, id);
}

export function dressOpeningIsland(id: string, parent: Container, shadow: Texture): void {
  const props = OPENING_SCENERY[id];
  if (!props) return;
  const layer = new Container();
  layer.eventMode = 'none';
  parent.addChildAt(layer, 0);
  // Preallocate slots so network order cannot change which leaves overlap a fence.
  for (const [key, x, y, height] of props) {
    const shade = new Sprite(shadow);
    const prop = new Sprite();
    layer.addChild(shade, prop);
    shade.visible = false;
    void tryTexture(art[key], true).then((tex) => {
      if (!tex || layer.destroyed) return;
      prop.texture = tex;
      prop.anchor.set(0.5, 1);
      prop.position.set(x, y);
      prop.scale.set(height / tex.height, Math.abs(height) / tex.height);
      shade.anchor.set(0.5);
      shade.position.set(x, y - 2);
      shade.width = prop.width * 1.25;
      shade.height = prop.width * 0.38;
      shade.alpha = 0.7;
      shade.visible = true;
    });
  }
}
