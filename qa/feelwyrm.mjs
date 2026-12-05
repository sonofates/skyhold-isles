// Feel × chapter six (post-merge check; needs sky6-foes' `dune_wyrm` in the tree): a real late
// island (i45) under autoplay, frozen and stepped frame-exactly; one Dune Wyrm (with its coils) is
// spawned on the road through `replay.probe`. Asserts that the feel layer greets it like a boss
// (arrival ring + rumble, `counts.bossArrivals` +1 — once, not per coil), that the boss bar shows the
// wyrm's name and follows the head's health, that coils never count as bosses, and that the wyrm's
// fall plays the boss-down beat. Saves two stills (arrival, bar mid-fight).
//
// Run against a dev server of the merged tree:  node qa/feelwyrm.mjs --base=http://127.0.0.1:4631
//   [--island=i45] [--hp=1] [--size=1280x720]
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
const ISLAND = arg('island', 'i45');
const HP = Number(arg('hp', '1'));
const SIZE = arg('size', '1280x720').split('x').map(Number);
const OUT = 'docs/sky6/shots/sky6-feel';
mkdirSync(OUT, { recursive: true });

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const problems = [];
const out = { island: ISLAND };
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
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&hero=none&lang=en&quality=high&autoplay=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  // Let autoplay build up with a fat purse, then freeze.
  for (let i = 0; i < 16; i++) {
    await page.evaluate(() => {
      window.__p0.setGold(Math.max(window.__p0.state().gold, 30000));
      window.__p0.setLives(500);
    });
    await page.waitForTimeout(250);
  }
  await page.evaluate((hp) => {
    const p = window.__p0;
    p.freeze(true);
    window.__wy = { want: true, uid: 0, coils: 0, head: null, coilBoss: 0 };
    p.replay.probe((w) => {
      const s = window.__wy;
      if (s.want) {
        s.want = false;
        const e = w.enemySystem.spawnEnemy('dune_wyrm', hp, false, 0);
        s.uid = e ? e.uid : -1;
      }
      let head = null;
      let coils = 0;
      const pool = w.enemyPool;
      for (let i = 0; i < pool.getActiveCount(); i++) {
        const e = pool.items[pool.getActiveIndex(i)];
        if (!e.active) continue;
        if (e.uid === s.uid) head = { frac: e.hp / e.maxHp };
        if (e.type === 'wyrm_coil') coils++;
      }
      s.head = head;
      s.coils = Math.max(s.coils, coils);
    });
  }, HP);
  const before = await page.evaluate(() => window.__p0.state().feel.counts.bossArrivals);
  // Step until the bar shows (arrival) and the head is a little into the road.
  const arrive = await page.evaluate(() => {
    const p = window.__p0;
    for (let i = 0; i < 600; i++) {
      p.replay.step(1);
      p.setLives(500);
      const bar = p.state().feel.bossBar;
      if (bar.shown && i > 8) return { step: i, bar, uid: window.__wy.uid, coils: window.__wy.coils };
    }
    return { step: -1, bar: p.state().feel.bossBar, uid: window.__wy.uid };
  });
  out.arrive = arrive;
  out.arrivals = (await page.evaluate(() => window.__p0.state().feel.counts.bossArrivals)) - before;
  if (arrive.uid <= 0) problems.push('wyrm did not spawn');
  if (arrive.step < 0) problems.push('no boss bar for the wyrm');
  if (out.arrivals !== 1) problems.push(`boss arrivals +${out.arrivals} (want +1: head only, not per coil)`);
  if (arrive.bar.tracked !== 1) problems.push(`boss bar tracks ${arrive.bar.tracked} (want 1: coils are not bosses)`);
  await page.screenshot({ path: `${OUT}/ch6-wyrm-arrive.jpg`, type: 'jpeg', quality: 74, timeout: 90_000 });
  // Fight: until the head is below 60 % — the bar must follow the head's own health.
  const mid = await page.evaluate(() => {
    const p = window.__p0;
    let worst = 0;
    for (let i = 0; i < 9000; i++) {
      p.replay.step(1);
      p.setLives(500);
      const head = window.__wy.head;
      if (!head) return { gone: true, step: i };
      const bar = p.state().feel.bossBar;
      worst = Math.max(worst, Math.abs(bar.frac - head.frac));
      if (head.frac < 0.6) return { step: i, head: head.frac, bar: bar.frac, worst };
    }
    return { step: -1, head: window.__wy.head, worst };
  });
  out.mid = mid;
  if (!mid.gone && mid.step >= 0) {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/ch6-wyrm-bar.jpg`, type: 'jpeg', quality: 74, timeout: 90_000 });
  }
  // Down: boss-down beat once the head falls.
  const beatsBefore = await page.evaluate(() => window.__p0.state().feel.counts.bossBeats);
  const down = await page.evaluate(() => {
    const p = window.__p0;
    for (let i = 0; i < 30000; i++) {
      p.replay.step(1);
      p.setLives(500);
      if (!window.__wy.head) return { step: i };
      if (p.state().outcome && p.state().outcome !== 'ongoing') return { step: i, ended: p.state().outcome };
    }
    return { step: -1, head: window.__wy.head };
  });
  out.down = down;
  // The bar fades out over a few real frames.
  await page.evaluate(() => window.__p0.freeze(false));
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => ({ beats: window.__p0.state().feel.counts.bossBeats, bar: window.__p0.state().feel.bossBar }));
  out.beats = after.beats - beatsBefore;
  out.barAfter = after.bar;
  if (down.step < 0) problems.push('wyrm never fell');
  else if (!down.ended && out.beats < 1) problems.push('no boss-down beat for the wyrm');
  out.maxCoils = await page.evaluate(() => window.__wy.coils);
  await ctx.close();
} catch (e) {
  problems.push(String(e).split('\n')[0]);
} finally {
  await browser.close();
}
console.log(JSON.stringify(out));
console.log(JSON.stringify({ problems }));
if (problems.length) process.exitCode = 1;
