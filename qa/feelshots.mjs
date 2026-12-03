// Game-feel QA (sky6-feel): frozen stills of the "moments" on a few islands, plus FX-pool numbers
// during a busy late wave. One headless Chromium, frame-exact stepping (`__p0.freeze` + `replay.step`).
//
// Scenes per island:
//   busy  — autoplay defence, skip to a late wave, step until the road is crowded (+ pool stats)
//   clear — the same run stepped until that wave is cleared (stinger frame)
//   boss  — (islands with a boss wave) the boss's first steps on the road
//   leak  — no towers, the first foe reaching the keep (castle-hit frame)
//
// Run: python3 qa/withPreview.py --port=4631 node qa/feelshots.mjs --prefix=before [--islands=l1c,i33,i45]
// Saves docs/sky6/shots/sky6-feel/<prefix>-<island>-<scene>.jpg and prints one JSON line per scene.
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

/** The shared Playwright cache may hold another build of the headless shell than this package wants. */
function findCachedShell() {
  const base = `${homedir()}/.cache/ms-playwright`;
  const dirs = existsSync(base) ? readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse() : [];
  for (const d of dirs) {
    const p = `${base}/${d}/chrome-headless-shell-linux64/chrome-headless-shell`;
    if (existsSync(p)) return p;
  }
  return undefined;
}

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const BASE = arg('base') ?? 'http://127.0.0.1:4631';
const PREFIX = arg('prefix') ?? 'shot';
const ISLANDS = (arg('islands') ?? 'l1c,i33,i45').split(',');
const SCENES = (arg('scenes') ?? 'busy,clear,boss,leak').split(',');
const SIZE = (arg('size') ?? '1280x720').split('x').map(Number);
const EXTRA = arg('query') ?? '';
const OUT = 'docs/sky6/shots/sky6-feel';
mkdirSync(OUT, { recursive: true });
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ARGS });
const problems = [];

async function open(island, query) {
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
  page.on('pageerror', (e) => problems.push(`${island}: pageerror ${e.message}`));
  await page.goto(`${BASE}/2d.html?level=${island}&hero=none&lang=en&quality=high&desktop=1${query}${EXTRA}`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90_000 });
  await page.waitForTimeout(400);
  return { ctx, page };
}

const totalWaves = (page) => page.evaluate(() => Number(/(\d+)\s*$/.exec(window.__p0.hudWave?.() ?? '')?.[1] ?? 0));

/** Steps `n` frames of 0.1 s (frozen ticker), stopping early when `until(state)` is true. */
async function stepUntil(page, max, untilSrc) {
  return page.evaluate(
    ({ max, untilSrc }) => {
      const until = new Function('s', `return (${untilSrc});`);
      const p = window.__p0;
      for (let i = 0; i < max; i++) {
        p.replay.step(1);
        const s = p.state();
        if (until(s)) return { steps: i + 1, hit: true };
      }
      return { steps: max, hit: false };
    },
    { max, untilSrc },
  );
}

const pools = (page) =>
  page.evaluate(() => {
    const s = window.__p0.state();
    return { enemies: s.enemies, wave: s.wave, waveState: s.waveState, lives: s.lives, particles: s.fx.pools.particles, feel: s.feel ?? null };
  });

async function shoot(page, island, scene, extra = {}) {
  await page.waitForTimeout(150);
  const path = `${OUT}/${PREFIX}-${island}-${scene}.jpg`;
  try {
    // One rendered frame first: the ticker is frozen, and a page with no new frame can stall the capture.
    await page.evaluate(() => window.__p0.replay.step(0));
    await page.screenshot({ path, type: 'jpeg', quality: 80, timeout: 90_000 });
    console.log(JSON.stringify({ island, scene, path, ...(await pools(page)), ...extra }));
  } catch (e) {
    problems.push(`${island}/${scene}: ${String(e).split('\n')[0]}`);
  }
}

for (const island of ISLANDS) {
  if (SCENES.some((s) => s === 'busy' || s === 'clear' || s === 'boss')) {
    const { ctx, page } = await open(island, '&autoplay=1');
    // Let autoplay spend topped-up gold on the scripted defence (real time), then freeze.
    for (let i = 0; i < 24; i++) {
      await page.evaluate(() => {
        window.__p0.setGold(Math.max(window.__p0.state().gold, 30000));
        window.__p0.setLives(200);
      });
      await page.waitForTimeout(250);
    }
    await page.evaluate(() => window.__p0.freeze(true));
    const n = await totalWaves(page);
    const late = Math.max(1, Math.round(n * 0.7));
    if (SCENES.includes('busy') || SCENES.includes('clear')) {
      await page.evaluate((w) => window.__p0.skipToWave(w), late);
      const r = await stepUntil(page, 600, 's.enemies >= 28');
      // A few more seconds of fighting so kills and their FX are on screen.
      await stepUntil(page, 25, 'false');
      if (SCENES.includes('busy')) await shoot(page, island, 'busy', { targetWave: late, reached: r });
      if (SCENES.includes('armor')) {
        // The next armour clink: grey damage numbers + sparks on a hit armour turned.
        const c0 = await page.evaluate(() => window.__p0.state().feel?.counts.clinks ?? 0);
        const a = await stepUntil(page, 400, `(s.feel?.counts.clinks ?? 0) > ${c0} && s.enemies >= 3`);
        await shoot(page, island, 'armor', { reached: a });
      }
      // Pool pressure over the next 30 s of the fight.
      const pressure = await page.evaluate(() => {
        const p = window.__p0;
        let peakEnemies = 0;
        const before = p.state().fx.pools.particles;
        for (let i = 0; i < 300; i++) {
          p.replay.step(1);
          peakEnemies = Math.max(peakEnemies, p.state().enemies);
          p.setLives(200);
        }
        const after = p.state().fx.pools.particles;
        return { peakEnemies, spawned: after.spawned - before.spawned, dropped: after.dropped - before.dropped, peak: after.peak, cap: after.capacity };
      });
      console.log(JSON.stringify({ island, scene: 'pressure', ...pressure }));
      if (SCENES.includes('clear')) {
        const c = await stepUntil(page, 1500, "s.waveState === 'betweenWaves' || s.waveState === 'preFirstWave' || s.outcome !== 'ongoing'");
        await stepUntil(page, 4, 'false');
        await shoot(page, island, 'clear', { reached: c });
      }
    }
    if (SCENES.includes('boss')) {
      // The last wave usually brings the island's boss.
      await page.evaluate((w) => window.__p0.skipToWave(w), n);
      const b = await stepUntil(page, 900, 's.bosses.length > 0');
      if (b.hit) {
        await stepUntil(page, 6, 'false');
        await shoot(page, island, 'boss', { reached: b });
      } else console.log(JSON.stringify({ island, scene: 'boss', none: true }));
    }
    await ctx.close();
  }
  if (SCENES.includes('leak')) {
    const { ctx, page } = await open(island, '');
    await page.evaluate(() => {
      window.__p0.freeze(true);
      window.__p0.replay.cmd({ k: 'wave' });
    });
    const start = await page.evaluate(() => window.__p0.state().lives);
    const r = await stepUntil(page, 1500, `s.lives < ${start}`);
    await stepUntil(page, 2, 'false');
    await shoot(page, island, 'leak', { reached: r });
    await ctx.close();
  }
}
await browser.close();
console.log(problems.length ? `PROBLEMS:\n  ${problems.join('\n  ')}` : 'no problems');
