// Death-clip extras in the 2D zoo (docs/handoff-omni-deaths.md): kill one healer, carrier, runner and
// burrower (sim probe, lethal hit) and record the clip at game scale. The ticker is frozen at the kill
// and the game is stepped 0.1 s at a time (`__p0.replay.step`), one crop per step, so the GIF shows
// every clip frame with its particle FX (lantern flare, puncture smoke, landing dust) and the
// walk → death crossfade. Counters: `deathClips` must rise on every kill, `deathBlends` too;
// `deathFx` rises for healer / carrier / runner on High and stays put on Low.
// Run: python3 qa/withPreview.py --port=4473 node qa/deathfx.mjs [--quality=high|low] [--frames=/tmp/deathfx-qa]
// then python3 qa/deathfxgif.py <frames dir> for docs/omni-death-shots/deathfx-*.gif
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const BASE = arg('base') ?? 'http://127.0.0.1:4473';
const QUALITY = arg('quality') ?? 'high';
const FRAMES = `${arg('frames') ?? '/tmp/deathfx-qa'}/${QUALITY}`;
const TYPES = (arg('types') ?? 'healer,carrier,runner,burrower').split(',');
const FX_TYPES = new Set(['healer', 'carrier', 'runner']);
const STEPS = 22;
mkdirSync(FRAMES, { recursive: true });
mkdirSync('docs/omni-death-shots', { recursive: true });
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args: ARGS });
const problems = [];
const results = {};

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => problems.push(`pageerror ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`console ${m.text().slice(0, 160)}`);
  });
  await page.goto(`${BASE}/2d.html?zoo=1&types=${TYPES.join(',')}&lang=en&quality=${QUALITY}`);
  await page.waitForFunction(() => !!window.__p0?.state && !!window.__p0?.replay?.probe, null, { timeout: 90_000 });
  // Sim probe: track one foe per type (above ground); a lethal hit on the one in `kill`.
  await page.evaluate((types) => {
    const ob = { pos: {}, uid: {}, kill: null, killed: {} };
    window.__ou = ob;
    window.__p0.replay.probe((world) => {
      const pool = world.enemyPool;
      const alive = {};
      const first = {};
      for (let i = 0; i < pool.getActiveCount(); i++) {
        const e = pool.items[pool.getActiveIndex(i)];
        if (!e.active || !types.includes(e.type)) continue;
        if (e.uid === ob.uid[e.type]) alive[e.type] = true;
        if (!e.burrowed) first[e.type] ??= e.uid;
      }
      for (const t of types) if (!alive[t]) { ob.uid[t] = first[t]; delete ob.pos[t]; }
      for (let i = 0; i < pool.getActiveCount(); i++) {
        const e = pool.items[pool.getActiveIndex(i)];
        if (!e.active || e.uid !== ob.uid[e.type]) continue;
        ob.pos[e.type] = { x: e.x, z: e.z, burrowed: !!e.burrowed };
        if (ob.kill === e.type && !e.burrowed) {
          ob.killed[e.type] = { x: e.x, z: e.z };
          world.enemySystem.applyDamage(e, 1e9, true);
          ob.kill = null;
        }
      }
    });
  }, TYPES);
  const screenOf = (type, which = 'pos') =>
    page.evaluate(([t, w]) => {
      const p = window.__ou[w][t];
      return p && !p.burrowed ? window.__p0.hero.toScreen(p.x, p.z) : null;
    }, [type, which]);
  const counters = () => page.evaluate(() => {
    const f = window.__p0.state().fx ?? {};
    return { deathClips: f.deathClips, deathFx: f.deathFx, deathBlends: f.deathBlends };
  });
  const onStage = (p) => p && p.x > 200 && p.x < 1080 && p.y > 260 && p.y < 700;
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `docs/omni-death-shots/deathfx-zoo-${QUALITY}-1280x800.jpg`, type: 'jpeg', quality: 80 });

  for (const type of TYPES) {
    const tw = Date.now();
    while (Date.now() - tw < 60_000 && !onStage(await screenOf(type))) await page.waitForTimeout(250);
    if (!onStage(await screenOf(type))) {
      problems.push(`${type}: never on stage`);
      continue;
    }
    await page.evaluate(() => window.__p0.freeze(true));
    const before = await counters();
    await page.evaluate((t) => { window.__ou.kill = t; }, type);
    // the probe runs on the next sim tick: step until it hit
    for (let i = 0; i < 5 && !(await page.evaluate((t) => !!window.__ou.killed[t], type)); i++) {
      await page.evaluate(() => window.__p0.replay.step(1));
    }
    const at = await screenOf(type, 'killed');
    if (!at) {
      problems.push(`${type}: probe never hit it`);
      await page.evaluate(() => window.__p0.freeze(false));
      continue;
    }
    // game-scale crop around the feet (room above for the carrier's balloon and the smoke)
    const w = 300, h = 300;
    const clip = { x: Math.max(0, Math.min(1280 - w, at.x - w / 2)), y: Math.max(0, Math.min(800 - h, at.y - 230)), width: w, height: h };
    const mid = [];
    for (let n = 0; n < STEPS; n++) {
      await page.screenshot({ path: `${FRAMES}/${type}-${String(n).padStart(2, '0')}.png`, clip });
      if (n === 3) mid.push(await counters());
      await page.evaluate(() => window.__p0.replay.step(1));
    }
    const after = await counters();
    await page.evaluate(() => window.__p0.freeze(false));
    results[type] = { at: { x: Math.round(at.x), y: Math.round(at.y) }, before, after };
    console.log(type, JSON.stringify(results[type]));
    if (!(after.deathClips > before.deathClips)) problems.push(`${type}: no death clip started`);
    if (!(after.deathBlends > before.deathBlends)) problems.push(`${type}: no crossfade`);
    const fired = after.deathFx - before.deathFx;
    if (QUALITY === 'low' && fired !== 0) problems.push(`${type}: ${fired} death FX bursts on Low quality`);
    if (QUALITY !== 'low' && FX_TYPES.has(type) && !(fired > 0)) problems.push(`${type}: no death FX burst`);
    if (QUALITY !== 'low' && !FX_TYPES.has(type) && fired !== 0) problems.push(`${type}: unexpected death FX`);
  }
} finally {
  await browser.close();
}
console.log('RESULTS', JSON.stringify(results));
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'OK');
process.exit(problems.length ? 1 : 0);
