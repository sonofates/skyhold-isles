// Chapter-six foes in the 2D zoo (`?zoo=1&types=mirage,glasswing,dune_wyrm`), one Chromium,
// 1280x800. Saves two shots under docs/sky6/shots/sky6-foes/:
// - zoo-coils-1280x800.jpg: the Dune Wyrm with its three coils, a Mirage Dancer and its mirage, a Glasswing;
// - zoo-molt-1280x800.jpg: after the forced molt (a coil grown back, two summoned dancers).
// Prints the debug counters. Placeholder (tinted fallback) art is expected until the atlases land.
// Run: python3 qa/withPreview.py --port=4611 node qa/ch6zoo.mjs
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { chromium } from 'playwright';

/** The installed Playwright's shell may be missing on hermes: fall back to any cached headless shell. */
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
const BASE = arg('base') ?? 'http://127.0.0.1:4611';
const OUT = 'docs/sky6/shots/sky6-foes';
const TYPES = ['mirage', 'glasswing', 'dune_wyrm'];
mkdirSync(OUT, { recursive: true });
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ARGS });
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => problems.push(`pageerror ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`console ${m.text().slice(0, 160)}`);
  });
  await page.goto(`${BASE}/2d.html?zoo=1&types=${TYPES.join(',')}&lang=en&quality=high`);
  await page.waitForFunction(() => !!window.__p0?.state, null, { timeout: 90_000 });
  // The wyrm's progress along its road (L1c's road starts along the top edge, under the HUD).
  await page.evaluate(() => {
    window.__wyrm = null;
    window.__p0.replay.probe((w) => {
      let out = null;
      const pool = w.enemyPool;
      for (let i = 0; i < pool.getActiveCount(); i++) {
        const e = pool.items[pool.getActiveIndex(i)];
        if (e.active && e.type === 'dune_wyrm') out = { prog: e.dist / e.totalDist, coils: e.linkedAlive, hp: e.hp / e.maxHp };
      }
      window.__wyrm = out;
    });
  });
  const snap = () =>
    page.evaluate(() => {
      const s = window.__p0.state();
      const ev = s.fx?.events ?? {};
      return {
        wyrm: window.__wyrm,
        foes: s.foes,
        events: {
          mirageCast: ev.mirageCast,
          mirageFade: ev.mirageFade,
          glassGlance: ev.glassGlance,
          wyrmMolt: ev.wyrmMolt,
          wyrmCoilCrumble: ev.wyrmCoilCrumble,
          bossPhase: ev.bossPhase,
        },
      };
    });
  let s = await snap();
  const shots = { coils: false, molt: false };
  const t0 = Date.now();
  while (Date.now() - t0 < 300_000 && !(shots.coils && shots.molt)) {
    s = await snap();
    const f = s.foes ?? {};
    const onStage = (s.wyrm?.prog ?? 0) > 0.3;
    if (!shots.coils && onStage && (f.wyrm_coil ?? 0) >= 3 && (f.mirage_double ?? 0) > 0 && (f.glasswing ?? 0) > 0) {
      await page.screenshot({ path: `${OUT}/zoo-coils-1280x800.jpg`, type: 'jpeg', quality: 80 });
      console.log('shot coils', JSON.stringify(s));
      shots.coils = true;
    }
    if (!shots.molt && (s.events.wyrmMolt ?? 0) > 0 && (f.mirage ?? 0) >= 2) {
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/zoo-molt-1280x800.jpg`, type: 'jpeg', quality: 80 });
      console.log('shot molt', JSON.stringify(await snap()));
      shots.molt = true;
    }
    await page.waitForTimeout(200);
  }
  if (!shots.coils || !shots.molt) problems.push(`timed out (coils ${shots.coils}, molt ${shots.molt}): ${JSON.stringify(s)}`);
  if (!(s.events.mirageCast > 0)) problems.push('no mirage cast seen');
  if (!(s.events.glassGlance > 0)) problems.push('no glass glance seen');
  const art = await page.evaluate(() => String(window.__p0.artcheck?.() ?? ''));
  for (const line of art.split('\n')) if (/mirage|glasswing|wyrm/.test(line)) console.log('art', line.trim());
} finally {
  await browser.close();
}
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'OK');
process.exit(problems.length ? 1 : 0);
