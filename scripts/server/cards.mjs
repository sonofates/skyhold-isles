import assert from 'node:assert/strict';
import { log } from 'node:console';
import { mkdir, writeFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { card, cardFont, landing, rescueFrame } from '../../.challenge/handler.mjs';
import { DEMO_IDS } from '../../src/challenge/ids.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { setupFor } from '../../src/challenge/setup.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { sceneFor } from '../../src/server/rescueSolver.ts';
import { sampleBattle } from './samples.mjs';
import { shareProfile } from '../../src/challenge/profile.ts';

await mkdir('qa-out/cards', { recursive: true });
const sizes = [];
function metadata(info, sample = false) {
  const origin = 'https://example.test';
  const html = landing(info, origin, sample);
  assert.ok(html.includes('<html lang="' + info.locale + '">'));
  const tags = [...html.matchAll(/<meta property="(og:[^"]+)" content="([^"]*)">/g)];
  assert.doesNotMatch(html, /<meta name="og:/);
  assert.equal(tags.length, 11);
  const props = Object.fromEntries(tags.map(([, name, value]) => [name, value]));
  const challenge =
    info.locale === 'tr' ? 'Ben kurtaramadım. Sen kurtarabilir misin?' : "I couldn't save it. Can you?";
  const suffix = info.displayName === 'Kaptan' ? '' : ' — ' + info.displayName;
  assert.equal(props['og:description'], challenge + suffix);
  assert.equal(props['og:locale'], info.locale === 'tr' ? 'tr_TR' : 'en_US');
  const image = new globalThis.URL(props['og:image']);
  assert.equal(image.origin, origin);
  assert.equal(image.pathname, sample ? '/sample/' + info.locale + '/card.jpg' : '/og/' + info.code + '.jpg');
  assert.match(image.search, /^\?v=[a-f0-9]{12}$/);
  assert.ok(html.includes('<meta name="twitter:image" content="' + image.href + '">'));
  return html;
}
for (const id of DEMO_IDS) {
  const world = new SimWorld(getLevelById(id), new EventBus(), setupFor(id, 12345));
  world.placeTowerOnPlot(0, 'archer');
  world.startNextWave();
  while (world.tick < 1500 && world.outcome === 'ongoing') world.fixedTick(1 / 60);
  const scene = sceneFor(world);
  world.dispose();
  for (const locale of ['tr', 'en']) {
    const info = {
      code: '0123456789abcdef',
      island: id,
      seconds: 25,
      attempts: 0,
      wins: 0,
      wave: scene.wave,
      scene,
      ...shareProfile(locale, id === 'i08' ? 'Çağrı Özçelik Güneş' : 'Emre'),
    };
    const html = metadata(info);
    const frame = rescueFrame(info);
    assert.equal(frame.visible.filter((p) => !p.tower).length + frame.incoming, scene.enemies.length);
    assert.ok(!html.includes('id="attempts">0'));
    assert.ok(html.includes('id="totals" hidden'));
    assert.ok(html.includes(locale === 'tr' ? 'İlk kurtaran sen ol!' : 'Be the first to rescue it!'));
    assert.ok(
      landing({ ...info, attempts: 9, wins: 2 }, 'https://example.test').includes('id="totals" hidden'),
    );
    assert.ok(landing({ ...info, attempts: 10 }, 'https://example.test').includes('id="attempts">10'));
    const jpeg = await card(info);
    assert.ok(jpeg.length <= 300000, id + ' ' + locale + ' OG exceeds 300 KB');
    assert.deepEqual([...jpeg.slice(0, 3)], [255, 216, 255]);
    const img = await loadImage(jpeg);
    assert.deepEqual([img.width, img.height], [1200, 630]);
    sizes.push(jpeg.length);
    await writeFile('qa-out/cards/' + id + '-' + locale + '.jpg', jpeg);
  }
}
// Compare decoded map pixels, not compressed bytes or text. Cover a defense
// next to the keep and a distant build that needs the overview.
const sample = { ...sampleBattle(), locale: 'tr', code: '0123456789abcdef' };
async function pixels(info, name) {
  const bytes = await card(info);
  assert.ok(bytes.length < 250000);
  const image = await loadImage(bytes);
  const ctx = createCanvas(1200, 630).getContext('2d');
  ctx.drawImage(image, 0, 0);
  if (name) await writeFile('qa-out/' + name + '.jpg', bytes);
  return ctx.getImageData(0, 0, 1200, 630).data;
}
function changes(a, b, first, last) {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    const x = (i / 4) % 1200;
    if (
      x >= first &&
      x < last &&
      Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 100
    )
      n++;
  }
  return n;
}
for (const locale of ['tr', 'en']) {
  metadata({ ...sample, locale }, true);
  metadata({ ...sample, locale, displayName: 'Kaptan' });
}
const frame = rescueFrame(sample);
const defenders = frame.visible.filter((p) => p.tower);
const shown = frame.visible.length - defenders.length;
assert.equal(defenders.length, 2);
assert.ok(shown >= 8, 'close-up should show the attacking group');
assert.equal(shown + frame.incoming, sample.scene.enemies.length);
assert.ok(frame.incoming > 0);
log('Main frame', shown, 'incoming', frame.incoming, 'total', sample.scene.enemies.length);
const actual = await pixels(sample, 'defense');
const variant = (overrides, file) => pixels({ ...sample, scene: { ...sample.scene, ...overrides } }, file);
const empty = { ...sample.scene, enemies: [] };
assert.equal(rescueFrame({ ...sample, scene: empty }).incoming, 0);
const quiet = await variant(empty);
assert.ok(changes(actual, quiet, 283, 532) > 5000, 'missing incoming badge');
const bare = await variant({ towers: [] });
assert.ok(changes(actual, bare, 570, 1154) > 5000, 'missing close-up tower sprites');
const layout = getLevelById(sample.island).layout2d;
const far = { ...sample.scene.towers[0], ...layout.plots[0] };
assert.ok(changes(await variant({ towers: [far] }, 'overview'), bare, 570, 1154) > 2000, 'missing overview');
const last = await variant({ lives: 1 }, 'last-life');
assert.ok(changes(last, actual, 108, 242) > 100, 'missing low-life warning');
let red = 0;
for (let y = 530; y < 580; y++)
  for (let x = 110; x < 223; x++) {
    const i = (y * 1200 + x) * 4;
    if (last[i] > 200 && last[i + 1] < 160 && last[i + 2] < 160) red++;
  }
assert.ok(red > 80, 'last life should be red');
assert.ok(landing(sample, 'https://example.test').includes('Kalenin düşmesine 15 sn'));
// Check the actual registered canvas stack. Each companion glyph is built from
// the base letter plus a mark and must keep that letter's advance width.
const ctx = createCanvas(200, 200).getContext('2d');
ctx.font = cardFont(100);
for (const [accent, base] of ['şs', 'ŞS', 'ğg', 'ĞG', 'İI']) {
  const a = ctx.measureText(accent);
  const b = ctx.measureText(base);
  assert.ok(Math.abs(a.width - b.width) < 0.1, 'Wrong OG font for ' + accent);
  const mark = 'şŞ'.includes(accent) ? 'actualBoundingBoxDescent' : 'actualBoundingBoxAscent';
  assert.ok(a[mark] > b[mark], 'Missing mark for ' + accent);
}
log('OG Turkish glyphs verified: ş Ş ğ Ğ İ');
log(sizes.length + ' JPEG cards 1200x630', Math.min(...sizes), 'to', Math.max(...sizes), 'bytes');
assert.ok(Math.max(...sizes) < 250000);
