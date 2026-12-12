// python3 qa/withPreview.py --port=4693 node qa/qaAndroid.mjs --workers=1
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const arg = key => process.argv.find(a => a.startsWith('--' + key + '='))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4381';
const out = arg('out') ?? '.review/son';
mkdirSync(out, { recursive: true });
const problems = [];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// Browser emulation only. These cases check input and layout, not physical GPU speed.
const cases = [
  ['Pixel 7', 'tr'], ['Galaxy S24', 'en'], ['Galaxy A55', 'tr'], ['Galaxy S8', 'en'],
  ['844', 'tr', 844, 390], ['844', 'en', 844, 390], ['667', 'tr', 667, 375],
];
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
try {
  for (const [name, lang, width, height] of cases) {
    const profile = devices[(width ? 'Pixel 7' : name) + ' landscape'];
    assert.match(profile.userAgent, /Android/);
    const page = await browser.newPage({
      ...profile, ...(width ? { viewport: { width, height }, screen: { width, height }, deviceScaleFactor: 1 } : {}),
    });
    const id = lang + '-' + name.toLowerCase().replaceAll(' ', '-');
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', res => {
      if (res.url().includes('/art2d/map-') && res.status() >= 400) errors.push(res.url());
    });
    const wait = () => page.waitForTimeout(650);
    const state = () => page.evaluate(() => window.__p0.state());
    const tap = async p => { await page.touchscreen.tap(p.x, p.y); await wait(); };
    const shot = suffix => page.screenshot({ path: out + '/' + id + '-' + suffix + '.jpg', type: 'jpeg', quality: 88, scale: 'css' });
    const open = async query => page.goto(base + '/2d.html?desktop=0&lang=' + lang + '&' + query);
    try {
      await page.addInitScript(() => localStorage.setItem('skyhold2d_coach_v1', 'done'));
      if (name === 'Pixel 7' || name === 'Galaxy S24') {
        await open('title=1&titlemenu=1');
        await page.getByTestId('title2d-settings').tap({ timeout: 30000 });
        await page.getByTestId('settings2d').waitFor();
        await open('screen=workshop');
        await page.getByTestId('workshop2d').waitFor();
      }
      await open('level=i03&hero=bran');
      await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 60000 });
      await wait();
      const before = await state();
      const plot = () => page.evaluate(() => window.__p0.plotScreen(10));
      let spot = await plot();
      const view = page.viewportSize();
      if (spot.x >= view.width - 12 || spot.y >= view.height - 12) {
        // Narrow phones crop the right and bottom edges. Drag the board like a player.
        const cdp = await page.context().newCDPSession(page);
        const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
          type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
        });
        await touch('touchStart', 410, 207);
        for (let i = 1; i <= 10; i++) {
          await touch('touchMove', 410 - 16 * i, 207 - 12 * i);
          await page.waitForTimeout(24);
        }
        await page.waitForTimeout(180);
        await touch('touchEnd');
        await wait();
        const moved = await plot();
        console.log(id, 'pan', spot, moved);
        assert.notDeepEqual(moved, spot);
        spot = moved;
      }
      assert.ok(spot.x > 0 && spot.x < view.width && spot.y > 0 && spot.y < view.height, JSON.stringify(spot));
      await tap(spot);
      const menu = await state();
      console.log(id, page.viewportSize(), await page.evaluate(() => devicePixelRatio), menu.hud.banner, menu.ring.layout.box);
      assert.ok(before.camera.phone && menu.ring.open && menu.ring.plot === 10);
      assert.equal(overlap(menu.ring.layout.box, menu.hud.banner), 0);
      const markers = await page.locator('.pu-lane-n:visible').evaluateAll(nodes => nodes.map(el => {
        const { x, y, width: w, height: h } = el.getBoundingClientRect();
        return { x, y, w, h };
      }));
      assert.ok(markers.length > 0);
      for (const marker of markers) assert.equal(overlap(menu.ring.layout.box, marker), 0);
      await shot('ring');
      const token = menu.ring.tokens.find(t => t.enabled);
      assert.ok(token);
      await tap(token);
      const preview = await state();
      assert.ok(preview.ring.layout.tooltip);
      assert.equal(overlap(preview.ring.layout.tooltip, preview.hud.banner), 0);
      await tap(token);
      const built = await state();
      assert.ok(built.towers.some(t => t.plot === 10));
      assert.deepEqual([built.waveState, built.speed, built.paused], ['preFirstWave', before.speed, false]);
      const horn = built.hud.horn;
      await tap({ x: horn.x + horn.w / 2, y: horn.y + horn.h / 2 });
      assert.notEqual((await state()).waveState, 'preFirstWave');
      console.log(id, 'OK');
    } catch (e) {
      await shot('failure');
      errors.push(e.message);
    } finally {
      await page.close();
    }
    if (errors.length) problems.push({ id, errors });
  }
  // The shared build also ships a separate 3D entry.
  const desktop = await browser.newPage();
  desktop.on('pageerror', e => problems.push(e.message));
  await desktop.goto(base + '/index.html');
  await desktop.locator('#ui-root button:visible').first().waitFor({ timeout: 60000 });
  await desktop.screenshot({ path: out + '/desktop-3d.jpg', type: 'jpeg', quality: 88 });
  console.log('3D entry OK');
  assert.deepEqual(problems, []);
} finally {
  await browser.close();
}
