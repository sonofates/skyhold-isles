// Death clips of the 15 chapter-1/2 regular foes (tools/sprites/omni_deaths.py) in the 2D zoo, one
// Chromium, 1280x800, three batches of five types (`?zoo=1&types=...&quality=high`): a shot with the
// batch walking, then a lethal hit on one foe of each type (sim probe) and its death clip captured as
// cropped frames; the counter `deathClips` must rise for every kill. Also an attack shot of the Dusk
// Hound and Veilcaster fighting soldiers (the re-cut attack sheets).
// Saves docs/omni-death-shots/zoo-<batch>-1280x800.jpg, attack-1280x800.jpg and the crop frames under
// --frames (default /tmp/omnideath-qa) for qa/omnideathgif.py; prints counters and the art check.
// Run: python3 qa/withPreview.py --port=4473 node qa/omnideaths.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const BASE = arg('base') ?? 'http://127.0.0.1:4473';
const OUT = 'docs/omni-death-shots';
const FRAMES = arg('frames') ?? '/tmp/omnideath-qa';
const BATCHES = [
  ['grunt', 'runner', 'brute', 'flyer', 'healer'],
  ['splitter', 'warden', 'burrower', 'carrier', 'blinker'],
  ['golem', 'mite', 'hexer', 'tempest', 'boss'],
];
const only = arg('batch');
mkdirSync(OUT, { recursive: true });
mkdirSync(FRAMES, { recursive: true });
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args: ARGS });
const problems = [];
const results = {};

async function runBatch(page, bi, TYPES) {
  await page.goto(`${BASE}/2d.html?zoo=1&types=${TYPES.join(',')}&lang=en&quality=high`);
  await page.waitForFunction(() => !!window.__p0?.state && !!window.__p0?.replay?.probe, null, { timeout: 90_000 });
  // Sim probe: follow one foe per type (above ground, not burrowed); deal a lethal hit to the
  // tracked foe of the type in `kill`. Also counts the spawns a kill causes (splitter → runners,
  // carrier → raiders).
  await page.evaluate((types) => {
    const ob = { pos: {}, uid: {}, kill: null, killed: {}, spawned: {}, seen: new Set() };
    window.__ou = ob;
    window.__p0.replay.probe((world) => {
      const pool = world.enemyPool;
      const alive = {};
      const first = {};
      for (let i = 0; i < pool.getActiveCount(); i++) {
        const e = pool.items[pool.getActiveIndex(i)];
        if (!e.active) continue;
        if (!ob.seen.has(e.uid)) {
          ob.seen.add(e.uid);
          ob.spawned[e.type] = (ob.spawned[e.type] ?? 0) + 1;
        }
        if (!types.includes(e.type)) continue;
        if (e.uid === ob.uid[e.type]) alive[e.type] = true;
        if (!e.burrowed) first[e.type] ??= e.uid;
      }
      for (const t of types) if (!alive[t]) { ob.uid[t] = first[t]; delete ob.pos[t]; }
      for (let i = 0; i < pool.getActiveCount(); i++) {
        const e = pool.items[pool.getActiveIndex(i)];
        if (!e.active || e.uid !== ob.uid[e.type]) continue;
        ob.pos[e.type] = { x: e.x, z: e.z, burrowed: !!e.burrowed };
        if (ob.kill === e.type && !e.burrowed) {
          ob.killed[e.type] = { x: e.x, z: e.z, spawnedBefore: { ...ob.spawned } };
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
  const counters = () => page.evaluate(() => ({ deathClips: window.__p0.state().fx?.deathClips }));
  const onStage = (p) => p && p.x > 140 && p.x < 1140 && p.y > 200 && p.y < 730;

  // 1) as many of the batch on screen as possible (best over ~45 s)
  let best = -1;
  const t0 = Date.now();
  while (Date.now() - t0 < 45_000 && best < TYPES.length) {
    const pts = await Promise.all(TYPES.map((t) => screenOf(t)));
    const n = pts.filter(onStage).length;
    if (n > best) {
      best = n;
      await page.screenshot({ path: `${OUT}/zoo-${bi + 1}-1280x800.jpg`, type: 'jpeg', quality: 80 });
      console.log(`zoo${bi + 1}`, n, JSON.stringify(Object.fromEntries(TYPES.map((t, i) => [t, pts[i] && { x: Math.round(pts[i].x), y: Math.round(pts[i].y) }]))));
    }
    await page.waitForTimeout(400);
  }
  if (best < 3) problems.push(`batch ${bi + 1}: only ${best} of five on stage together`);

  // 2) per type: wait until the tracked foe is on stage, lethal hit, crop frames around where it fell
  for (const type of TYPES) {
    const tw = Date.now();
    while (Date.now() - tw < 50_000 && !onStage(await screenOf(type))) await page.waitForTimeout(250);
    if (!onStage(await screenOf(type))) {
      problems.push(`${type}: never on stage for the death shot`);
      continue;
    }
    const before = await counters();
    await page.evaluate((t) => { window.__ou.kill = t; }, type);
    await page.waitForFunction((t) => !!window.__ou.killed[t], type, { timeout: 20_000 }).catch(() => problems.push(`${type}: probe never hit it`));
    const at = await screenOf(type, 'killed');
    if (!at) continue;
    const w = 260, h = 210;
    const clip = { x: Math.max(0, Math.min(1280 - w, at.x - w / 2)), y: Math.max(0, Math.min(800 - h, at.y - 160)), width: w, height: h };
    const tk = Date.now();
    let n = 0;
    while (Date.now() - tk < 2600) {
      const ms = Date.now() - tk;
      await page.screenshot({ path: `${FRAMES}/${type}-${String(n).padStart(2, '0')}-${ms}.png`, clip });
      n++;
    }
    const after = await counters();
    const spawns = await page.evaluate((t) => {
      const ob = window.__ou;
      const b = ob.killed[t].spawnedBefore;
      return Object.fromEntries(Object.entries(ob.spawned).map(([k, v]) => [k, v - (b[k] ?? 0)]).filter(([, v]) => v > 0));
    }, type);
    results[type] = { deathClips: [before.deathClips, after.deathClips], frames: n, spawnsAfterKill: spawns };
    console.log(type, JSON.stringify({ at: { x: Math.round(at.x), y: Math.round(at.y) }, ...results[type] }));
    if (!(after.deathClips > before.deathClips)) problems.push(`${type}: no death clip started`);
  }
  const art = await page.evaluate(() => String(window.__p0.artcheck?.() ?? ''));
  for (const line of art.split('\n')) if (/death/.test(line)) console.log('art', line.trim());
}

async function attackShot(page) {
  // hound + caster fighting soldiers: the re-cut attack sheets on screen
  await page.goto(`${BASE}/2d.html?zoo=1&types=duskhound,veilcaster&lang=en&quality=high`);
  await page.waitForFunction(() => !!window.__p0?.state, null, { timeout: 90_000 });
  const t0 = Date.now();
  let shots = 0;
  let last = 0;
  while (Date.now() - t0 < 60_000 && shots < 3) {
    // a melee swing started since the last poll (soldiers and foes fight in the zoo)
    const swings = await page.evaluate(() => window.__p0.state().barracks?.melee?.swings ?? 0);
    const fighting = swings > last;
    last = swings;
    if (fighting) {
      await page.screenshot({ path: `${OUT}/attack-${shots + 1}-1280x800.jpg`, type: 'jpeg', quality: 80 });
      shots++;
      await page.waitForTimeout(700);
    } else await page.waitForTimeout(300);
  }
  if (!shots) await page.screenshot({ path: `${OUT}/attack-1-1280x800.jpg`, type: 'jpeg', quality: 80 });
  console.log('attack shots', shots);
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => problems.push(`pageerror ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`console ${m.text().slice(0, 160)}`);
  });
  for (let bi = 0; bi < BATCHES.length; bi++) {
    if (only && String(bi + 1) !== only) continue;
    await runBatch(page, bi, BATCHES[bi]);
  }
  if (!only || only === 'attack') await attackShot(page);
} finally {
  await browser.close();
}
console.log('RESULTS', JSON.stringify(results));
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'OK');
process.exit(problems.length ? 1 : 0);
