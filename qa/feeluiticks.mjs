// Battle UI ticks check (sky6-feel, fx/uiTicks.ts): taps the real HUD pause / speed buttons and a
// build plot through `__p0.hero.tap`, and asserts one tick per change (`state().uiTicks`), none on the
// first frames, and no page errors. The ticks are sound only, so there is no still.
//
// Run against the dev server or a preview:  node qa/feeluiticks.mjs --base=http://127.0.0.1:4631 [--island=i01]
import { existsSync, readdirSync } from 'node:fs';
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
const ISLAND = arg('island', 'i01');
const OUT = 'docs/sky6/shots/sky6-feel';

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const problems = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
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
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&hero=none&lang=en&quality=high&desktop=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  await page.waitForTimeout(800);
  const ticks = () => page.evaluate(() => window.__p0.state().uiTicks);
  const tapPiece = (name) =>
    page.evaluate((n) => {
      const r = window.__p0.hudCheck().pieces[n];
      window.__p0.hero.tap(r.x + r.w / 2, r.y + r.h / 2);
    }, name);
  const step = async (label, fn, want) => {
    const before = await ticks();
    await fn();
    await page.waitForTimeout(250);
    const after = await ticks();
    const got = after - before;
    console.log(`${label}: +${got} tick(s)`);
    if (got !== want) problems.push(`${label}: want +${want}, got +${got}`);
  };
  const start = await ticks();
  console.log(`first frames: ${start} tick(s)`);
  if (start !== 0) problems.push(`ticks before any input: ${start}`);
  await step('speed button', () => tapPiece('speed'), 1);
  await step('speed button again', () => tapPiece('speed'), 1);
  await step('pause button', () => tapPiece('pause'), 1);
  await step('resume button', () => tapPiece('pause'), 1);
  await step('open build ring on plot 0', () => page.evaluate(() => {
    const c = window.__p0.plotScreen(0);
    window.__p0.hero.tap(c.x, c.y);
  }), 1);
  const ring = await page.evaluate(() => window.__p0.state().ring?.open);
  if (!ring) problems.push('ring did not open on plot 0');
  await step('idle frames', () => page.waitForTimeout(400), 0);
  // Broke: a build token is refused. First tap previews it (tick), the second is refused (buzz + wiggle).
  await page.evaluate(() => window.__p0.setGold(0));
  await page.waitForTimeout(300);
  const tok = await page.evaluate(() => window.__p0.state().ring.tokens.find((t) => !t.enabled) ?? null);
  if (!tok) problems.push('no disabled token with 0 gold');
  else {
    const tapTok = () => page.evaluate((t) => window.__p0.hero.tap(t.x, t.y), tok);
    await step('first tap on a too-dear token (preview)', tapTok, 1);
    await tapTok();
    // Mid-wiggle (the swing lasts 0.32 s, so the exact phase varies run to run).
    await page.screenshot({ path: `${OUT}/after-ring-denied.jpg`, type: 'jpeg', quality: 80, clip: { x: Math.max(0, tok.x - 200), y: Math.max(0, tok.y - 140), width: 400, height: 280 } });
    await page.waitForTimeout(400);
    const n = await page.evaluate(() => window.__p0.state().uiTicks);
    console.log(`after the refused tap: ${n} tick(s) total`);
    if (n !== 7) problems.push(`refused tap: want 7 ticks total, got ${n}`);
  }
  // DOM ability bar: a press while paused is refused ("nope" shake) and now buzzes too.
  await step('pause (HUD; also closes the ring)', () => tapPiece('pause'), 1);
  const abBtn = page.locator('[data-testid="ab2d-bar"] button').first();
  if ((await abBtn.count()) === 0) problems.push('no ability button');
  else await step('ability pressed while paused (nope)', () => abBtn.click({ force: true }), 1);
  // End board: one bell per star as it stamps in (fx/endChimes.ts), no UI ticks under the board.
  await tapPiece('pause');
  await page.waitForTimeout(200);
  const ticksBefore = await ticks();
  await page.evaluate(() => window.__p0.forceEnd('won'));
  await page.waitForFunction(() => window.__p0.state().end?.stars >= 0 && window.__p0.state().end !== null, null, { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(3000);
  const endRes = await page.evaluate(() => ({ stars: window.__p0.state().end?.stars ?? -1, chimes: window.__p0.state().endChimes }));
  console.log(`end board: ${JSON.stringify(endRes)}`);
  if (endRes.stars < 1) problems.push(`forced win showed ${endRes.stars} stars`);
  else if (endRes.chimes !== endRes.stars) problems.push(`star bells ${endRes.chimes} != stars ${endRes.stars}`);
  const ticksAfter = await ticks();
  // Counted after the resume tap: the board itself must add no UI tick.
  if (ticksAfter - ticksBefore !== 0) problems.push(`UI ticks under the end board: ${ticksAfter - ticksBefore}`);
} finally {
  await browser.close();
}
if (problems.length) {
  console.log('PROBLEMS\n' + problems.join('\n'));
  process.exit(1);
}
console.log('ui ticks ok');
