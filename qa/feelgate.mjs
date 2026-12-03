// Gate-under-threat check (sky6-feel, fx/gateThreat.ts): a real island with no towers, wave 1
// called, lives pinned. Waits for the first foe to come within reach of the keep, asserts the ring
// shows (near > 0, level > 0) and the watch-bell rang once, saves a still around the gate, then
// asserts the ring fades once nobody is near.
//
// Run against the dev server:  node qa/feelgate.mjs --base=http://127.0.0.1:4631
//   [--island=i01] [--size=1280x720] [--reduced=0|1] [--quality=high|med|low]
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
const REDUCED = arg('reduced', '0') === '1';
const QUALITY = arg('quality', 'high');
const SHOT = arg('shot', '1') === '1';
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
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&lang=en&quality=${QUALITY}&desktop=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  await page.evaluate(() => {
    window.__p0.replay.probe((world) => {
      window.__gateQa = { goal: world.level.layout2d?.goal ?? null };
    });
  });
  await page.waitForFunction(() => !!window.__gateQa, null, { timeout: 60_000 });
  const goal = await page.evaluate(() => {
    window.__p0.replay.probe(null);
    return window.__gateQa.goal;
  });
  const before = await page.evaluate(() => window.__p0.state().feel.gate);
  if (before.near !== 0 || before.level !== 0) problems.push(`gate shows before any wave (${JSON.stringify(before)})`);
  await page.evaluate(() => window.__p0.replay.cmd({ k: 'wave' }));
  // Wait (lives pinned) until a foe is at the gate.
  let at = null;
  for (let i = 0; i < 480 && !at; i++) {
    await page.waitForTimeout(250);
    const g = await page.evaluate(() => {
      window.__p0.setLives(20);
      return window.__p0.state().feel.gate;
    });
    if (g.near > 0 && g.level > 0.3) at = g;
  }
  let shot = null;
  if (!at) {
    problems.push('no foe reached the gate');
  } else {
    if (at.bells !== 1) problems.push(`bells ${at.bells}, wanted 1`);
    if (SHOT && goal) {
      const c = await page.evaluate((g) => window.__p0.hero.toScreen(g.x, g.z), goal);
      const w = 420;
      const hh = 300;
      const x = Math.max(0, Math.min(SIZE[0] - w, c.x - w / 2));
      const y = Math.max(0, Math.min(SIZE[1] - hh, c.y - hh * 0.6));
      shot = `${OUT}/after-gate-${ISLAND}${REDUCED ? '-calm' : ''}${QUALITY !== 'high' ? `-${QUALITY}` : ''}.jpg`;
      await page.screenshot({ path: shot, type: 'jpeg', quality: 76, clip: { x, y, width: w, height: hh }, timeout: 90_000 });
    }
  }
  // Everyone in or dead: the ring fades out.
  let after = null;
  for (let i = 0; i < 480; i++) {
    await page.waitForTimeout(250);
    const g = await page.evaluate(() => {
      window.__p0.setLives(20);
      return { gate: window.__p0.state().feel.gate, enemies: window.__p0.state().enemies };
    });
    after = g;
    if (g.gate.near === 0 && g.gate.level === 0) break;
  }
  if (!after || after.gate.level !== 0) problems.push(`ring still on (${JSON.stringify(after?.gate)})`);
  console.log(JSON.stringify({ island: ISLAND, reduced: REDUCED, quality: QUALITY, before, at, after: after?.gate, shot }));
  await ctx.close();
} catch (e) {
  problems.push(String(e).split('\n')[0]);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ problems }));
if (problems.length) process.exitCode = 1;
