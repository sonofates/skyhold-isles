import assert from 'node:assert/strict';
import { log } from 'node:console';
import { mkdir, writeFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { card, cardFont, landing } from '../../.challenge/handler.mjs';
import { DEMO_IDS } from '../../src/challenge/ids.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { setupFor } from '../../src/challenge/setup.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { sceneFor } from '../../src/server/rescueSolver.ts';
import { shareProfile } from '../../src/challenge/profile.ts';

await mkdir('qa-out/cards', { recursive: true });
const sizes = [];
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
    const html = landing(info, 'https://example.test');
    assert.ok(html.includes('lang="' + locale + '"'));
    assert.ok(html.includes('0123456789abcdef.jpg'));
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
