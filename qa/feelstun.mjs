// Status marks check (sky6-feel, fx/stunStars.ts + fx/burnFlames.ts): a real island under autoplay,
// frame-exact stepping (`__p0.freeze` + `replay.step`).
//  --mode=stun (Bran): walks to the nearest foe, casts Shield Bash (1.5 s cone stun) at it, asserts
//    stars show over the stunned foes and are gone once the stun ran out.
//  --mode=burn (Mira): walks to the nearest foe until her Kindling hits set one alight, asserts
//    flames show, then fells her and asserts they are gone once the 2 s burns ran out.
// Saves a cropped still around the foe.
//
// Run against the dev server or a preview:  node qa/feelstun.mjs --base=http://127.0.0.1:4631
//   [--island=i12] [--wave=4] [--size=1280x720] [--reduced=0|1] [--quality=high|med|low]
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
const ISLAND = arg('island', 'i12');
const WAVE = Number(arg('wave', 4));
const SIZE = arg('size', '1280x720').split('x').map(Number);
const REDUCED = arg('reduced', '0') === '1';
const QUALITY = arg('quality', 'high');
const SHOT = arg('shot', '1') === '1';
const MODE = arg('mode', 'stun');
const BURN = MODE === 'burn';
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
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&hero=${BURN ? 'mira' : 'bran'}&lang=en&quality=${QUALITY}&desktop=1&autoplay=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => {
      window.__p0.setGold(Math.max(window.__p0.state().gold, 30000));
      window.__p0.setLives(500);
    });
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.__p0.freeze(true));
  await page.evaluate((w) => window.__p0.skipToWave(w), WAVE);
  // Walk to the nearest foe and bash it as soon as it is in reach.
  const res = await page.evaluate((burn) => {
    const p = window.__p0;
    let casts = 0;
    for (let i = 0; i < 2500; i++) {
      p.replay.step(1);
      p.setLives(500);
      const h = p.hero.state().sim;
      const ne = p.hero.nearestEnemy();
      if (!h || !ne) continue;
      const d = Math.hypot(ne.x - h.x, ne.z - h.z);
      if (burn) {
        const f = p.state().feel.burnFlames;
        if (f > 0) return { found: true, step: i, casts, flames: f, hero: { x: h.x, z: h.z }, foe: ne, enemies: p.state().enemies };
        if (i % 8 === 0) p.hero.move(ne.x, ne.z);
        continue;
      }
      const ready = !!h.skills[0]?.usable;
      if (d < 2.3 && ready) {
        p.hero.cast(0, ne.x, ne.z);
        casts++;
        for (let k = 0; k < 4; k++) {
          p.replay.step(1);
          const s = p.state().feel.stunStars;
          if (s > 0) return { found: true, step: i, casts, stars: s, hero: { x: h.x, z: h.z }, foe: ne, enemies: p.state().enemies };
        }
      } else if (i % 8 === 0) {
        p.hero.move(ne.x, ne.z);
      }
    }
    return { found: false, casts };
  }, BURN);
  let shot = null;
  if (res.found) {
    if (SHOT) {
      // Let the bash flash fade (the 1.5 s stun is still on), then the still. The towers may not
      // finish the stunned foes off meanwhile (QA-only hp floor through the tick probe).
      await page.evaluate((burn) => {
        const p = window.__p0;
        p.replay.probe((world) => {
          const pool = world.enemyPool;
          for (let i = 0; i < pool.getActiveCount(); i++) {
            const e = pool.items[pool.getActiveIndex(i)];
            const marked = burn ? world.heroSystem.getEnemyBurnRemaining(e.poolIndex, e.uid) > 0 : e.stunTimer > 0;
            if (e.active && marked) e.hp = Math.max(e.hp, e.maxHp * 0.7);
          }
        });
        p.replay.step(burn ? 8 : 6);
        p.replay.probe(null);
      }, BURN);
      const c = await page.evaluate((f) => window.__p0.hero.toScreen(f.x, f.z), res.foe);
      const w = 560;
      const hh = 340;
      const x = Math.max(0, Math.min(SIZE[0] - w, c.x - w / 2));
      const y = Math.max(0, Math.min(SIZE[1] - hh, c.y - hh * 0.62));
      shot = `${OUT}/after-${MODE}-${ISLAND}${REDUCED ? '-calm' : ''}${QUALITY !== 'high' ? `-${QUALITY}` : ''}.jpg`;
      await page.screenshot({ path: shot, type: 'jpeg', quality: 78, clip: { x, y, width: w, height: hh }, timeout: 90_000 });
    }
  } else {
    problems.push(BURN ? 'no flames on any foe' : `no stars after ${res.casts} Shield Bash casts`);
  }
  // 1.5 s stun / 2 s burn (steps are 0.1 s at speed 1): gone well before 2.5 s (Mira felled first,
  // so no new burns start).
  const after = await page.evaluate((burn) => {
    const p = window.__p0;
    if (burn) p.hero.kill();
    p.replay.step(25);
    const f = p.state().feel;
    return { stars: f.stunStars, flames: f.burnFlames };
  }, BURN);
  if (res.found && after.stars !== 0) problems.push(`stars still shown 2.5 s after the bash (${after.stars})`);
  if (res.found && after.flames !== 0) problems.push(`flames still shown 2.5 s after Mira fell (${after.flames})`);
  console.log(JSON.stringify({ mode: MODE, island: ISLAND, wave: WAVE, reduced: REDUCED, quality: QUALITY, ...res, after, shot }));
  await ctx.close();
} catch (e) {
  problems.push(String(e).split('\n')[0]);
} finally {
  await browser.close();
}
console.log(JSON.stringify({ problems }));
if (problems.length) process.exitCode = 1;
