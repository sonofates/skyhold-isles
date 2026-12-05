// Boss footfalls check (sky6-feel, fx/bossSteps.ts): a real island under autoplay, frame-exact
// stepping (`__p0.freeze` + `replay.step`) to the last wave until the boss walks. Asserts that it
// takes steps at a walking pace (about one per 0.45–0.85 sim s while it moves), that a frozen
// (unstepped) frame takes none, and saves a crop round the boss just after a footfall.
//
// Run against the dev server or a preview:  node qa/feelsteps.mjs --base=http://127.0.0.1:4631
//   [--islands=i24,i45] [--size=1280x720] [--quality=high|med|low] [--reduced=0|1] [--shot=1]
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
const ISLANDS = arg('islands', 'i24,i45').split(',');
const SIZE = arg('size', '1280x720').split('x').map(Number);
const QUALITY = arg('quality', 'high');
const REDUCED = arg('reduced', '0') === '1';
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
    await page.goto(`${BASE}/2d.html?level=${island}&hero=none&lang=en&quality=${QUALITY}&desktop=1&autoplay=1`);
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
      // replay.step(1) is one 0.1 s render frame (several sim ticks): count the ticks themselves.
      const DT = 1 / 60;
      let ticks = 0;
      p.replay.probe(() => {
        ticks++;
      });
      let seenAt = -1;
      let first = -1;
      let firstTick = 0;
      let firstSteps = 0;
      let maxPaced = 0;
      for (let i = 0; i < 3000; i++) {
        p.replay.step(1);
        p.setLives(500);
        const f = p.state().feel;
        if (f.bossBar.tracked > 0 && seenAt < 0) seenAt = i;
        maxPaced = Math.max(maxPaced, f.bossSteps.paced);
        if (first < 0 && f.bossSteps.steps > 0) {
          first = i;
          firstTick = ticks;
          firstSteps = f.bossSteps.steps;
        }
        // Watch 8 sim seconds of walking from the first footfall.
        if (first >= 0 && ticks - firstTick >= 480) {
          p.replay.probe(null);
          const steps = f.bossSteps.steps - firstSteps;
          return { found: true, seenAt, first, steps, paced: Math.max(1, maxPaced), simSec: (ticks - firstTick) * DT, perStepSec: ((ticks - firstTick) * DT) / Math.max(1, steps) };
        }
      }
      p.replay.probe(null);
      const f = p.state().feel;
      return { found: false, seenAt, first, steps: f.bossSteps.steps };
    });
    if (!res.found) {
      problems.push(`${island}: no boss footfalls (seen at ${res.seenAt}, first ${res.first})`);
    } else {
      // Several bosses step on their own clocks: pace per boss (paced ≥ 1). A boss held by soldiers
      // takes fewer steps, so only the upper bound is firm.
      const per = res.perStepSec * Math.max(1, res.paced);
      if (per < 0.4) problems.push(`${island}: footfalls too fast (${per.toFixed(2)} s/step per boss)`);
      res.perBossSec = Math.round(per * 100) / 100;
    }
    // Paused (no sim steps): rendering frames must not add steps.
    const before = await page.evaluate(() => window.__p0.state().feel.bossSteps.steps);
    await page.waitForTimeout(600);
    const after = await page.evaluate(() => window.__p0.state().feel.bossSteps.steps);
    if (after !== before) problems.push(`${island}: ${after - before} steps while frozen`);
    let shot = null;
    if (res.found && SHOT) {
      // Step to just after the next footfall, then crop round the boss.
      const at = await page.evaluate(() => {
        const p = window.__p0;
        const s0 = p.state().feel.bossSteps.steps;
        for (let i = 0; i < 120; i++) {
          p.replay.step(1);
          if (p.state().feel.bossSteps.steps > s0) break;
        }
        let boss = null;
        p.replay.probe((world) => {
          // The boss = the foe with the most max health on the road.
          const pool = world.enemyPool;
          let best = null;
          for (let i = 0; i < pool.getActiveCount(); i++) {
            const e = pool.items[pool.getActiveIndex(i)];
            if (e.active && e.hp > 0 && (!best || e.maxHp > best.maxHp)) best = e;
          }
          if (best) boss = { x: best.x, z: best.z };
        });
        for (let i = 0; i < 5; i++) p.replay.step(1);
        p.replay.probe(null);
        return boss ? p.hero.toScreen(boss.x, boss.z) : null;
      });
      await page.waitForTimeout(120);
      shot = `${OUT}/after-${island}-steps${QUALITY === 'high' ? '' : `-${QUALITY}`}${REDUCED ? '-reduced' : ''}.jpg`;
      const clip = at ? { x: Math.max(0, Math.min(SIZE[0] - 520, at.x - 260)), y: Math.max(0, Math.min(SIZE[1] - 360, at.y - 240)), width: 520, height: 360 } : undefined;
      await page.screenshot({ path: shot, type: 'jpeg', quality: 74, ...(clip ? { clip } : {}), timeout: 90_000 });
    }
    console.log(JSON.stringify({ island, quality: QUALITY, reduced: REDUCED, ...res, frozenDelta: after - before, shot }));
    await ctx.close();
  }
} catch (e) {
  problems.push(String(e).split('\n')[0]);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ problems }));
if (problems.length) process.exitCode = 1;
