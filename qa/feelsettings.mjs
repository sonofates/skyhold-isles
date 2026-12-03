// sky6-feel: Settings → Graphics shake strength + Battle moments rows, EN/TR, desktop + phone.
// Checks the rows exist, fit their row, persist, and dim with Reduced motion; saves one JPG per case.
// Run: python3 qa/withPreview.py --port=4631 node qa/feelsettings.mjs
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

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const BASE = arg('base') ?? 'http://127.0.0.1:4631';
const OUT = 'docs/sky6/shots/sky6-feel';
mkdirSync(OUT, { recursive: true });
const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) problems.push(msg);
};

const CASES = [
  { lang: 'en', w: 1280, h: 720, phone: false },
  { lang: 'tr', w: 1280, h: 720, phone: false },
  { lang: 'tr', w: 915, h: 412, phone: true },
];

for (const c of CASES) {
  const tag = `${c.lang}-${c.w}x${c.h}`;
  const ctx = await browser.newContext({ viewport: { width: c.w, height: c.h }, deviceScaleFactor: 1, isMobile: c.phone, hasTouch: c.phone });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('qa-seeded')) return;
    sessionStorage.setItem('qa-seeded', '1');
    localStorage.clear();
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${tag}: pageerror ${e.message}`));
  await page.goto(`${BASE}/2d.html?screen=settings&lang=${c.lang}${c.phone ? '' : '&desktop=1'}`);
  await page.waitForSelector('[data-testid="settings2d"]');
  await page.click('[data-testid="set2d-tab-graphics"]');
  const strength = page.locator('[data-testid="set2d-shakestrength-row"]');
  const moments = page.locator('[data-testid="set2d-moments-row"]');
  ok((await strength.count()) === 1 && (await moments.count()) === 1, `${tag}: both rows present`);
  await moments.scrollIntoViewIfNeeded();
  // Every control sits inside its row (no overflow off the sheet).
  for (const [name, row] of [
    ['strength', strength],
    ['moments', moments],
  ]) {
    const fit = await row.evaluate((r) => {
      const rb = r.getBoundingClientRect();
      const kids = [...r.querySelectorAll('button, small, .pu-ink')];
      const worst = Math.max(0, ...kids.map((k) => k.getBoundingClientRect()).map((b) => Math.max(b.right - rb.right, rb.left - b.left)));
      return { worst: Math.round(worst), w: Math.round(rb.width) };
    });
    ok(fit.worst <= 1, `${tag}: ${name} row fits (${JSON.stringify(fit)})`);
  }
  await page.screenshot({ path: `${OUT}/settings-${tag}.jpg`, type: 'jpeg', quality: 80 });
  // Defaults, then pick Strong + moments off and check what is stored.
  ok((await page.getAttribute('[data-testid="set2d-shakestrength-gentle"]', 'aria-checked')) === 'true', `${tag}: Gentle is the default`);
  await page.click('[data-testid="set2d-shakestrength-strong"]');
  await page.click('[data-testid="set2d-moments"]');
  const g = await page.evaluate(() => JSON.parse(localStorage.getItem('skyhold_isles_graphics_v1') ?? '{}'));
  ok(g.shakeStrength === 'strong' && g.moments === false, `${tag}: stored ${JSON.stringify({ s: g.shakeStrength, m: g.moments })}`);
  await page.click('[data-testid="set2d-motion"]');
  const dim = await page.evaluate(() => ({
    s: document.querySelector('[data-testid="set2d-shakestrength-row"]').classList.contains('off'),
    m: document.querySelector('[data-testid="set2d-moments-row"]').classList.contains('off'),
  }));
  ok(dim.s && dim.m, `${tag}: Reduced motion dims both rows`);
  await ctx.close();
}
await browser.close();
console.log(problems.length ? `PROBLEMS (${problems.length}):\n  ${problems.join('\n  ')}` : 'no problems');
