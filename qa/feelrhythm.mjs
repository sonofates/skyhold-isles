// Wave-rhythm call-out check (sky6-feel, fx/waveRhythm.ts): a real island under autoplay with
// plenty of gold, stepped in short chunks (`__p0.freeze` + `replay.step`, one real frame between
// chunks so the HUD ticker sees every wave march). Records every call-out shown with its wave and
// compares the list to the expected plan; saves a still of the first rhythm call-out.
//
// Run against the dev server or a preview:  node qa/feelrhythm.mjs --base=http://127.0.0.1:4631
//   --island=i01 --expect=7:Flyers,9:horde,10:Final [--size=1280x720] [--lang=en|tr] [--shot=name]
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
const LANG = arg('lang', 'en');
const SHOT = arg('shot', '');
const EXPECT = arg('expect', '')
  .split(',')
  .filter(Boolean)
  .map((s) => {
    const [w, word] = s.split(':');
    return { wave: Number(w), word };
  });
const OUT = 'docs/sky6/shots/sky6-feel';
mkdirSync(OUT, { recursive: true });

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const problems = [];
try {
  const ctx = await browser.newContext({ viewport: { width: SIZE[0], height: SIZE[1] }, deviceScaleFactor: 1 });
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
  await page.goto(`${BASE}/2d.html?level=${ISLAND}&hero=none&lang=${LANG}&quality=high&desktop=1&autoplay=1`);
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => window.__p0.setGold(Math.max(window.__p0.state().gold, 30000)));
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => window.__p0.freeze(true));
  const seen = [];
  let lastCount = (await page.evaluate(() => window.__p0.callout()))?.count ?? 0;
  let shotDone = false;
  const lastWave = EXPECT.length ? Math.max(...EXPECT.map((e) => e.wave)) : 99;
  for (let chunk = 0; chunk < 900; chunk++) {
    const st = await page.evaluate(() => {
      const p = window.__p0;
      p.setGold(Math.max(p.state().gold, 30000));
      p.replay.step(10);
      const s = p.state();
      return { wave: s.waveState === 'preFirstWave' ? 0 : s.wave, end: s.waveState === 'victory' || s.waveState === 'defeat' };
    });
    // `freeze` stops the app ticker (the HUD's wave watcher runs there): one live frame between chunks.
    await page.evaluate(() => window.__p0.freeze(false));
    await page.waitForTimeout(60);
    await page.evaluate(() => window.__p0.freeze(true));
    const co = await page.evaluate(() => window.__p0.callout());
    if (co && co.count !== lastCount) {
      lastCount = co.count;
      seen.push({ wave: st.wave, text: co.text });
      const big = /Boss|Final|Elebaşı|Son dalga/i.test(co.text);
      if (SHOT && !shotDone && !big) {
        shotDone = true;
        // Live frames while it settles: a "Wave N cleared" stinger still up has to fade under it.
        await page.evaluate(() => window.__p0.freeze(false));
        await page.waitForTimeout(450);
        await page.evaluate(() => window.__p0.freeze(true));
        const sting = await page.evaluate(() => window.__p0.state().feel.stinger);
        if (sting.shown) problems.push(`wave-cleared stinger still up under the call-out: ${sting.text}`);
        await page.screenshot({ path: `${OUT}/${SHOT}.jpg`, type: 'jpeg', quality: 80, clip: { x: SIZE[0] / 2 - 360, y: Math.round(SIZE[1] * 0.34) - 90, width: 720, height: 180 } });
      }
    }
    if (st.wave >= lastWave && seen.some((s) => s.wave >= lastWave)) break;
    if (st.end) break;
  }
  console.log(JSON.stringify(seen));
  console.log('final', JSON.stringify(await page.evaluate(() => ({ s: window.__p0.state().wave, w: window.__p0.state().waveState, c: window.__p0.callout() }))));
  for (const e of EXPECT) {
    const hit = seen.find((s) => s.wave === e.wave);
    if (!hit) problems.push(`no call-out on wave ${e.wave} (want ~${e.word})`);
    else if (!hit.text.toLowerCase().includes(e.word.toLowerCase())) problems.push(`wave ${e.wave}: "${hit.text}" lacks "${e.word}"`);
  }
  const extra = seen.filter((s) => !EXPECT.some((e) => e.wave === s.wave));
  if (EXPECT.length && extra.length) problems.push(`unexpected call-outs: ${JSON.stringify(extra)}`);
} finally {
  await browser.close();
}
if (problems.length) {
  console.log('PROBLEMS\n' + problems.join('\n'));
  process.exit(1);
}
console.log('rhythm call-outs ok');
