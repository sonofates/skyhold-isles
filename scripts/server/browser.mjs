import { createServer } from 'node:http';
import { Buffer } from 'node:buffer';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { URL } from 'node:url';
import { log } from 'node:console';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { localPool, secret } from './local.mjs';
import { serve } from '../../.challenge/handler.mjs';

const { Request } = globalThis;
const db = await localPool();
const mimes = {
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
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
      const response = await serve(request, db, secret, '127.0.0.1');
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
let player, friend;
async function receipt(page) {
  const r = await page.waitForResponse((r) => r.url().includes('?op=score&'), { timeout: 210000 });
  assert.ok(r.ok(), await r.text());
  const result = await r.json();
  await page.waitForSelector('dialog .sharing button');
  return result;
}
try {
  player = await open(1100, 650);
  await player.goto(origin + '/2d.html?level=i09');
  await player.waitForSelector('#stage[data-ready]');
  await player.waitForTimeout(600);
  await player.mouse.click(164, 425);
  await player.mouse.click(1065, 35);
  await player.waitForTimeout(2000);
  await shot(player, 'battle');
  const result = await receipt(player);
  assert.equal(result.result.outcome, 'lost');
  await shot(player, 'loss');
  await player.locator('.sharing button').filter({ hasText: 'Copy link' }).click();
  const url = await player.evaluate(() => globalThis.navigator.clipboard.readText());
  assert.equal(url, origin + '/play/' + result.code);
  await player.goto(url, { waitUntil: 'networkidle' });
  await shot(player, 'invite');
  const image = await player.locator('[property="og:image"]').getAttribute('content');
  const data = await (await player.request.get(image)).body();
  assert.equal(data.readUInt32BE(16), 1200);
  assert.equal(data.readUInt32BE(20), 630);
  await writeFile('qa-out/invite.png', data);
  friend = await open(390, 844);
  await friend.goto(url, { waitUntil: 'networkidle' });
  await shot(friend, 'invite-mobile');
  assert.equal(await friend.locator('#attempts').innerText(), '0');
  const issued = friend.waitForResponse((r) => r.url().includes('op=start'));
  await friend.locator('a.gold').click();
  const session = await (await issued).json();
  assert.equal(session.handoff.tick, result.result.totalTicks - 900);
  await friend.waitForSelector('dialog.takeover');
  await friend.waitForTimeout(800);
  await shot(friend, 'ready');
  const submitted = receipt(friend);
  await friend.locator('button.gold').click();
  const newResult = await submitted;
  assert.equal(newResult.code, result.code);
  assert.equal(newResult.result.stateHash, result.result.stateHash);
  await shot(friend, 'loss-mobile');
  await player.waitForFunction(
    () => globalThis.document.getElementById('attempts').textContent === '1',
    undefined,
    { timeout: 35000 },
  );
  assert.equal(await player.locator('#wins').innerText(), '0');
  log(
    'Verified copy, OG, mobile resumption, live counts',
    result.result.stateHash,
    newResult.result.stateHash,
  );
  assert.deepEqual([...issues], []);
} finally {
  log('browser issues', [...issues].slice(0, 6));
  if (player) await shot(player, 'player-last').catch(() => {});
  if (friend) await shot(friend, 'friend-last').catch(() => {});
  await browser.close();
  server.close();
  await db.end();
}
