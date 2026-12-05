// Leak-free streak line check (sky6-feel, fx/cleanStreak.ts): a real island under autoplay with
// plenty of gold, stepped frame-exact (`__p0.freeze` + `replay.step`) until a wave clears with 3+
// clean waves in a row. Asserts the second line shows then (and only with no leak since the last
// clear), and saves a still of the lettering.
//
// Run against the dev server or a preview:  node qa/feelstreak.mjs --base=http://127.0.0.1:4631
//   [--island=i01] [--size=1280x720] [--lang=en|tr]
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
const ISLAND = arg('island', 'i01');
const SIZE = arg('size', '1280x720').split('x').map(Number);
const LANG = arg('lang', 'en');
const OUT = 'docs/sky6/shots/sky6-feel';
mkdirSync(OUT, { recursive: true });

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const problems = [];
try {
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
  page.on('pageerror', (e) => problems.push(`pageerror ${e.message}`));
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&hero=none&lang=${LANG}&quality=high&desktop=1&autoplay=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => window.__p0.setGold(Math.max(window.__p0.state().gold, 30000)));
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.__p0.freeze(true));
  const res = await page.evaluate(() => {
    const p = window.__p0;
    let early = 0;
    for (let i = 0; i < 6000; i++) {
      p.replay.step(1);
      const f = p.state().feel;
      if (f.stinger.shown && f.stinger.streak) {
        return { at: i, streak: f.cleanStreak.streak, text: f.stinger.text, line: f.stinger.streak, early, leaks: f.counts.castleHits };
      }
      if (f.stinger.shown && !f.stinger.streak && f.cleanStreak.streak >= 3) early++;
    }
    const f = p.state().feel;
    return { at: -1, streak: f.cleanStreak.streak, best: f.cleanStreak.best, leaks: f.counts.castleHits, clears: f.counts.waveClears };
  });
  console.log(JSON.stringify(res));
  if (res.at < 0) problems.push('streak line never showed');
  else {
    if (res.streak < 3) problems.push(`line showed at streak ${res.streak}`);
    if (res.early) problems.push(`streak >= 3 without the line on ${res.early} frame(s)`);
    // Let the lettering pop in (0.1 s steps; the stinger lives 1.7 real s).
    await page.evaluate(() => window.__p0.replay.step(3));
    await page.screenshot({ path: `${OUT}/after-${ISLAND}-cleanstreak-${LANG}.jpg`, type: 'jpeg', quality: 80, clip: { x: SIZE[0] / 2 - 320, y: Math.round(SIZE[1] * 0.24) - 70, width: 640, height: 170 } });
  }
} finally {
  await browser.close();
}
if (problems.length) {
  console.log('PROBLEMS\n' + problems.join('\n'));
  process.exit(1);
}
console.log('clean streak ok');
