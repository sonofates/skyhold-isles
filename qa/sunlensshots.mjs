// Sun Lens QA (vite DEV server, one headless Chromium): the tower joins on i46, which is not in this
// branch's campaign yet, so the dev module `src/data/towerUnlock.ts` is served with the unlock moved
// to l1c (route rewrite; no app change). On l1c: the new-tower tip, the build ring with the Sun Lens
// tooltip ("New tower!" line), a T1 beam heating on a foe, T3 at full heat, Prism Split (three beams),
// Solar Flare, and the same scene on the `low` quality tier. Screenshots as JPG.
// Usage: python3 qa/withDev.py --port=4621 node qa/sunlensshots.mjs --out=docs/sky6/shots/sky6-tower [--lang=en|tr]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const BASE = arg('base') ?? 'http://127.0.0.1:4621';
const OUT = arg('out') ?? '/tmp/sunlens-shots';
const LANG = arg('lang') ?? 'en';
const ONLY_FLARE = false;
/** --locked=1: keep the shipping unlock (no Sun Lens on l1c): the phone ring then has the old eight tokens. */
const LOCKED = arg('locked') === '1';
const PHONE_ONLY = arg('phone') === '1';
const W = 1600;
const H = 900;
mkdirSync(OUT, { recursive: true });
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const problems = [];
const report = { lang: LANG, steps: [] };
const note = (s) => {
  report.steps.push(s);
  process.stdout.write(`${JSON.stringify(s)}\n`);
};

// The shared Playwright cache can hold an older headless shell than this playwright wants: fall back to it.
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
function cachedShell() {
  const root = `${homedir()}/.cache/ms-playwright`;
  if (!existsSync(root)) return undefined;
  for (const d of readdirSync(root).filter((x) => x.startsWith('chromium_headless_shell-')).sort().reverse()) {
    for (const f of ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell']) if (existsSync(`${root}/${d}/${f}`)) return `${root}/${d}/${f}`;
  }
  return undefined;
}
let browser;
try {
  browser = await chromium.launch({ args: ARGS });
} catch {
  browser = await chromium.launch({ args: ARGS, executablePath: cachedShell() });
}

async function openRun(quality, phone = false) {
  const view = phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: H }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext({ ...view, locale: LANG === 'tr' ? 'tr-TR' : 'en-US' });
  await ctx.addInitScript((l) => {
    try {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
      if (sessionStorage.getItem('qa-seeded')) return;
      sessionStorage.setItem('qa-seeded', '1');
      localStorage.clear();
      localStorage.setItem('skyhold_isles_language_v1', l);
      localStorage.setItem('skyhold_isles_settings_v1', JSON.stringify({ language: l }));
      localStorage.setItem('skyhold2d_coach_v1', 'done');
      localStorage.setItem('skyhold_isles_coach2d_v1', '1');
    } catch {
      /* ignore */
    }
  }, LANG);
  const page = await ctx.newPage();
  if (!LOCKED) await page.route(/\/src\/data\/towerUnlock\.ts/, async (route) => {
    const res = await route.fetch();
    const body = (await res.text()).replace(/sunlens:\s*(["'])i46\1/, 'sunlens: "l1c"');
    if (!body.includes('sunlens: "l1c"')) problems.push('towerUnlock rewrite did not apply');
    await route.fulfill({ response: res, body });
  });
  page.on('pageerror', (e) => problems.push(`page error ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) problems.push(`console: ${m.text().slice(0, 200)}`);
  });
  await page.goto(`${BASE}/2d.html?level=l1c&lang=${LANG}&desktop=${phone ? 0 : 1}&quality=${quality}`);
  await page.waitForFunction(() => window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__p0.setGold?.(99999));
  return { ctx, page };
}

const shot = (page, name) => page.screenshot({ path: `${OUT}/${LANG}-${name}.jpg`, type: 'jpeg', quality: 82 });
const state = (page) => page.evaluate(() => window.__p0.state());
const cmd = (page, c) => page.evaluate((x) => window.__p0.replay.cmd(x), c);
/** QA only: foes keep full health (so a beam can reach full heat on early waves), or back to normal. */
const sturdy = (page, on) =>
  page.evaluate((v) => {
    window.__p0.replay.probe(
      v
        ? (w) => {
            for (const e of w.enemyPool.items) {
              if (!e.active || e.hp <= 0) continue;
              // Padded: a Solar Flare pulse (40 × up to 4.6) one-shots a 75-HP grunt long before full heat.
              if (e.maxHp < 4000) e.maxHp = 4000;
              e.hp = e.maxHp;
              // Slowed hard, like a frost-and-barracks choke point: the beam gets time to heat up.
              // (The QA plot sits at the edge of the road: at 0.6 a foe crossed the T3 reach in < 2.8 s.)
              e.slowRatio = 0.8;
              e.slowTimer = 1;
            }
            w.lives = Math.max(w.lives, 10);
          }
        : null,
    );
  }, on);

/** The plot nearest the middle of the road stretch the first waves walk (most road within 4.5 units). */
async function pickPlot(page) {
  return page.evaluate(() => {
    const n = window.__p0.state().plots.count;
    const pts = Array.from({ length: n }, (_, i) => ({ i, ...window.__p0.plotScreen(i) }));
    const ok = pts.filter((p) => p.x > 260 && p.x < 1340 && p.y > 220 && p.y < 760);
    ok.sort((a, b) => Math.hypot(a.x - 800, a.y - 470) - Math.hypot(b.x - 800, b.y - 470));
    return ok.map((p) => p.i);
  });
}

// --- 1. new-tower tip + ring + build by real clicks -------------------------------------------
if (!PHONE_ONLY) {
  const { ctx, page } = await openRun('high');
  const hint = await page.evaluate(() => window.__p0.spec().towerHint);
  note({ step: 'hint', hint });
  if (!hint?.shown) problems.push('new-tower tip not shown on the intro island');
  await shot(page, '01-newtower-tip');
  const plots = await pickPlot(page);
  const ringOrder = await page.evaluate(async () => (await (await fetch('/art2d/manifest.json')).json()).buildRing);
  const bi = ringOrder.indexOf('sunlens');
  let built = null;
  for (const plot of plots.slice(0, 6)) {
    const p = await page.evaluate((i) => window.__p0.plotScreen(i), plot);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(500);
    const r = (await state(page)).ring;
    if (!r?.open || r.mode !== 'build' || !r.tokens[bi]) continue;
    note({ step: 'ring', tokens: r.tokens.length, plot });
    await page.mouse.move(r.tokens[bi].x, r.tokens[bi].y);
    await page.mouse.click(r.tokens[bi].x, r.tokens[bi].y);
    await page.waitForTimeout(450);
    await shot(page, '02-ring-tooltip');
    await page.mouse.click(r.tokens[bi].x, r.tokens[bi].y);
    await page.waitForTimeout(600);
    const tw = (await page.evaluate(() => window.__p0.spec().towers)).find((t) => t.type === 'sunlens');
    if (tw) {
      built = { ...tw, plot };
      break;
    }
  }
  if (!built) problems.push('Sun Lens not built through the ring');
  note({ step: 'built', built, hintAfter: await page.evaluate(() => window.__p0.spec().towerHint) });
  // Codex → Towers → Sun Lens page (lore, tags, "New in Chapter 6", tier lines, both branches).
  await page.click('[data-testid="codex2d-open"]', { force: true });
  await page.waitForSelector('[data-testid="codex-tab-towers"]', { timeout: 10000 }).catch(() => problems.push('codex did not open'));
  await page.click('[data-testid="codex-tab-towers"]', { force: true });
  await page.waitForTimeout(300);
  await page.click('[data-testid="codex-tile-sunlens"]', { force: true }).catch(() => problems.push('no Sun Lens codex tile'));
  await page.waitForTimeout(500);
  const codexText = await page.evaluate(() => document.querySelector('[data-testid="codex-detail"]')?.textContent ?? '');
  note({ step: 'codex', hasHeat: /\+200%/.test(codexText), len: codexText.length });
  if (!/\+200%/.test(codexText)) problems.push('codex page lacks the T1 heat line (+200%)');
  await shot(page, '10-codex-page');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  if (built) {
    await cmd(page, { k: 'wave' });
    // Watch the beam heat up on the first foes.
    let best = { beams: 0, maxHeat: 0 };
    await sturdy(page, true);
    for (let i = 0; i < 160; i++) {
      await page.waitForTimeout(250);
      const sb = (await state(page)).sunBeams;
      if (sb && sb.maxHeat > best.maxHeat) best = sb;
      if (sb && sb.beams > 0 && sb.maxHeat > 0.45) {
        await shot(page, '03-t1-beam-heating');
        break;
      }
    }
    note({ step: 't1', best });
    await sturdy(page, false);
    if (!(best.beams > 0)) problems.push('no beam drawn at T1');
    // T3, then Prism Split: wait for three beams.
    await cmd(page, { k: 'upgrade', id: built.id });
    await cmd(page, { k: 'upgrade', id: built.id });
    await page.evaluate(() => window.__p0.skipToWave(4));
    await cmd(page, { k: 'wave' });
    await sturdy(page, true);
    let hot = null;
    for (let i = 0; i < 160; i++) {
      await page.waitForTimeout(250);
      const sb = (await state(page)).sunBeams;
      if (sb && sb.maxHeat >= 0.99) {
        hot = sb;
        await shot(page, '04-t3-full-heat');
        break;
      }
    }
    note({ step: 't3', hot });
    if (!hot) problems.push('T3 never reached full heat');
    await sturdy(page, false);
    await cmd(page, { k: 'spec', id: built.id, spec: 'prism' });
    let prism = null;
    for (let i = 0; i < 80; i++) {
      await page.waitForTimeout(250);
      const sb = (await state(page)).sunBeams;
      if (sb && sb.beams >= 2) {
        prism = sb;
        await shot(page, '05-prism-split');
        break;
      }
    }
    note({ step: 'prism', prism });
    if (!prism) problems.push('Prism Split never held two or more beams');
    // Tower ring of the specialized lens (info card).
    const top = await page.evaluate((id) => window.__p0.towerTop(id), built.id);
    const p = await page.evaluate((i) => window.__p0.plotScreen(i), built.plot);
    await page.mouse.click(p.x, Math.min(p.y - 8, top.y + 30));
    await page.waitForTimeout(600);
    await shot(page, '06-prism-ring');
  }
  await ctx.close();
}

// --- 1b. phone: the nine-token ring fits (chapter six) ------------------------------------------
if (!ONLY_FLARE) {
  const { ctx, page } = await openRun('high', true);
  const plots = await pickPlot(page);
  let fit = null;
  for (const plot of plots.slice(0, 8)) {
    const p = await page.evaluate((i) => window.__p0.plotScreen(i), plot);
    if (p.x < 60 || p.x > 784 || p.y < 60 || p.y > 330) continue;
    await page.touchscreen.tap(p.x, p.y);
    await page.waitForTimeout(500);
    const r = (await state(page)).ring;
    if (!r?.open || r.mode !== 'build') continue;
    const out = r.tokens.filter((t) => t.x < 0 || t.y < 0 || t.x > 844 || t.y > 390).length;
    // Tokens whose centre is covered by a DOM HUD piece (a tap there would press the HUD instead).
    const under = await page.evaluate((ts) => ts.filter((t) => document.elementFromPoint(t.x, t.y)?.tagName !== 'CANVAS').length, r.tokens);
    fit = { plot, tokens: r.tokens.length, outside: out, underBelt: under };
    await shot(page, LOCKED ? '09b-phone-ring-8' : '09-phone-ring');
    break;
  }
  note({ step: 'phone-ring', fit });
  if (!fit) problems.push('phone: build ring never opened');
  else if (fit.tokens !== (LOCKED ? 8 : 9) || fit.outside > 0) problems.push(`phone ring: ${JSON.stringify(fit)}`);
  await ctx.close();
}

// --- 2. Solar Flare + low tier ------------------------------------------------------------------
for (const quality of PHONE_ONLY ? [] : ['high', 'low']) {
  const { ctx, page } = await openRun(quality);
  const plots = await pickPlot(page);
  let id = -1;
  for (const plot of plots.slice(0, 6)) {
    await cmd(page, { k: 'build', plot, type: 'sunlens' });
    const tw = (await page.evaluate(() => window.__p0.spec().towers)).find((t) => t.type === 'sunlens');
    if (tw) {
      id = tw.id;
      break;
    }
  }
  if (id < 0) {
    problems.push(`${quality}: could not place a Sun Lens`);
    await ctx.close();
    continue;
  }
  await cmd(page, { k: 'upgrade', id });
  await cmd(page, { k: 'upgrade', id });
  if (quality === 'high') await cmd(page, { k: 'spec', id, spec: 'flare' });
  await page.evaluate(() => window.__p0.skipToWave(5));
  await cmd(page, { k: 'wave' });
  await sturdy(page, true);
  let got = null;
  for (let i = 0; i < 200; i++) {
    await page.waitForTimeout(200);
    const sb = (await state(page)).sunBeams;
    if (sb && sb.maxHeat >= 0.99) {
      got = sb;
      if (quality === 'high') {
        // Shoot right after a flare (its ring lasts about half a second).
        await page.evaluate(() => {
          window.__flareAt = 0;
        });
        await page.waitForTimeout(1700);
      }
      await shot(page, quality === 'high' ? '07-solar-flare' : '08-low-tier');
      break;
    }
  }
  note({ step: `flare-${quality}`, got, tier: (await state(page)).quality ?? null });
  if (!got) problems.push(`${quality}: the lens never reached full heat`);
  await ctx.close();
}

await browser.close();
report.problems = problems;
writeFileSync(`${OUT}/${LANG}-report.json`, JSON.stringify(report, null, 1));
console.log(problems.length ? `PROBLEMS:\n${problems.join('\n')}` : 'OK');
process.exit(problems.length ? 1 : 0);
