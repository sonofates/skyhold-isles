// Castle smoke check (sky6-feel, fx/castleSmoke.ts): a real island under autoplay, lives pinned
// into a band, real-time play for a few seconds. Asserts the stage, that puffs (and embers only
// when burning on high/med without reduced motion) were emitted, and that a whole castle (lives
// back to the start) emits nothing more. Saves a cropped still around the keep.
//
// Run against the dev server:  node qa/feelsmoke.mjs --base=http://127.0.0.1:4631
//   [--island=i01] [--stage=1|2] [--size=1280x720] [--reduced=0|1] [--quality=high|med|low]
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
const STAGE = Number(arg('stage', 2));
const SIZE = arg('size', '1280x720').split('x').map(Number);
const REDUCED = arg('reduced', '0') === '1';
const QUALITY = arg('quality', 'high');
const SHOT = arg('shot', '1') === '1';
const AUTO = arg('autoplay', '1') === '1';
const OUT = 'docs/sky6/shots/sky6-feel';
mkdirSync(OUT, { recursive: true });

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const problems = [];
try {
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
  page.on('pageerror', (e) => problems.push(`pageerror ${e.message}`));
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&lang=en&quality=${QUALITY}&desktop=1${AUTO ? '&autoplay=1' : ''}`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  // The keep and the start lives (read once through the tick probe).
  await page.evaluate(() => {
    window.__p0.replay.probe((world) => {
      window.__smokeQa = { goal: world.level.layout2d?.goal ?? null, start: world.startingLives };
    });
  });
  await page.waitForFunction(() => !!window.__smokeQa, null, { timeout: 60_000 });
  const info = await page.evaluate(() => {
    window.__p0.replay.probe(null);
    return window.__smokeQa;
  });
  const start = info.start;
  const lives = STAGE === 2 ? Math.max(1, Math.min(3, Math.floor(start * 0.25))) : Math.floor(start * 0.5);
  const pin = async (n, ms) => {
    for (let t = 0; t < ms; t += 250) {
      await page.evaluate((v) => {
        window.__p0.setGold(Math.max(window.__p0.state().gold, 3000));
        window.__p0.setLives(v);
      }, n);
      await page.waitForTimeout(250);
    }
  };
  await pin(lives, 4500);
  const during = await page.evaluate(() => window.__p0.state().feel.castleSmoke);
  const diag = await page.evaluate(() => {
    const st = window.__p0.state();
    return { quality: st.quality, particles: st.fx.pools.particles, enemies: st.enemies?.length ?? st.enemies };
  });
  if (during.stage !== STAGE) problems.push(`stage ${during.stage}, wanted ${STAGE} (lives ${lives}/${start})`);
  if (!(during.puffs > 0)) problems.push('no smoke puffs');
  const wantEmbers = STAGE === 2 && QUALITY !== 'low' && !REDUCED;
  if (wantEmbers && !(during.embers > 0)) problems.push('no embers while burning');
  if (!wantEmbers && during.embers > 0) problems.push(`embers on ${QUALITY}${REDUCED ? ' + reduced motion' : ''}`);
  let shot = null;
  if (SHOT && info.goal) {
    const c = await page.evaluate((g) => window.__p0.hero.toScreen(g.x, g.z), info.goal);
    const w = 420;
    const hh = 320;
    const x = Math.max(0, Math.min(SIZE[0] - w, c.x - w / 2));
    const y = Math.max(0, Math.min(SIZE[1] - hh, c.y - hh * 0.72));
    shot = `${OUT}/after-smoke${STAGE}-${ISLAND}${AUTO ? '' : '-calm-field'}${REDUCED ? '-calm' : ''}${QUALITY !== 'high' ? `-${QUALITY}` : ''}.jpg`;
    await page.screenshot({ path: shot, type: 'jpeg', quality: 76, clip: { x, y, width: w, height: hh }, timeout: 90_000 });
  }
  // Lives back to the start: the castle is whole, nothing more rises.
  await pin(start, 1000);
  const whole0 = await page.evaluate(() => window.__p0.state().feel.castleSmoke);
  await pin(start, 1500);
  const whole1 = await page.evaluate(() => window.__p0.state().feel.castleSmoke);
  if (whole0.stage !== 0) problems.push(`stage ${whole0.stage} with full lives`);
  if (whole1.puffs !== whole0.puffs) problems.push(`puffs kept rising with full lives (${whole0.puffs} -> ${whole1.puffs})`);
  console.log(JSON.stringify({ island: ISLAND, stage: STAGE, lives, start, reduced: REDUCED, quality: QUALITY, during, whole: whole1, shot, diag }));
  await ctx.close();
} catch (e) {
  problems.push(String(e).split('\n')[0]);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ problems }));
if (problems.length) process.exitCode = 1;
