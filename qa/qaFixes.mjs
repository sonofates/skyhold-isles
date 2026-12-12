// python3 qa/withPreview.py --port=4693 node qa/qaFixes.mjs --workers=1
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const arg = key => process.argv.find(a => a.startsWith('--' + key + '='))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4381';
const out = arg('out') ?? '.review/screens';
mkdirSync(out, { recursive: true });
const problems = [];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const lang of ['tr', 'en']) {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    page.on('pageerror', error => problems.push(error.message));
    const wait = () => page.waitForTimeout(650);
    const shot = async name => {
      await wait();
      await page.screenshot({ path: out + '/' + lang + '-' + name + '.jpg', type: 'jpeg', quality: 88 });
    };
    const open = async level => {
      await page.goto(base + '/2d.html?hero=bran&desktop=0&lang=' + lang + '&level=' + level);
      await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90000 });
      await wait();
    };
    const state = () => page.evaluate(() => window.__p0.state());
    const tap = async p => { await page.touchscreen.tap(p.x, p.y); await wait(); };
    const step = async want => {
      await page.waitForFunction(w => window.__p0.coach()?.step === w && window.__p0.coach().shown, want, { timeout: 10000 });
      await wait();
      return page.evaluate(() => window.__p0.coach().arrow);
    };
    for (const id of ['i03', 'i04']) {
      await open(id);
      const before = await state();
      const p = await page.evaluate(() => window.__p0.plotScreen(10));
      console.log(lang, id, p, before.camera.phone);
      assert.ok(p.x > 0 && p.x < 844 && p.y > 0 && p.y < 390);
      await shot(id + '-before');
      await tap(p);
      const after = await state();
      await shot(id + '-ring');
      assert.ok(before.camera.phone && after.ring.open && after.ring.plot === 10);
      assert.deepEqual([after.waveState, after.paused, after.speed], ['preFirstWave', false, before.speed]);
    }
    // The buttons themselves remain live, too.
    await page.keyboard.press('Escape');
    await wait();
    const press = async name => {
      const b = (await state()).hud[name];
      await tap({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
    };
    await press('speed');
    assert.ok((await state()).speed > 1);
    await press('pause');
    assert.ok((await state()).paused);
    await page.keyboard.press('Escape');
    await wait();
    await press('horn');
    assert.notEqual((await state()).waveState, 'preFirstWave');
    console.log(lang, 'speed, pause and horn passed');
    await open('l1c&diff=hard&coach=1');
    assert.equal((await state()).gold, 0);
    assert.ok(await step('hero'));
    await shot('hard-hero');
    await page.evaluate(() => {
      const p = window.__p0, h = p.state().hero;
      p.replay.cmd({ k: 'heroMove', x: h.x - 2, z: h.z });
    });
    assert.ok(await step('wave'));
    await shot('hard-horn');
    await page.evaluate(() => { window.__p0.replay.cmd({ k: 'wave' }); window.__p0.setGold(200); });
    const plot = await step('build');
    await shot('hard-build');
    await tap(plot);
    const initial = await step('pick');
    const cannon = (await state()).ring.tokens[1];
    await tap(cannon);
    const selected = await step('pick');
    await shot('hard-cannon');
    assert.notDeepEqual(selected, initial);
    assert.ok(Math.abs(selected.x - cannon.x) < 2);
    assert.match(await page.locator('[data-testid="coach2d-card"] .pu-coach-text').textContent(), lang === 'tr' ? /Top/ : /Cannon/);
    console.log(lang, 'hero → horn → affordable build → cannon', selected);
    await page.close();
  }
  assert.deepEqual(problems, []);
} finally {
  await browser.close();
}
