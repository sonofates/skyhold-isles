import { createServer } from 'node:http';
import { Buffer } from 'node:buffer';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { URL } from 'node:url';
import { log } from 'node:console';
import assert from 'node:assert/strict';
import { loadImage } from '@napi-rs/canvas';
import { chromium } from 'playwright';
import { localPool, secret } from './local.mjs';
import { serve } from '../../.challenge/handler.mjs';
import { ingest } from '../../.challenge/telemetry.mjs';

const { Request } = globalThis;
const db = await localPool();
const mimes = {
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.otf': 'font/otf',
};
const root = resolve('dist-demo');
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (/^\/(api|play|og)\//.test(url.pathname)) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const request = new Request(url, {
        headers: req.headers,
        method: req.method,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      const response = url.pathname === '/api/telemetry' ? await ingest(request, db) : await serve(request, db, secret, '127.0.0.1');
      res.writeHead(response.status, Object.fromEntries(response.headers));
      const data = Buffer.from(await response.arrayBuffer());
      log(
        url.pathname,
        url.searchParams.get('op'),
        response.status,
        data.byteLength,
        response.ok ? '' : data.toString().slice(0, 70),
      );
      res.end(data);
    } else {
      const path = resolve(root, '.' + url.pathname);
      assert.ok(path.startsWith(root + '/'));
      const file = await readFile(path);
      res.setHeader('Content-Type', mimes[extname(path)] ?? 'application/octet-stream');
      res.end(file);
    }
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const issues = new Set();
async function open(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    locale: width < 600 ? 'tr-TR' : 'en-US',
    hasTouch: width < 600,
    isMobile: width < 600,
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  page.on('pageerror', (e) => {
    issues.add(e.message);
    log(e.stack?.slice(0, 300));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) issues.add(r.status() + ' ' + r.url());
  });
  return page;
}
const shot = (page, key) => page.screenshot({ path: 'qa-out/' + key + '.jpg', quality: 86, timeout: 8000 });
async function checkTurkishFont(page, selector) {
  const results = await page.locator(selector).evaluate(async (el) => {
    const family = globalThis.getComputedStyle(el).fontFamily;
    const ctx = globalThis.document.createElement('canvas').getContext('2d');
    const misses = [];
    for (const weight of [400, 500, 600, 700]) {
      const prefix = weight + ' 100px ';
      const fonts = await globalThis.document.fonts.load(prefix + '"Fredoka TR"', 'şŞğĞİ');
      if (!fonts.some((face) => face.family.includes('Fredoka TR'))) misses.push(weight);
      // Compare against the actual companion face. Chromium rounds the variable
      // base and static accented advances independently at some weights.
      const raster = (font, ch) => {
        ctx.clearRect(0, 0, 140, 140);
        ctx.font = prefix + font;
        ctx.fillText(ch, 10, 105);
        return ctx.canvas.toDataURL();
      };
      for (const ch of 'şŞğĞİ') {
        if (raster(family, ch) !== raster('"Fredoka TR"', ch)) misses.push(weight + ch);
      }
    }
    return misses;
  });
  assert.deepEqual(results, [], 'Turkish font fallback in ' + selector);
}
// Compare the actual controls, including anchors, rather than just their classes.
async function checkResultActions(page) {
  const actions = await page.locator('.battle-result .parchment :is(button,a):visible').evaluateAll((els) =>
    els.map((el) => {
      const s = globalThis.getComputedStyle(el);
      return {
        label: el.textContent,
        primary: el.matches('.actions .main'),
        style: [s.fontFamily, s.fontWeight, s.fontSize, s.borderRadius, s.height],
        face: [s.color, s.backgroundImage],
        fits: el.scrollWidth <= el.clientWidth + 1,
      };
    }),
  );
  assert.ok(actions.length >= 4);
  const primary = actions.filter((a) => a.primary);
  assert.equal(primary.length, 1, 'Expected a single main action');
  const secondary = actions.find((a) => !a.primary);
  assert.notEqual(primary[0].face[1], secondary.face[1], 'Main action must stand out');
  for (const action of actions) {
    assert.deepEqual(action.style, actions[0].style, 'Mismatched result action ' + action.label);
    if (!action.primary) assert.deepEqual(action.face, secondary.face, 'Mismatched secondary ' + action.label);
    assert.ok(action.fits, 'Clipped result action ' + action.label);
  }
  // With no native Share sheet, the remaining two buttons line up with the navigation pair.
  const columns = await page.locator('.battle-result .sharing, .battle-result .actions').evaluateAll((rows) =>
    rows.map((row) => Array.from(row.querySelectorAll('button,a'), (el) => el.offsetWidth)),
  );
  if (columns[0].length === 2) assert.deepEqual(columns[0], columns[1]);
}
let player, friend;
async function receipt(page) {
  const r = await page.waitForResponse((r) => r.url().includes('?op=score&'), { timeout: 210000 });
  assert.ok(r.ok(), await r.text());
  const result = await r.json();
  assert.ok(result.code, 'Expected a solved handoff');
  await page.waitForSelector('dialog .sharing button');
  return result;
}
try {
  player = await open(1100, 650);
  await player.goto(origin + '/2d.html', { waitUntil: 'networkidle' });
  assert.equal(await player.locator('.nickname').count(), 0);
  await shot(player, 'picker');
  await player.locator('nav a').nth(1).click();
  await player.waitForSelector('#stage[data-ready]');
  // Even an English game needs both faces for Turkish names in the first frame.
  const loaded = await player.evaluate(() =>
    Array.from(globalThis.document.fonts)
      .filter((f) => f.family.includes('Fredoka TR') && f.status === 'loaded')
      .map((f) => f.weight.split(' ')[0]),
  );
  assert.ok(loaded.includes('600') && loaded.includes('700'));
  await player.waitForTimeout(600);
  await player.mouse.click(517, 400);
  await player.waitForTimeout(500);
  await player.mouse.move(516, 333);
  await player.waitForTimeout(500);
  await shot(player, 'rate-archer');
  await player.keyboard.press('Escape');
  await player.keyboard.press('n');
  await player.getByText('Go back', { exact: true }).click();
  await player.keyboard.press('n');
  await player.keyboard.press('3');
  await player.locator('.build-focus').waitFor({ state: 'hidden', timeout: 3000 });
  await player.waitForTimeout(2000);
  await shot(player, 'battle');
  const result = await receipt(player);
  assert.equal(result.result.outcome, 'lost');
  await player.locator('.leak').waitFor();
  assert.match(await player.locator('.leak').innerText(), /[1-9]\d* .+ got through\./);
  assert.match(await player.locator('.wishlist').getAttribute('href'), /store[.]steampowered[.]com/);
  const name = player.getByLabel('Your name?', { exact: true });
  assert.equal(await name.inputValue(), '');
  await name.fill('---');
  assert.ok(await player.locator('.nickname .apply').isDisabled());
  await name.fill('Emre');
  const change = player.waitForResponse((r) => r.url().includes('op=share'));
  await player.locator('.nickname .apply').click();
  const named = await (await change).json();
  await player.waitForSelector('.nickname .apply', { state: 'hidden' });
  assert.equal(
    await player.evaluate(() => globalThis.localStorage.getItem('skyhold.publicNickname')),
    'Emre',
  );
  assert.notEqual(named.code, result.code);
  await checkResultActions(player);
  await shot(player, 'loss');
  await player.locator('.sharing button').filter({ hasText: 'Copy link' }).click();
  const url = await player.evaluate(() => globalThis.navigator.clipboard.readText());
  assert.equal(url, origin + '/play/' + named.code);
  const wa = new URL(await player.locator('a.whatsapp').getAttribute('href'));
  assert.equal(wa.origin, 'https://wa.me');
  assert.ok(wa.searchParams.get('text').includes('Emre’s island'));
  assert.ok(wa.searchParams.get('text').endsWith(url));
  await player.goto(url, { waitUntil: 'networkidle' });
  await shot(player, 'invite');
  const image = await player.locator('[property="og:image"]').getAttribute('content');
  assert.match(image, /\.jpg\?v=[a-f0-9]{12}$/);
  assert.equal(await player.locator('[name="twitter:image"]').getAttribute('content'), image);
  const og = await player.request.get(image + '&lang=tr');
  const data = await og.body();
  assert.equal(og.headers()['content-type'], 'image/jpeg');
  assert.ok(data.length <= 300000);
  const picture = await loadImage(data);
  assert.deepEqual([picture.width, picture.height], [1200, 630]);
  await writeFile('qa-out/card-en.jpg', data);
  assert.ok((await player.title()).includes('Emre’s island'));
  friend = await open(390, 844);
  await friend.addInitScript(() => {
    Object.defineProperty(globalThis.navigator, 'share', {
      value: async (payload) => {
        globalThis.shared = payload;
      },
    });
  });
  await friend.goto(url + '?lang=tr', { waitUntil: 'networkidle' });
  await shot(friend, 'invite-mobile');
  assert.equal(await friend.locator('html').getAttribute('lang'), 'en');
  assert.equal(await friend.locator('.counts').innerText(), 'Be the first to rescue it!');
  assert.equal(await friend.locator('#totals').isVisible(), false);
  const issued = friend.waitForResponse((r) => r.url().includes('op=start'));
  await friend.locator('a.gold').click();
  const session = await (await issued).json();
  assert.equal(session.handoff.tick, result.result.totalTicks - result.seconds * 60);
  await friend.waitForSelector('[data-testid=rotate2d]');
  await friend.setViewportSize({ width: 844, height: 390 });
  await friend.waitForSelector('dialog.takeover');
  await friend.waitForTimeout(800);
  const takeover = friend.locator('dialog.takeover');
  await takeover.locator('.islet').evaluate((img) => img.decode());
  assert.ok((await takeover.locator('.islet').getAttribute('src')).endsWith('/island-i01.webp'));
  assert.ok(await takeover.evaluate((panel) => {
    const book = panel.getBoundingClientRect();
    const fold = book.left + book.width / 2;
    const [start, map] = Array.from(panel.querySelectorAll('button'), (el) => el.getBoundingClientRect());
    return panel.scrollHeight <= panel.clientHeight + 1 && panel.scrollWidth <= panel.clientWidth + 1
      && panel.querySelector('.islet').getBoundingClientRect().right < fold
      && panel.querySelector('h1').getBoundingClientRect().left > fold
      && start.left > fold && map.left > fold && map.top - start.bottom >= 10;
  }), 'Takeover content crosses the fold or crowds the controls');
  await shot(friend, 'ready');
  const submitted = receipt(friend);
  await friend.locator('dialog.takeover button.gold').click();
  const newResult = await submitted;
  assert.notEqual(newResult.code, result.code);
  assert.equal(newResult.result.stateHash, result.result.stateHash);
  await checkTurkishFont(friend, 'dialog .story');
  await checkResultActions(friend);
  await shot(friend, 'loss-mobile');
  assert.ok((await friend.locator('.story').innerText()).includes('Kalen düştü.'));
  const field = friend.getByLabel('Adın?', { exact: true });
  await field.fill('Çağrı');
  await checkResultActions(friend);
  await shot(friend, 'editing');
  assert.equal(await friend.locator('.sharing').evaluate((e) => e.inert), true);
  await field.press('Enter');
  await friend.waitForSelector('.nickname .apply', { state: 'hidden' });
  await shot(friend, 'named-tr');
  await friend.getByText('Paylaş', { exact: true }).click();
  const share = await friend.evaluate(() => globalThis.shared);
  assert.ok(share.title && share.text.includes('Çağrı’nın adası') && share.url.startsWith(origin + '/play/'));
  assert.notEqual(share.url, origin + '/play/' + newResult.code);
  assert.ok(
    new URL(await friend.locator('.whatsapp').getAttribute('href')).searchParams
      .get('text')
      .includes(share.url),
  );
  const totals = await (
    await player.request.get(origin + '/api/challenge?op=invite&code=' + result.code)
  ).json();
  assert.deepEqual(totals, { attempts: 1, wins: 0 });
  await player.goto(share.url, { waitUntil: 'networkidle' });
  assert.equal(await player.locator('html').getAttribute('lang'), 'tr');
  assert.equal(await player.locator('.counts').innerText(), 'İlk kurtaran sen ol!');
  await checkTurkishFont(player, '.eyebrow');
  log('Turkish type verified on mobile loss and invitation at 400, 500, 600 and 700');
  assert.ok((await player.title()).includes('Çağrı’nın adası'));
  await shot(player, 'invite-tr');
  const trImage = await player.locator('[property="og:image"]').getAttribute('content');
  assert.match(trImage, /\.jpg\?v=[a-f0-9]{12}$/);
  assert.equal(await player.locator('[name="twitter:image"]').getAttribute('content'), trImage);
  const trData = await (await player.request.get(trImage + '&lang=en')).body();
  assert.ok(trData.length <= 300000);
  await writeFile('qa-out/card-tr.jpg', trData);
  // Exercise a live threshold transition without creating artificial scores.
  await player.route('**/api/challenge?op=invite*', (r) => r.fulfill({ json: { attempts: 10, wins: 1 } }));
  await player.evaluate(() => globalThis.document.dispatchEvent(new globalThis.Event('visibilitychange')));
  await player.waitForSelector('#totals:visible');
  assert.equal(await player.locator('#attempts').innerText(), '10');
  assert.equal(await player.locator('#first').isVisible(), false);
  log(
    'Verified copy, OG, mobile resumption, live counts',
    result.result.stateHash,
    newResult.result.stateHash,
  );
  await field.fill('');
  await friend.locator('.nickname .apply').click();
  await friend.waitForSelector('.nickname .apply', { state: 'hidden' });
  assert.equal(await friend.locator('.status').innerText(), 'Kaptan’ın adası');
  assert.equal(await friend.evaluate(() => globalThis.localStorage.getItem('skyhold.publicNickname')), null);
  // A pressed button must stay under the pointer, including the floating build action.
  const tutorial = await open(844, 390);
  await tutorial.goto(origin + '/2d.html?lang=en&level=i01');
  await tutorial.waitForSelector('#stage[data-ready]');
  const marker = tutorial.locator('.build-focus');
  await marker.waitFor({ state: 'visible' });
  const plot = await marker.boundingBox();
  await tutorial.mouse.click(plot.x + plot.width / 2, plot.y + plot.height / 2);
  await tutorial.waitForFunction((prev) => {
    const box = globalThis.document.querySelector('.build-focus')?.getBoundingClientRect();
    return box?.width && (box.x !== prev.x || box.y !== prev.y);
  }, plot);
  const archer = await marker.boundingBox();
  await tutorial.mouse.click(archer.x + archer.width / 2, archer.y + archer.height / 2);
  const build = tutorial.getByRole('button', { name: 'Build · 50' });
  await build.click({ timeout: 8000 });
  await build.waitFor({ state: 'hidden' });
  await marker.waitFor({ state: 'hidden' });
  await tutorial.close();
  assert.deepEqual([...issues], []);
} finally {
  log('browser issues', [...issues].slice(0, 6));
  if (player) await shot(player, 'player-last').catch(() => {});
  if (friend) await shot(friend, 'friend-last').catch(() => {});
  await browser.close();
  server.close();
  await db.end();
}
