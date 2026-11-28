// 4K UI QA (docs/handoff-ui4k.md), ONE Chromium, against `vite preview` (production build).
// For each size: title menu, world map, island briefing, battle HUD (before the first wave), pause
// menu, Settings, won end board. Per screen it writes
//   <raw>/<tag>/<screen>-<size>.png        full screenshot (canvas + DOM)
//   <raw>/<tag>/<screen>-<size>-dom.png    DOM layer only (canvas hidden, CSS animations off) — pixel-comparable
//   <raw>/<tag>/<screen>-<size>.json       layout fingerprint: `--s`, `--ux`, every visible DOM box +
//                                          font size, and the Pixi HUD pieces / slots (__p0.hudCheck)
// Desktop sizes run with a fake Electron shell (`window.skyholdDesktop`, as qa/pcshots.mjs) so the PC
// default interface size applies; the phone size runs as a touch phone without it.
// Compare two tags with qa/ui4kcompare.py.
// Usage: python3 qa/withPreview.py --port=4467 [--outDir=/tmp/x] node qa/ui4kshots.mjs --tag=after
//        [--sizes=1366x768,1920x1080,2560x1440,3840x2160,932x430p] [--screens=title,map,...] [--raw=/tmp/ui4k-qa]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const BASE = arg('base') ?? 'http://127.0.0.1:4467';
const TAG = arg('tag') ?? 'after';
const RAW = `${arg('raw') ?? '/tmp/ui4k-qa'}/${TAG}`;
const SIZES = (arg('sizes') ?? '1366x768,1920x1080,2560x1440,3840x2160,932x430p').split(',').map((s) => {
  const phone = s.endsWith('p');
  const [w, h] = s.replace(/p$/, '').split('x').map(Number);
  return { key: `${w}x${h}`, w, h, phone };
});
const SCREENS = (arg('screens') ?? 'title,map,brief,battle,pause,settings,end').split(',');
mkdirSync(RAW, { recursive: true });
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args: ARGS });
const problems = [];

const FAKE_SHELL = () => {
  let mode = 'fullscreen';
  window.skyholdDesktop = {
    platform: 'linux',
    getWindowMode: () => mode,
    setWindowMode: async (m) => (mode = m),
    onWindowModeChange: () => () => {},
    getVsync: () => true,
    setVsync: async (v) => v,
    quit: () => {},
  };
};

async function open(size, query, ready) {
  const ctx = await browser.newContext({
    viewport: { width: size.w, height: size.h },
    screen: { width: size.w, height: size.h },
    deviceScaleFactor: 1,
    isMobile: size.phone,
    hasTouch: size.phone,
  });
  if (!size.phone) await ctx.addInitScript(FAKE_SHELL);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${size.key} ${query}: pageerror ${e.message}`));
  await page.goto(`${BASE}/2d.html?lang=en&${query}`);
  await page.waitForFunction(ready, null, { timeout: 150000 });
  await page.waitForTimeout(1200);
  return { ctx, page };
}

/**
 * CSS animations frozen like Playwright's `animations: 'disabled'` (finite ones finished, endless
 * ones parked at 0) so two runs measure the same geometry.
 */
const freezeCss = (page) =>
  page.evaluate(async () => {
    for (const a of document.getAnimations()) {
      try {
        if (a.effect?.getComputedTiming?.().iterations === Infinity) {
          a.pause();
          a.currentTime = 0;
        } else a.finish();
      } catch {
        /* a cancelled animation */
      }
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

/** Every visible DOM box (document order), its font size, and the UI units. */
const fingerprint = (page) =>
  page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const probe = document.createElement('div');
    probe.className = 'pu';
    probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--s);height:calc(100 * var(--ux))';
    document.body.appendChild(probe);
    const units = { s: probe.getBoundingClientRect().width, ux100: probe.getBoundingClientRect().height, uiScale: root.getPropertyValue('--ui-scale').trim() || '1' };
    probe.remove();
    const boxes = [];
    for (const e of document.body.querySelectorAll('*')) {
      if (e.tagName === 'CANVAS' || e.tagName === 'SCRIPT' || e.tagName === 'STYLE') continue;
      const r = e.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const cs = getComputedStyle(e);
      const text = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
      const id = e.dataset?.testid ? `#${e.dataset.testid}` : '';
      const cls = typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '';
      boxes.push({ n: `${e.tagName.toLowerCase()}${id}${cls}`, x: Math.round(r.x * 100) / 100, y: Math.round(r.y * 100) / 100, w: Math.round(r.width * 100) / 100, h: Math.round(r.height * 100) / 100, f: text ? parseFloat(cs.fontSize) : 0 });
    }
    let hud = null;
    try {
      const c = window.__p0?.hudCheck?.();
      if (c) hud = { pieces: c.pieces, slots: c.slots, overlaps: c.overlaps.length };
    } catch {
      hud = null;
    }
    return { screen: { w: innerWidth, h: innerHeight }, units, boxes, hud };
  });

async function capture(page, size, screen) {
  const base = `${RAW}/${screen}-${size.key}`;
  await page.mouse.move(1, 1);
  await freezeCss(page);
  const fp = await fingerprint(page);
  writeFileSync(`${base}.json`, JSON.stringify(fp));
  await page.screenshot({ path: `${base}.png`, timeout: 180000 });
  await page.addStyleTag({ content: 'canvas{visibility:hidden!important}' });
  await page.screenshot({ path: `${base}-dom.png`, animations: 'disabled', caret: 'hide', timeout: 180000 });
  console.log(`${screen}-${size.key}: --s ${fp.units.s.toFixed(3)} --ux ${(fp.units.ux100 / 100).toFixed(4)} ui-scale ${fp.units.uiScale} boxes ${fp.boxes.length}${fp.hud ? ` hud overlaps ${fp.hud.overlaps}` : ''}`);
}

const visible = (page, testid) =>
  page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none';
  }, testid);

for (const size of SIZES) {
  const k = size.key;
  for (const screen of SCREENS) {
    let ctx;
    try {
      if (screen === 'title') {
        const o = await open(size, 'title=1', () => !!window.__title);
        ctx = o.ctx;
        await o.page.waitForFunction(() => window.__title.state().phase === 'tap', null, { timeout: 90000 });
        await o.page.waitForTimeout(600);
        await o.page.keyboard.press('Enter');
        await o.page.waitForFunction(() => window.__title.state().phase === 'menu', null, { timeout: 15000 });
        await o.page.waitForTimeout(1500);
        await capture(o.page, size, screen);
      } else if (screen === 'map') {
        const o = await open(size, 'chapter=1', () => !!window.__map?.layout?.());
        ctx = o.ctx;
        await capture(o.page, size, screen);
      } else if (screen === 'brief') {
        const o = await open(size, 'screen=brief&island=0', () => !!document.querySelector('[data-testid="brief2d-play"]'));
        ctx = o.ctx;
        await o.page.waitForTimeout(800);
        await capture(o.page, size, screen);
      } else if (screen === 'workshop' || screen === 'logbook' || screen === 'daily') {
        // Extra menus (not in the default list): any open sheet.
        const o = await open(size, `screen=${screen}`, () => !!document.querySelector('.pu-sheet'));
        ctx = o.ctx;
        await o.page.waitForTimeout(800);
        await capture(o.page, size, screen);
      } else if (screen === 'settings') {
        const o = await open(size, 'screen=settings', () => !!document.querySelector('[data-testid="settings2d"]'));
        ctx = o.ctx;
        await o.page.waitForTimeout(800);
        await capture(o.page, size, screen);
      } else if (screen === 'battle' || screen === 'pause') {
        const o = await open(size, 'level=l1c', () => !!window.__p0?.state);
        ctx = o.ctx;
        await o.page.waitForTimeout(2500);
        if (screen === 'pause') {
          await o.page.keyboard.press('Escape');
          await o.page.waitForTimeout(900);
          if (!(await visible(o.page, 'pause2d-resume'))) problems.push(`${k}: no pause menu`);
        }
        await capture(o.page, size, screen);
      } else if (screen === 'end') {
        const o = await open(size, 'level=l1c&end=won', () => !!window.__p0?.state);
        ctx = o.ctx;
        await o.page.waitForTimeout(4000);
        await capture(o.page, size, screen);
      }
    } catch (e) {
      problems.push(`${k} ${screen}: ${e.message.split('\n')[0]}`);
    } finally {
      await ctx?.close();
    }
  }
}

await browser.close();
console.log(JSON.stringify({ problems }, null, 1));
process.exit(problems.length ? 1 : 0);
