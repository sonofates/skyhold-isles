import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { DEMO_IDS } from '../../src/challenge/ids.ts';
const asset = (path) => readFileSync(path).toString('base64');
const ui = (path) => asset('public/art2d/ui/' + path + '.webp');
const font = (name) =>
  asset('node_modules/@fontsource-variable/fredoka/files/fredoka-' + name + '-wght-normal.woff2');
const card = {
  sky: ui('title/keyart'),
  logo: ui('title/logo'),
  latin: font('latin'),
  ext: font('latin-ext'),
  ...Object.fromEntries(DEMO_IDS.map((id) => [id, ui('island-' + id)])),
};
await build({
  define: { __CARD__: JSON.stringify(card) },
  entryPoints: ['src/server/gateway.ts'],
  outfile: '.challenge/handler.mjs',
  platform: 'node',
  target: 'node22',
  format: 'esm',
  bundle: true,
  packages: 'external',
});
