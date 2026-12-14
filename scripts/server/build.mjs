import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { DEMO_IDS } from '../../src/challenge/ids.ts';
await build({
  entryPoints: ['src/server/telemetry.ts'],
  outfile: '.challenge/telemetry.mjs',
  platform: 'node',
  target: 'node22',
  format: 'esm',
  bundle: true,
  packages: 'external',
});
const asset = (path) => readFileSync(path).toString('base64');
const ui = (path) => asset('public/art2d/ui/' + path + '.webp');
const font = (name) =>
  asset('node_modules/@fontsource-variable/fredoka/files/fredoka-' + name + '-wght-normal.woff2');
const art = JSON.parse(readFileSync('public/art2d/manifest.json', 'utf8'));
const image = (path) => asset('public/art2d/' + path);
const card = {
  sky: ui('title/keyart'),
  logo: ui('title/logo'),
  latin: font('latin'),
  ext: font('latin-ext'),
  tr: asset('public/fonts/fredoka-tr-700.otf'),
  heart: image(art.ui.heart),
  gold: image(art.ui.gold),
};
for (const id of DEMO_IDS) {
  const layout = getLevelById(id).layout2d;
  card[id] = image(art.maps[layout.image + '@1x'] ?? art.maps[layout.image]);
  const front = layout.gates.find((g) => g.role === 'goal')?.front;
  if (front) card[front.art] = image(art.overlays[front.art]);
}
for (const id of ['grunt', 'runner', 'splitter', 'brute', 'healer', 'flyer', 'boss'])
  card[id] = image(art.enemies[art.enemyMap[id]].file);
for (const id of ['archer', 'tesla', 'cannon', 'barracks', 'mortar', 'ballista', 'beacon', 'frost'])
  art.towers[id].tiers.forEach((file, i) => {
    card[id + (i + 1)] = image(file);
  });
// Stable between identical builds. A changed renderer or bundled artwork
// gives crawlers a new image URL without changing the invitation itself.
const assets = JSON.stringify(card);
const version = createHash('sha256')
  .update(readFileSync('src/server/social.ts'))
  .update(assets)
  .digest('hex')
  .slice(0, 12);
await build({
  define: { __CARD__: assets, __CARD_VERSION__: JSON.stringify(version) },
  stdin: {
    resolveDir: '.',
    contents:
      "export {handle,serve} from './src/server/gateway.ts'; export {card,cardFont,landing,rescueFrame} from './src/server/social.ts';",
  },
  outfile: '.challenge/handler.mjs',
  platform: 'node',
  target: 'node22',
  format: 'esm',
  bundle: true,
  packages: 'external',
});
