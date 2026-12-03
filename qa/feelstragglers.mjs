// "Last ones" marks check (sky6-feel, fx/stragglers.ts): a real island under autoplay, frame-exact
// stepping (`__p0.freeze` + `replay.step`) through a wave until only one or two foes are left after
// the wave has marched out. Asserts the chevrons show then (and not while the wave still spawns),
// that they go once the road is empty, and saves a still .
//
// Run against the dev server or a preview:  node qa/feelstragglers.mjs --base=http://127.0.0.1:4631
//   [--islands=i33,i45] [--wave=5] [--size=1280x720] [--reduced=0|1]
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

function findCachedShell() {
  const base = `${homedir()}/.cache/ms-playwright`;
  const dirs = existsSync(base) ? readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse() : [];
  for (const d of dirs) {
    const p = `${base}/${d}/chrome-headless-shell-linux64/chrome-headless-shell`;
    if (existsSync(p)) return p;
  }
  return undefined;
}

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const BASE = arg('base', 'http://127.0.0.1:4631');
const ISLANDS = arg('islands', 'i33,i45').split(',');
const WAVE = Number(arg('wave', 5));
const SIZE = arg('size', '1280x720').split('x').map(Number);
const REDUCED = arg('reduced', '0') === '1';
const OUT = 'docs/sky6/shots/sky6-feel';
mkdirSync(OUT, { recursive: true });

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const problems = [];
try {
  for (const island of ISLANDS) {
    const ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1, reducedMotion: REDUCED ? 'reduce' : 'no-preference' });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('skyhold2d_coach_v1', 'done');
        localStorage.setItem('skyhold2d_spechint_v1', 'done');
      } catch {
        // ignore
      }
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`${island} pageerror ${e.message}`));
    await page.goto(`${BASE}/2d.html?level=${island}&hero=none&lang=en&quality=high&desktop=1&autoplay=1`);
    await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
    for (let i = 0; i < 16; i++) {
      await page.evaluate(() => {
        window.__p0.setGold(Math.max(window.__p0.state().gold, 30000));
        window.__p0.setLives(500);
      });
      await page.waitForTimeout(250);
    }
    await page.evaluate(() => window.__p0.freeze(true));
    await page.evaluate((w) => window.__p0.skipToWave(w), WAVE);
    // Step until the marks show; record whether they ever showed while the wave still spawned.
    const res = await page.evaluate(() => {
      const p = window.__p0;
      let early = 0;
      let peakAlive = 0;
      for (let i = 0; i < 3000; i++) {
        p.replay.step(1);
        p.setLives(500);
        const s = p.state();
        peakAlive = Math.max(peakAlive, s.enemies);
        const shown = s.feel.stragglers.shown;
        if (shown > 0 && s.enemies > 2) early++;
        if (shown > 0) return { found: true, step: i, shown, enemies: s.enemies, peakAlive, early, peak: s.feel.stragglers.peak };
      }
      return { found: false, peakAlive, early };
    });
    let shot = null;
    if (res.found) {
      // A few frames more so the fade-in completes, then the still.
      await page.evaluate(() => window.__p0.replay.step(3));
      shot = `${OUT}/after-${island}-lastones${REDUCED ? '-calm' : ''}.jpg`;
      await page.screenshot({ path: shot, type: 'jpeg', quality: 74, timeout: 90_000 });
    } else {
      problems.push(`${island}: marks never showed (peak alive ${res.peakAlive})`);
    }
    // The road empties → the marks fade away.
    const after = await page.evaluate(() => {
      const p = window.__p0;
      for (let i = 0; i < 4000; i++) {
        p.replay.step(1);
        p.setLives(500);
        const s = p.state();
        if (s.enemies === 0) {
          p.replay.step(5);
          return { cleared: true, shown: p.state().feel.stragglers.shown };
        }
      }
      return { cleared: false, shown: p.state().feel.stragglers.shown };
    });
    if (after.cleared && after.shown !== 0) problems.push(`${island}: marks still shown on an empty road`);
    if (res.early) problems.push(`${island}: marks with more than 2 foes alive (${res.early} frames)`);
    console.log(JSON.stringify({ island, wave: WAVE, reduced: REDUCED, ...res, after, shot }));
    await ctx.close();
  }
} catch (e) {
  problems.push(String(e).split('\n')[0]);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ problems }));
if (problems.length) process.exitCode = 1;
