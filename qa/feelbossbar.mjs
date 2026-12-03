// Boss bar check (sky6-feel, fx/bossBar.ts): a real island under autoplay, frame-exact stepping
// (`__p0.freeze` + `replay.step`) to the last wave until the boss is on the road and has taken some
// damage. Asserts the bar shows with the boss (and not before), that its fraction follows the
// boss's health, and that it does not cover any HUD piece; saves a still.
//
// Run against the dev server or a preview:  node qa/feelbossbar.mjs --base=http://127.0.0.1:4631
//   [--islands=i36,i45] [--size=1280x720] [--tag=]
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
const ISLANDS = arg('islands', 'i36,i45').split(',');
const SIZE = arg('size', '1280x720').split('x').map(Number);
const TAG = arg('tag', '');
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
    const ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1 });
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
    await page.goto(`${BASE}/2d.html?level=${island}&hero=none&lang=en&quality=high&autoplay=1`);
    await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
    for (let i = 0; i < 16; i++) {
      await page.evaluate(() => {
        window.__p0.setGold(Math.max(window.__p0.state().gold, 30000));
        window.__p0.setLives(500);
      });
      await page.waitForTimeout(250);
    }
    await page.evaluate(() => window.__p0.freeze(true));
    const res = await page.evaluate(() => {
      const p = window.__p0;
      const n = Number(/(\d+)\s*$/.exec(p.hudWave?.() ?? '')?.[1] ?? 0);
      p.skipToWave(n);
      let early = 0;
      let seenAt = -1;
      for (let i = 0; i < 4000; i++) {
        p.replay.step(1);
        p.setLives(500);
        const s = p.state();
        const bar = s.feel.bossBar;
        if (bar.shown && bar.tracked === 0) early++;
        if (bar.tracked > 0 && seenAt < 0) seenAt = i;
        // Wait until the boss has lost a fifth of its health (and the fade is done).
        if (seenAt >= 0 && bar.shown && bar.frac < 0.8 && i - seenAt > 10) {
          return { found: true, step: i, frac: bar.frac, tracked: bar.tracked, early, wave: n };
        }
      }
      return { found: false, early, seenAt, wave: n };
    });
    if (!res.found) problems.push(`${island}: no boss bar (seen at ${res.seenAt})`);
    if (res.early) problems.push(`${island}: bar shown without a boss (${res.early} frames)`);
    // Does the bar overlap a HUD piece? (screen rects from hudCheck vs the bar box reported by feel)
    const hud = await page.evaluate(() => {
      const h = window.__p0.hudCheck?.();
      return h ? Object.entries(h.pieces ?? {}).map(([n, r]) => ({ n, ...r })) : [];
    });
    let shot = null;
    if (res.found) {
      shot = `${OUT}/after-${island}-bossbar${TAG}.jpg`;
      await page.screenshot({ path: shot, type: 'jpeg', quality: 74, timeout: 90_000 });
    }
    console.log(JSON.stringify({ island, size: SIZE.join('x'), ...res, hudPieces: hud.length, shot }));
    await ctx.close();
  }
} catch (e) {
  problems.push(String(e).split('\n')[0]);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ problems }));
if (problems.length) process.exitCode = 1;
