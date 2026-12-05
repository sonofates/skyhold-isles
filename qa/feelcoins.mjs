// Bonus coins to the gold counter (sky6-feel, fx/coinFlight.ts): a real island under autoplay,
// stepped frame-exact (`__p0.freeze` + `replay.step`, 0.1 s frames). Asserts that a wave clear
// sends coins, that every coin lands, that an early call sends its own flight, and (second page)
// that reduced motion sends none. Saves stills of the coins mid-flight.
//
// Run against the dev server or a preview:  node qa/feelcoins.mjs --base=http://127.0.0.1:4631
//   [--island=i01] [--size=1280x720]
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
const ISLAND = arg('island', 'i01');
const SIZE = arg('size', '1280x720').split('x').map(Number);
const OUT = 'docs/sky6/shots/sky6-feel';
mkdirSync(OUT, { recursive: true });

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const problems = [];

async function open(reduce) {
  const ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1, reducedMotion: reduce ? 'reduce' : 'no-preference' });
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
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&hero=none&lang=en&quality=high&desktop=1&autoplay=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => window.__p0.setGold(Math.max(window.__p0.state().gold, 30000)));
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.__p0.freeze(true));
  return { ctx, page };
}

/** Steps until the feel counters say a wave cleared (or `limit` frames). */
const untilClear = (page, limit) =>
  page.evaluate((limit) => {
    const p = window.__p0;
    const c0 = p.state().feel.counts.waveClears;
    for (let i = 0; i < limit; i++) {
      p.replay.step(1);
      const f = p.state().feel;
      if (f.counts.waveClears > c0) return { at: i, coins: f.coins, gold: p.state().gold };
    }
    return { at: -1, coins: p.state().feel.coins };
  }, limit);

try {
  // 1) Normal motion.
  {
    const { ctx, page } = await open(false);
    const clear = await untilClear(page, 6000);
    console.log('clear', JSON.stringify(clear));
    if (clear.at < 0) problems.push('no wave clear');
    else {
      if (clear.coins.flights < 1 || clear.coins.active < 3) problems.push(`wave clear sent no coins: ${JSON.stringify(clear.coins)}`);
      // Mid-flight (0.2 s in: the first coins near the top of their arc).
      await page.evaluate(() => window.__p0.replay.step(2));
      await page.screenshot({ path: `${OUT}/after-${ISLAND}-coins-midflight.jpg`, type: 'jpeg', quality: 78 });
      await page.evaluate(() => window.__p0.replay.step(3));
      await page.screenshot({ path: `${OUT}/after-${ISLAND}-coins-landing.jpg`, type: 'jpeg', quality: 78 });
      const done = await page.evaluate(() => {
        window.__p0.replay.step(12);
        return window.__p0.state().feel.coins;
      });
      console.log('landed', JSON.stringify(done));
      if (done.active !== 0 || done.landed < clear.coins.active) problems.push(`coins did not all land: ${JSON.stringify(done)}`);
      // Early call: right at the next wave clear, call the next wave through the command layer.
      const clear2 = await untilClear(page, 6000);
      console.log('clear2', JSON.stringify(clear2));
      const early = await page.evaluate(() => {
        const p = window.__p0;
        const before = p.state().feel.coins.flights;
        const gold0 = p.state().gold;
        const ok = p.replay.cmd({ k: 'wave' });
        p.replay.step(1);
        const st = p.state();
        return { ok, waveState: st.waveState, before, after: st.feel.coins.flights, paid: st.gold - gold0, active: st.feel.coins.active };
      });
      console.log('early', JSON.stringify(early));
      if (early.ok && early.paid > 0 && early.after <= early.before) problems.push(`early call paid ${early.paid} but no coins flew`);
      if (early.ok && early.paid > 0) {
        await page.evaluate(() => window.__p0.replay.step(1));
        await page.screenshot({ path: `${OUT}/after-${ISLAND}-coins-earlycall.jpg`, type: 'jpeg', quality: 78 });
      }
    }
    await ctx.close();
  }
  // 2) Reduced motion: no flight (the in-world coin + "+N" stay).
  {
    const { ctx, page } = await open(true);
    const clear = await untilClear(page, 6000);
    console.log('reduced', JSON.stringify(clear));
    if (clear.at < 0) problems.push('no wave clear (reduced motion)');
    else if (clear.coins.flights !== 0 || clear.coins.active !== 0) problems.push(`coins flew with reduced motion: ${JSON.stringify(clear.coins)}`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
if (problems.length) {
  console.log('PROBLEMS\n' + problems.join('\n'));
  process.exit(1);
}
console.log('coin flight ok');
