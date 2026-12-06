// Art-only acceptance: one Chromium, serial pages, three actual Chapter 6 waves.
// ./.hrun 'python3 qa/withPreview.py --port=4661 node qa/ch6foeArt.mjs'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
const isolatedPlaywright = new URL('../.qa-deps/node_modules/playwright/index.mjs', import.meta.url);
const { chromium } = await import(existsSync(isolatedPlaywright) ? isolatedPlaywright.href : 'playwright');

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const BASE = arg('base', 'http://127.0.0.1:4661');
const OUT = 'docs/sky6/shots/foe-art';
const RAW = 'design/ch6/foes/review';
const IDS = ['mirage', 'mirage_double', 'glasswing', 'dune_wyrm', 'wyrm_coil'];
const OLDER = ['grunt', 'runner', 'brute', 'flyer', 'healer', 'splitter', 'warden', 'burrower', 'carrier', 'blinker', 'golem',
  'mite', 'hexer', 'bellrunner', 'kilnback', 'reedpiper', 'draftwing', 'tempest', 'boss', 'rimebeetle', 'sledguard',
  'glacier_warden', 'duskhound', 'veilcaster', 'eclipse_sovereign', 'eclipse_shade'];
const ONLY = arg('only', 'all');
const CASES = arg('cases', '');
mkdirSync(OUT, { recursive: true });
mkdirSync(RAW, { recursive: true });
const failures = [];
const results = [];
const candidates = ['/home/claude/.cache/ms-playwright', '/root/.cache/ms-playwright'];
const rootShell = '/root/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const stableShell = '/home/claude/.cache/ms-playwright/chromium_headless_shell-1194/chrome-linux/headless_shell';
const stableShellNew = '/home/claude/.cache/ms-playwright/chromium_headless_shell-1194/chrome-headless-shell-linux64/chrome-headless-shell';
let executablePath = [rootShell, stableShell, stableShellNew].find((p) => existsSync(p));
if (!executablePath && !existsSync(chromium.executablePath())) {
  for (const root of candidates) {
    if (!existsSync(root)) continue;
    for (const dir of readdirSync(root).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse()) {
      const path = `${root}/${dir}/chrome-headless-shell-linux64/chrome-headless-shell`;
      if (existsSync(path)) { executablePath = path; break; }
    }
    if (executablePath) break;
  }
}
console.log('launching Chromium', executablePath ?? 'Playwright default');
const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}),
  args: ['--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
console.log('Chromium launched');

async function context(width, height, calm = false) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1,
    isMobile: width < 1000, hasTouch: width < 1000, reducedMotion: calm ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(({ calm, ids }) => {
    localStorage.setItem('skyhold2d_coach_v1', 'done');
    localStorage.setItem('skyhold2d_spechint_v1', 'done');
    localStorage.setItem('skyhold2d_towerhint_v1', 'done');
    localStorage.setItem('skyhold2d_foes_seen_v1', JSON.stringify(['grunt', 'runner', 'veilcaster', 'duskhound', ...ids]));
    localStorage.setItem('skyhold_isles_graphics_v1', JSON.stringify({ reducedMotion: calm, effects: calm ? 'low' : 'normal' }));
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
  }, { calm, ids: [...OLDER, ...IDS] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => failures.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('browser-error', m.text().slice(0, 240)); });
  page.on('response', (r) => {
    if (r.status() >= 400 && IDS.some((id) => r.url().includes(`/${id}-`) || r.url().includes(`enemy-${id}.`))) {
      failures.push(`missing new art: ${r.status()} ${r.url()}`);
    }
  });
  return { ctx, page };
}

async function ready(page, route) {
  console.log('opening', route);
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await page.waitForTimeout(3000);
  const boot = await page.evaluate(() => ({ boot: document.getElementById('boot')?.innerText, game: !!window.__p0, body: document.body.innerText.slice(0, 500) }));
  console.log('boot-state', boot);
  if (/needs WebGL|failed to start/i.test(boot.boot ?? '')) throw new Error(boot.boot);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90_000 });
  console.log('ready', route);
}

async function shot(page, name) {
  const file = `${OUT}/${name}.jpg`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 78, timeout: 90_000 });
  return file;
}

async function battle(c, width, height, calm = false, clearRoad = false) {
  const { page, ctx } = await context(width, height, calm);
  const tag = `${c.id}-${width}x${height}${calm ? '-low-reduced' : ''}${clearRoad ? '-readability' : ''}`;
  await ready(page, `/2d.html?level=${c.id}&hero=bran&lang=en&desktop=${width < 1000 ? 0 : 1}${clearRoad ? '' : '&autoplay=1'}&quality=${calm ? 'low' : 'high'}`);
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => { window.__p0.setGold(30000); window.__p0.setLives(200); window.__p0.replay.step(6); });
    await page.waitForTimeout(250);
  }
  await page.evaluate((wave) => { window.__p0.freeze(true); window.__p0.skipToWave(wave - 1); }, c.wave);
  await page.waitForTimeout(3500);
  await page.evaluate((wave) => window.__p0.skipToWave(wave), c.wave);
  await page.evaluate(() => {
    const p = window.__p0;
    window.__foeReview = { seen: {}, facing: {}, targets: {} };
    const positions = new Map();
    p.replay.probe((w) => {
      const ob = window.__foeReview;
      ob.seen = {};
      for (let i = 0; i < w.enemyPool.getActiveCount(); i++) {
        const e = w.enemyPool.items[w.enemyPool.getActiveIndex(i)];
        if (!e.active) continue;
        ob.seen[e.type] = (ob.seen[e.type] ?? 0) + 1;
        if (['mirage', 'glasswing', 'dune_wyrm', 'wyrm_coil'].includes(e.type)) {
          e.hp = Math.max(e.hp, e.maxHp * .6);
          e.hitFlashTimer = 0; // inspect painted colors, between transient damage flashes
          const previous = positions.get(e.uid) ?? { x: e.x, z: e.z };
          const dz = e.z - previous.z;
          const dx = e.x - previous.x;
          positions.set(e.uid, { x: e.x, z: e.z });
          ob.facing[e.type] ??= {};
          if (Math.abs(dz) > Math.abs(dx) * .35) ob.facing[e.type][dz > 0 ? 'down' : 'up'] = true;
        }
        ob.targets[e.type] = { x: e.x, z: e.z, uid: e.uid, dist: e.dist };
      }
    });
  });
  // Let the ticker settle wave HUD timers BEFORE selecting the capture frame.
  // manual=1 only controls the melee fixture, not ordinary island battles.
  await page.evaluate(() => window.__p0.freeze(false));
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.__p0.freeze(true));
  const state = await page.evaluate(({ foe, clearRoad }) => {
    const p = window.__p0;
    let headAt = -1;
    for (let i = 0; i < 1000; i++) {
      p.replay.step(1);
      if (i % 20 === 0) { p.setLives(200); p.setGold(30000); }
      const s = window.__foeReview.seen;
      if (foe === 'dune_wyrm' && s.dune_wyrm && headAt < 0) headAt = i;
      const ok = foe === 'mirage' ? s.mirage >= 2 && s.mirage_double >= 1
        : foe === 'glasswing' ? s.glasswing >= 3 && (clearRoad || i > 70)
          : s.dune_wyrm === 1 && s.wyrm_coil === 3 && i - headAt > 150;
      if (ok) return { step: i, ...window.__foeReview };
    }
    return { step: -1, ...window.__foeReview };
  }, { ...c, clearRoad });
  // Let faster grunts clear the dancer and the cast flash subside, inside the
  // double's four-second lifetime. This is only the unobscured art fixture.
  if (clearRoad && c.foe === 'mirage') await page.evaluate(() => window.__p0.replay.step(20));
  if (state.step < 0) failures.push(`${tag}: new foe did not reach road`);
  const capture = await page.evaluate(() => window.__foeReview);
  const needed = [c.foe, ...(c.foe === 'mirage' ? ['mirage_double'] : c.foe === 'dune_wyrm' ? ['wyrm_coil'] : [])];
  for (const id of needed) if (!(capture.seen[id] > 0)) failures.push(`${tag}: ${id} absent at capture`);
  const art = await page.evaluate((ids) => window.__p0.artcheck().rows.filter((r) => ids.includes(r.id)), IDS);
  for (const row of art.filter((r) => [c.foe, ...(c.foe === 'mirage' ? ['mirage_double'] : c.foe === 'dune_wyrm' ? ['wyrm_coil'] : [])].includes(r.id))) {
    if (row.effective !== 'sheet' || !row.cells.down || !row.cells.up) failures.push(`${tag}: ${row.id} is ${row.effective}`);
  }
  const file = await shot(page, tag);
  const runtime = await page.evaluate(() => ({ wave: window.__p0.state().wave, foes: window.__p0.state().foes, notes: window.__p0.state().artNotes, quality: window.__p0.state().quality,
    motion: document.documentElement.classList.contains('pu-reduce-motion'), render: window.__p0.state().render }));
  if (runtime.wave !== c.wave) failures.push(`${tag}: captured wave ${runtime.wave}, expected ${c.wave}`);
  if (calm && !runtime.motion) failures.push(`${tag}: reduce-motion setting not applied`);
  if (calm && runtime.quality !== 'low') failures.push(`${tag}: low tier not applied`);
  results.push({ tag, file, state, capture, art, runtime });
  console.log('battle', tag, JSON.stringify(state.seen), 'art', art.map((r) => `${r.id}:${r.effective}`).join(','));
  // Freeze-and-step sequential real-render crops for a consistent moving anchor review.
  if (width === 1920 && !calm && !clearRoad) {
    for (let i = 0; i < 6; i++) {
      const pt = await page.evaluate((foe) => {
        const t = window.__foeReview.targets[foe];
        return t ? window.__p0.hero.toScreen(t.x, t.z) : null;
      }, c.foe);
      if (pt) {
        const clip = { x: Math.max(0, Math.min(width - 280, pt.x - 140)), y: Math.max(0, Math.min(height - 230, pt.y - 170)), width: 280, height: 230 };
        await page.screenshot({ path: `${RAW}/${c.foe}-motion-${i}.jpg`, clip, type: 'jpeg', quality: 88 });
      }
      await page.evaluate(() => window.__p0.replay.step(3));
    }
  }
  await ctx.close();
}

async function codex() {
  for (const [width, height] of [[1920, 1080], [932, 430]]) {
    const { page, ctx } = await context(width, height);
    await ready(page, '/2d.html?level=i01&hero=bran&lang=en');
    await page.click('[data-testid="codex2d-open"]');
    await page.waitForSelector('[data-testid="codex-tile-mirage"]');
    for (const id of ['mirage', 'glasswing', 'dune_wyrm']) {
      await page.click(`[data-testid="codex-tile-${id}"]`);
      await page.waitForFunction((id) => {
        const im = document.querySelector('[data-testid="codex-detail"] img.pu-cx-art') ?? document.querySelector('.pu-cx-head img');
        return im?.complete && im.naturalWidth > 0 && im.src.includes(`enemy-${id}.webp`);
      }, id);
      const portrait = await page.evaluate(() => {
        const im = document.querySelector('[data-testid="codex-detail"] img.pu-cx-art') ?? document.querySelector('.pu-cx-head img');
        return { src: im.getAttribute('src'), width: im.naturalWidth };
      });
      const file = await shot(page, `codex-${id}-${width}x${height}`);
      results.push({ tag: `codex-${id}-${width}`, file, portrait });
    }
    await ctx.close();
  }
}

async function zoo() {
  const { page, ctx } = await context(1920, 1080);
  // Parts must be spawned by their real owners, never as independent zoo slots.
  await ready(page, '/2d.html?zoo=1&types=veilcaster,duskhound,mirage,glasswing,dune_wyrm&lang=en&quality=high');
  await page.evaluate(() => window.__p0.freeze(true));
  // Step the normal debug zoo onto the road, then record the scale comparison.
  await page.evaluate(() => { for (let i = 0; i < 350; i++) window.__p0.replay.step(1); });
  results.push({ tag: 'scale-zoo', file: await shot(page, 'scale-zoo-1920x1080'),
    art: await page.evaluate(() => window.__p0.artcheck()) });
  // Lethal hits use real sim damage and renderer death events. Glasswing cap needs
  // repeated hits; clones fade through their own special lifecycle.
  for (const id of ['mirage_double', 'mirage', 'glasswing', 'wyrm_coil', 'dune_wyrm']) {
    const before = await page.evaluate((id) => id === 'mirage_double' ? window.__p0.state().fx.events.mirageFade ?? 0 : window.__p0.state().fx.deathClips, id);
    const killed = await page.evaluate((id) => {
      const p = window.__p0;
      window.__deathTarget = null;
      p.replay.probe((w) => {
        const e = w.enemyPool.items.find((e) => {
          if (!e.active || e.type !== id) return false;
          if (id === 'mirage_double' && !(e.linkUid > 0)) return false;
          const pt = p.hero.toScreen(e.x, e.z);
          return pt.x > 200 && pt.x < 1700 && pt.y > 280 && pt.y < 920;
        });
        if (!e) return;
        window.__deathTarget = { x: e.x, z: e.z };
        if (id === 'mirage_double') e.abilityTimer = .001;
        else for (let i = 0; i < 30 && e.active; i++) w.enemySystem.applyDamage(e, 1e9, true);
        p.replay.probe(null);
      });
      for (let i = 0; i < 500 && !window.__deathTarget; i++) p.replay.step(1);
      p.replay.probe(null);
      return window.__deathTarget;
    }, id);
    if (!killed) { failures.push(`death ${id}: no live target`); continue; }
    const pt = await page.evaluate((p) => window.__p0.hero.toScreen(p.x, p.z), killed);
    const clip = { x: Math.max(0, Math.min(1600, pt.x - 160)), y: Math.max(0, Math.min(820, pt.y - 200)), width: 320, height: 260 };
    for (let i = 0; i < 6; i++) {
      await page.screenshot({ path: `${RAW}/${id}-death-render-${i}.jpg`, type: 'jpeg', quality: 88, clip });
      await page.evaluate(() => window.__p0.replay.step(1));
    }
    const after = await page.evaluate((id) => id === 'mirage_double' ? window.__p0.state().fx.events.mirageFade ?? 0 : window.__p0.state().fx.deathClips, id);
    results.push({ tag: `death-${id}`, before, after, killed });
    if (after <= before) failures.push(`death ${id}: no ${id === 'mirage_double' ? 'fade' : 'death clip'} started`);
  }
  await ctx.close();
}

async function melee() {
  for (const id of ['mirage', 'dune_wyrm', 'wyrm_coil']) {
    const { page, ctx } = await context(1920, 1080);
    await ready(page, `/2d.html?melee=1&manual=1&types=${id}&crowd=1&tier=3&lang=en&quality=high`);
    for (let i = 0; i < 12; i++) await page.evaluate(() => window.__meleeScene.step(60));
    const pt = await page.evaluate(() => {
      const m = window.__meleeScene;
      return m.rally ? m.toScreen(m.rally.x, m.rally.z) : null;
    });
    if (!pt) { failures.push(`melee ${id}: no rally`); await ctx.close(); continue; }
    const clip = { x: Math.max(0, Math.min(1400, pt.x - 260)), y: Math.max(0, Math.min(740, pt.y - 230)), width: 520, height: 340 };
    for (let i = 0; i < 8; i++) {
      await page.evaluate(() => window.__meleeScene.step(6));
      await page.waitForTimeout(70);
      await page.screenshot({ path: `${RAW}/${id}-attack-render-${i}.jpg`, type: 'jpeg', quality: 87, clip });
    }
    const stats = await page.evaluate(() => window.__meleeScene.stats());
    if (!(stats.swings > 0)) failures.push(`melee ${id}: no swings`);
    results.push({ tag: `melee-${id}`, stats });
    await ctx.close();
  }
}

try {
  if (['all', 'waves', 'readability'].includes(ONLY)) {
    for (const c of [{ id: 'i47', wave: 4, foe: 'mirage' }, { id: 'i50', wave: 5, foe: 'glasswing' }, { id: 'i54', wave: 22, foe: 'dune_wyrm' }].filter((c) => !CASES || CASES.split(',').includes(c.id))) {
      for (const [w, h] of [[1920, 1080], [932, 430]]) await battle(c, w, h, false, ONLY === 'readability');
      await battle(c, 932, 430, true, ONLY === 'readability');
    }
  }
  if (['all', 'codex'].includes(ONLY)) await codex();
  if (['all', 'zoo'].includes(ONLY)) await zoo();
  if (['all', 'melee'].includes(ONLY)) await melee();
} catch (e) {
  failures.push(e.stack ?? String(e));
  const page = browser.contexts()[0]?.pages()[0];
  if (page) {
    await page.screenshot({ path: `${RAW}/qa-failure.jpg`, type: 'jpeg', quality: 75, timeout: 15_000 }).catch(() => {});
    console.log('failed-page', await page.locator('body').innerText({ timeout: 5000 }).catch(() => 'unavailable'));
  }
} finally {
  await browser.close();
}
const bytes = readdirSync(OUT).filter((f) => f.endsWith('.jpg')).reduce((n, f) => n + statSync(`${OUT}/${f}`).size, 0);
if (bytes >= 8 * 1024 * 1024) failures.push(`screenshots exceed 8 MB: ${bytes}`);
writeFileSync(`${OUT}/qa-${ONLY}${CASES ? '-' + CASES : ''}.json`, JSON.stringify({ results, failures, bytes }, null, 2) + '\n');
console.log(JSON.stringify({ cases: results.length, bytes, failures }, null, 2));
process.exitCode = failures.length ? 1 : 0;
