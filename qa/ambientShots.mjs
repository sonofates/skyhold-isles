// Procedural ambient FX for i25 / i26 / i27 (docs/handoff-ambient-i25-27.md): each island in battle at
// 1920x1080 (desktop) and 932x430 (phone, DPR 2, touch) on High quality, one Chromium, one page at a time.
// Autoplay runs the island's scripted build so towers and wave-1 foes are on screen; gold/lives are topped
// up through __p0 (render QA, not a balance check). Asserts the ambient layer is built, enabled and has
// live particles, and that no runtime errors were logged. Saves docs/ambient-i25-27-shots/<id>-<size>.jpg
// plus stats.json.
// Run: python3 qa/withPreview.py --port=4477 node qa/ambientShots.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const BASE = arg('base') ?? 'http://127.0.0.1:4477';
const OUT = arg('out') ?? 'docs/ambient-i25-27-shots';
const ISLANDS = (arg('islands') ?? 'i25,i26,i27').split(',');
const SIZES = [
  { name: '1920x1080', width: 1920, height: 1080, dpr: 1, mobile: false, desktop: 1 },
  { name: '932x430', width: 932, height: 430, dpr: 2, mobile: true, desktop: 0 },
];
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ARGS });
const problems = [];
const stats = [];
try {
  for (const island of ISLANDS) {
    for (const size of SIZES) {
      const ctx = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: size.dpr,
        isMobile: size.mobile,
        hasTouch: size.mobile,
      });
      await ctx.addInitScript(() => {
        try {
          localStorage.setItem('skyhold2d_coach_v1', 'done');
        } catch {
          // ignore
        }
      });
      const page = await ctx.newPage();
      const tag = `${island}-${size.name}`;
      page.on('pageerror', (e) => problems.push(`${tag} pageerror ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`${tag} console ${m.text().slice(0, 160)}`);
      });
      await page.goto(`${BASE}/2d.html?level=${island}&hero=bran&lang=en&quality=high&desktop=${size.desktop}&autoplay=1&speed=1`);
      await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90_000 });
      const prop = () =>
        page.evaluate(() => {
          window.__p0.setGold?.(Math.max(window.__p0.state().gold ?? 0, 3000));
          window.__p0.setLives?.(20);
        });
      await prop();
      // Let the scripted build go up and wave-1 foes walk in, with the ambient layer warmed.
      const t0 = Date.now();
      let s = await page.evaluate(() => window.__p0.state());
      while (Date.now() - t0 < 40_000 && !(s.wave >= 1 && Date.now() - t0 > 12_000)) {
        await page.waitForTimeout(500);
        await prop();
        s = await page.evaluate(() => window.__p0.state());
      }
      const amb = await page.evaluate(() => window.__p0.ambient());
      await page.screenshot({ path: `${OUT}/${tag}.jpg`, type: 'jpeg', quality: 86, scale: 'css' });
      stats.push({ island, size: size.name, wave: s.wave, ambient: amb });
      if (!amb) problems.push(`${tag}: no ambient layer`);
      else {
        if (amb.island !== island) problems.push(`${tag}: ambient island ${amb.island}`);
        if (!amb.built || !amb.enabled) problems.push(`${tag}: ambient not built/enabled ${JSON.stringify(amb)}`);
        if (!(amb.activeParticles > 0)) problems.push(`${tag}: no live ambient particles ${JSON.stringify(amb)}`);
      }
      console.log(tag, 'wave', s.wave, JSON.stringify(amb));
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
writeFileSync(`${OUT}/stats.json`, JSON.stringify(stats, null, 2) + '\n');
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'OK');
process.exit(problems.length ? 1 : 0);
