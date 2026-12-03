// Chapter 6 cards (docs/sky6/sky6-foes.md): the "new horizon" title card of Sunspire Dunes
// (`?chapter=6&screen=chaptertitle`) and the ending's "Campaign complete" card (`?screen=campaign`),
// EN + TR, desktop 1280x800 and phone landscape 932x430. One Chromium, one page at a time. Runs the UI
// text-fit audit (qa/uiAuditLib.mjs) on each card and saves small JPGs under docs/sky6/shots/sky6-foes/.
// Run: python3 qa/withPreview.py --port=4611 node qa/ch6cards.mjs
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { chromium } from 'playwright';
import { auditPage } from './uiAuditLib.mjs';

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
mkdirSync(OUT, { recursive: true });
const SIZES = [
  { key: '1280x800', w: 1280, h: 800 },
  { key: '932x430', w: 932, h: 430, touch: true },
];
const SCREENS = [
  { key: 'horizon', q: 'chapter=6&screen=chaptertitle', sel: '[data-testid="chapter2d-title"]' },
  { key: 'campaign', q: 'screen=campaign', sel: '[data-testid="campaign2d"]' },
];
const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];
try {
  for (const size of SIZES) {
    for (const lang of ['en', 'tr']) {
      for (const sc of SCREENS) {
        const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 1, isMobile: !!size.touch, hasTouch: !!size.touch });
        // Show the title screen path as a player would not: go straight to the map (QA screens).
        await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => true }));
        const page = await ctx.newPage();
        page.on('pageerror', (e) => problems.push(`${size.key} ${lang} ${sc.key} pageerror ${e.message}`));
        await page.goto(`${BASE}/2d.html?${sc.q}&lang=${lang}`);
        try {
          await page.waitForSelector(sc.sel, { timeout: 60_000 });
        } catch {
          problems.push(`${size.key} ${lang} ${sc.key}: card not shown`);
          await ctx.close();
          continue;
        }
        await page.waitForTimeout(900);
        const kicker = await page.evaluate((sel) => document.querySelector(sel)?.querySelector('.pu-story-kicker')?.textContent ?? '', sc.sel);
        const r = await page.evaluate(auditPage, {});
        const own = r.problems.filter((p) => p.kind !== 'font');
        console.log(`${size.key} ${lang} ${sc.key}: kicker="${kicker}" audit ${own.length} problem(s)`);
        for (const p of own) problems.push(`${size.key} ${lang} ${sc.key} ${p.kind} ${p.at} "${p.text}" ${p.detail ?? ''}`);
        if (sc.key === 'horizon' && !/horizon|ufuk/i.test(kicker)) problems.push(`${size.key} ${lang}: horizon kicker missing ("${kicker}")`);
        if (lang === 'tr' || size.key === '932x430') {
          await page.screenshot({ path: `${OUT}/card-${sc.key}-${lang}-${size.key}.jpg`, type: 'jpeg', quality: 72 });
        }
        await ctx.close();
      }
    }
  }
} finally {
  await browser.close();
}
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'OK');
process.exit(problems.length ? 1 : 0);
