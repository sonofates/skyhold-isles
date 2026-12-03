// Countdown ticks check (sky6-feel, fx/countdownTicks.ts): a real island under autoplay,
// frame-exact stepping (`__p0.freeze` + `replay.step`, 0.1 s frames). Between waves the 12 s
// countdown must voice exactly "3, 2, 1" (countTicks += 3 per full countdown) and nothing while
// the run is frozen.
//
// Run against the dev server or a preview:  node qa/feelcount.mjs --base=http://127.0.0.1:4631
//   [--island=i01] [--manual=1|0]
import { existsSync, readdirSync } from 'node:fs';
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
const ISLAND = arg('island', 'i01');
const MANUAL = arg('manual', '1') === '1';

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const problems = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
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
  page.on('pageerror', (e) => problems.push(`pageerror ${e.message}`));
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&hero=none&lang=en&quality=high&desktop=1&autoplay=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__p0.freeze(true));
  const res = await page.evaluate((manual) => {
    const p = window.__p0;
    // Autoplay runs auto-wave (0.75 s gaps, silent by design); --manual=1 turns it off each tick so
    // the full 12 s countdown runs (the bot still builds).
    if (manual) {
      p.replay.probe((world) => {
        world.waveSystem.autoWave = false;
      });
    }
    // Per countdown: the ticks heard during it (sampled every 0.1 s frame).
    const counts = [];
    let inCount = false;
    let at = 0;
    let maxCountdown = 0;
    for (let i = 0; i < 9000 && counts.length < 3; i++) {
      p.replay.step(1);
      p.setLives(500);
      const s = p.state();
      const cd = s.countdown ?? 0;
      const fired = s.countTicks;
      if (cd > 0 && !inCount) {
        inCount = true;
        at = fired;
        maxCountdown = 0;
      }
      if (inCount) maxCountdown = Math.max(maxCountdown, cd);
      if (inCount && !(cd > 0)) {
        inCount = false;
        counts.push({ ticks: fired - at, len: Math.round(maxCountdown * 10) / 10, wave: s.wave ?? null });
      }
    }
    p.replay.probe(null);
    return { counts, fired: p.state().countTicks };
  }, MANUAL);
  // Frozen: rendering frames tick nothing.
  const before = await page.evaluate(() => window.__p0.state().countTicks);
  await page.waitForTimeout(700);
  const after = await page.evaluate(() => window.__p0.state().countTicks);
  if (after !== before) problems.push(`${after - before} ticks while frozen`);
  if (res.counts.length === 0) problems.push('no between-wave countdown seen');
  for (const c of res.counts) {
    const want = c.len >= 4 ? 3 : 0;
    if (c.ticks !== want) problems.push(`countdown of ${c.len} s ticked ${c.ticks} (want ${want})`);
  }
  console.log(JSON.stringify({ island: ISLAND, manual: MANUAL, ...res }));
  await ctx.close();
} catch (e) {
  problems.push(String(e).split('\n')[0]);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ problems }));
if (problems.length) process.exitCode = 1;
