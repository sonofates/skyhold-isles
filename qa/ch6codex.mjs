// [sky6-ch6bal] Codex portraits of the chapter-six foes on an island that does not load them (i01).
// Their paintings are pending, so their own files are missing; the codex must fall back to the stand-in
// sprite (Veilcaster / Kite / Kilnback) instead of a broken image. One Chromium, one page.
// Run: python3 qa/withPreview.py --port=4691 node qa/ch6codex.mjs
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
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
const BASE = arg('base', 'http://127.0.0.1:4691');
const LEVEL = arg('level', 'i01');
const OUT = 'docs/sky6/shots/sky6-ch6bal';
mkdirSync(OUT, { recursive: true });
const NEW = ['mirage', 'glasswing', 'dune_wyrm'];

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const failures = [];
const result = { level: LEVEL, tiles: {}, detail: null };
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((seen) => {
    try {
      localStorage.setItem('skyhold2d_coach_v1', 'done');
      localStorage.setItem('skyhold2d_spechint_v1', 'done');
      localStorage.setItem('skyhold2d_towerhint_v1', 'done');
      localStorage.setItem('skyhold2d_foes_seen_v1', JSON.stringify(seen));
    } catch {
      // ignore
    }
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
  }, ['grunt', 'runner', 'veilcaster', 'mirage', 'glasswing', 'dune_wyrm']);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => failures.push(`pageerror ${e.message}`));
  await page.goto(`${BASE}/2d.html?level=${LEVEL}&hero=bran&lang=en&desktop=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  await page.waitForTimeout(1500);
  await page.click('[data-testid="codex2d-open"]');
  await page.waitForSelector('[data-testid="codex-tile-mirage"]', { timeout: 30_000 });
  const settle = async () => {
    // Each failed image swaps to the next stand-in; give the chain time to settle.
    for (let i = 0; i < 20; i++) {
      const done = await page.evaluate(() => [...document.querySelectorAll('.pu-cx-art')].every((im) => im.complete));
      if (done) break;
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(500);
  };
  await settle();
  for (const id of NEW) {
    result.tiles[id] = await page.evaluate((id) => {
      const im = document.querySelector(`[data-testid="codex-tile-${id}"] img`);
      return im ? { src: im.getAttribute('src'), w: im.naturalWidth } : null;
    }, id);
    if (!result.tiles[id] || result.tiles[id].w === 0) failures.push(`tile ${id}: broken image ${JSON.stringify(result.tiles[id])}`);
  }
  await page.click('[data-testid="codex-tile-mirage"]');
  await settle();
  result.detail = await page.evaluate(() => {
    const im = document.querySelector('[data-testid="codex-detail"] img.pu-cx-art') ?? document.querySelector('.pu-cx-head img');
    return im ? { src: im.getAttribute('src'), w: im.naturalWidth } : null;
  });
  if (!result.detail || result.detail.w === 0) failures.push(`detail mirage: broken image ${JSON.stringify(result.detail)}`);
  await page.screenshot({ path: `${OUT}/codex-pending-art-1920x1080.jpg`, type: 'jpeg', quality: 72 });
  await ctx.close();
} finally {
  await browser.close();
}
result.failures = failures;
writeFileSync(`${OUT}/codex-qa.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
process.exit(failures.length ? 1 : 0);
