// Crowd check for the feel FX budget (sky6-feel): a real island and defence, with extra foes fed in
// through `__p0.replay.probe` so ~N stay alive (late-chapter density, e.g. 220), while the towers
// kill them. Frame-exact stepping (`__p0.freeze` + `replay.step`), one headless Chromium.
// Prints per-phase JSON: budget tiers spent (full / lite / trace / mass), load, particle pool
// active / peak / dropped, enemies; saves one still per crowd size.
//
// Run against the dev server or a preview:  node qa/feelcrowd.mjs --base=http://127.0.0.1:4631
//   [--island=i42] [--crowds=30,120,220] [--steps=200] [--quality=high|low] [--size=1280x720]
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
const ISLAND = arg('island', 'i42');
const CROWDS = arg('crowds', '30,120,220').split(',').map(Number);
const STEPS = Number(arg('steps', 200));
const QUALITY = arg('quality', 'high');
const SIZE = arg('size', '1280x720').split('x').map(Number);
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
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&hero=none&lang=en&quality=${QUALITY}&desktop=1&autoplay=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  // Autoplay spends topped-up gold on the scripted defence (real time), then the clock freezes.
  for (let i = 0; i < 24; i++) {
    await page.evaluate(() => {
      window.__p0.setGold(Math.max(window.__p0.state().gold, 30000));
      window.__p0.setLives(500);
    });
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.__p0.freeze(true));
  await page.evaluate(() => window.__p0.skipToWave(3));

  for (const crowd of CROWDS) {
    const res = await page.evaluate(
      ({ crowd, steps }) => {
        const p = window.__p0;
        const types = ['grunt', 'runner', 'brute', 'grunt', 'flyer'];
        let k = 0;
        // Keep `crowd` foes alive: feed the lanes from their start (ordinary HP, so towers kill them).
        p.replay.probe((world) => {
          const pool = world.enemyPool;
          const lanes = Math.max(1, world.enemySystem.groundLaneCount);
          for (let g = 0; g < 6 && pool.getActiveCount() < crowd; g++) {
            world.enemySystem.spawnEnemy(types[k % types.length], 1.5, false, k % lanes);
            k++;
          }
          world.lives = 500;
        });
        const s0 = p.state();
        const b0 = { ...s0.feel.budget };
        const gp0 = p.goldPops?.().spawned ?? 0;
        const pool0 = s0.fx.pools.particles;
        let loadPeak = 0;
        let loadSum = 0;
        let enemiesSum = 0;
        let partPeak = 0;
        for (let i = 0; i < steps; i++) {
          p.replay.step(1);
          const s = p.state();
          loadPeak = Math.max(loadPeak, s.feel.load);
          loadSum += s.feel.load;
          enemiesSum += s.enemies;
          partPeak = Math.max(partPeak, s.fx.pools.particles.active);
        }
        const s1 = p.state();
        const b1 = s1.feel.budget;
        const g0 = s0.feel.goldMerge ?? { emitted: 0, merged: 0 };
        const g1 = s1.feel.goldMerge ?? { emitted: 0, merged: 0 };
        const pool1 = s1.fx.pools.particles;
        const d = (key) => b1[key] - b0[key];
        const kills = d('full') + d('lite') + d('trace');
        return {
          crowd,
          simSeconds: steps * 0.1,
          enemiesAvg: Math.round(enemiesSum / steps),
          kills,
          tiers: { full: d('full'), lite: d('lite'), trace: d('trace'), mass: d('mass') },
          fullShare: kills ? Math.round((d('full') / kills) * 100) / 100 : null,
          load: { avg: Math.round((loadSum / steps) * 100) / 100, peak: loadPeak },
          particles: { spawned: pool1.spawned - pool0.spawned, dropped: pool1.dropped - pool0.dropped, activePeak: partPeak, cap: pool1.capacity },
          goldPops: { emitted: g1.emitted - g0.emitted, merged: g1.merged - g0.merged, shown: (p.goldPops?.().spawned ?? 0) - gp0 },
          clinks: d('clinks'),
          clinksSkipped: d('clinksSkipped'),
          tier: s1.quality,
        };
      },
      { crowd, steps: STEPS },
    );
    const path = `${OUT}/${arg('prefix', 'crowd')}-${ISLAND}-${crowd}${QUALITY === 'high' ? '' : `-${QUALITY}`}.jpg`;
    await page.evaluate(() => window.__p0.replay.step(0));
    await page.screenshot({ path, type: 'jpeg', quality: 72, timeout: 90_000 });
    console.log(JSON.stringify({ island: ISLAND, quality: QUALITY, ...res, shot: path }));
  }
  await page.evaluate(() => window.__p0.replay.probe(null));
  await ctx.close();
} catch (e) {
  problems.push(String(e).split('\n')[0]);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ problems }));
if (problems.length) process.exitCode = 1;
