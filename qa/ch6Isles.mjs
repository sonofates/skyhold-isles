// Three-island batch QA, one Chromium, always via .hrun and withPreview.py --port=4661.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import 'tsx/esm';

const { LEVELS_2D } = await import('../src/data/levels2d/index.ts');
// A ch6 arrival has already met the shipped foes in ch1–ch5. Do not trigger
// first-meeting recaps for old enemies just because QA uses a fresh context.
const knownFoes = [...new Set(LEVELS_2D.filter(l => !/^i(4[6-9]|5[0-4])$/.test(l.id))
  .flatMap(l => l.waves.flatMap(w => w.groups.map(g => g.enemyType))))];

const arg = key => process.argv.find(a => a.startsWith(`--${key}=`))?.slice(key.length + 3);
const ids = (arg('ids') ?? 'i46,i47,i48').split(',');
assert(ids.length <= 3 && ids.every(id => /^i(4[6-9]|5[0-4])$/.test(id)), 'Only one ch6 batch per invocation');
const base = arg('base') ?? 'http://127.0.0.1:4661';
assert(new URL(base).port === '4661', 'Use the assigned preview port');
const out = 'docs/sky6/shots/codex-ch6-isles';
mkdirSync(out, { recursive: true });
let pw;
try { pw = await import('playwright'); }
catch {
  try { pw = await import('../.tune/browser-tools/node_modules/playwright/index.mjs'); }
  catch { pw = await import('/tmp/anim-i02-pw/node_modules/playwright/index.mjs'); }
}
// Hermes provides a browser cache. Reuse its Chromium binary without installing
// another browser or writing anywhere outside this checkout.
const cache = process.env.PLAYWRIGHT_BROWSERS_PATH;
const cached = cache && readdirSync(cache).filter(name => name.startsWith('chromium')).sort().reverse()
  .flatMap(name => [`${cache}/${name}/chrome-linux/chrome`, `${cache}/${name}/chrome-linux64/chrome`,
    `${cache}/${name}/chrome-linux/headless_shell`, `${cache}/${name}/chrome-headless-shell-linux64/chrome-headless-shell`,
    `${cache}/${name}/chrome-linux64/headless_shell`]).find(existsSync);
const browser = await pw.chromium.launch({ executablePath: process.env.CHROMIUM_PATH || cached || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'] });
const results = [];
try {
  for (const vp of [{ width: 1920, height: 1080, phone: false }, { width: 932, height: 430, phone: true }]) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: vp.phone, hasTouch: vp.phone });
    await context.addInitScript(seen => {
      localStorage.setItem('skyhold2d_coach_v1', 'done');
      localStorage.setItem('skyhold2d_foes_seen_v1', JSON.stringify(seen));
    }, knownFoes);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error('PAGE ERROR', e.message); });
    page.on('console', msg => { if (msg.type() === 'error') console.error('BROWSER', msg.text()); });
    for (const id of ids) {
      await page.goto(`${base}/2d.html?level=${id}&hero=bran&herolevel=20&lang=en&quality=high&desktop=${vp.phone ? 0 : 1}&autoplay=1&speed=3`);
      try {
        await page.waitForFunction(() => window.__p0?.hudCheck && !document.getElementById('boot'), null, { timeout: 60000 });
      } catch (e) {
        await page.screenshot({ path: `${out}/${id}-boot-debug.jpg`, type: 'jpeg', quality: 72 });
        console.error(await page.locator('body').innerText(), errors);
        throw e;
      }
      await page.waitForFunction(() => {
        const s = window.__p0?.state?.();
        return s?.outcome === 'ongoing' && s.enemies >= 2 && s.towers.length >= 2;
      }, null, { timeout: 90000 });
      const state = await page.evaluate(() => {
        const p = window.__p0;
        const hud = p.hudCheck();
        p.freeze(true);
        return { plotsCovered: hud.overlaps.filter(o => o.kind === 'plot'), life: p.mapLife(), state: p.state() };
      });
      await page.screenshot({ path: `${out}/${id}-${vp.width}x${vp.height}.jpg`, type: 'jpeg', quality: 82, scale: 'css' });
      console.log('Captured', id, vp.width, 'covered plots', state.plotsCovered);
      results.push({ id, size: `${vp.width}x${vp.height}`, errors: [...errors], plotsCovered: state.plotsCovered.length, life: state.life });
      assert.equal(state.plotsCovered.length, 0, `${id} covered plots at ${vp.width}`);
      assert.equal(errors.length, 0, errors.join('\n'));
    }
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 932, height: 430 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${base}/2d.html?level=${ids[0]}&quality=low&lang=en`);
  await page.waitForFunction(() => window.__p0?.mapLife && !document.getElementById('boot'), null, { timeout: 60000 });
  const low = await page.evaluate(() => window.__p0.mapLife());
  assert(!low.enabled && low.activeDust === 0, 'Low tier must disable map motion');
  results.push({ id: ids[0], lowReducedMotion: low });
  await context.close();
} finally {
  await browser.close();
  writeFileSync(`${out}/${ids[0]}-qa.json`, JSON.stringify(results, null, 2) + '\n');
}
console.log(JSON.stringify(results.map(r => ({ id: r.id, size: r.size, plotsCovered: r.plotsCovered, errors: r.errors, low: !!r.lowReducedMotion })), null, 2));
