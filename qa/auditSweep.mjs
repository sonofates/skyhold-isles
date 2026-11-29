// UI/UX audit sweep (docs/audit-ui-ux.md): every screen / moment × viewport × language from seeded
// saves (fresh, chapter-4 mid, chapter-5 late, campaign done). ONE Chromium, --jobs pages at once
// (default 1). Per run: screenshot, uiAuditLib text problems, canvas text audit, console errors /
// warnings / page errors / failed requests, touch targets < 44 px (touch sizes), buttons outside the
// viewport or covered by another element (unreachable), document scroll overflow.
//
// Usage: python3 qa/withPreview.py --port=4473 node qa/auditSweep.mjs [filter...] [--out=/tmp/skyaudit-sweep]
//   [--lang=en,tr] [--size=d1280,d1920,d2560,t1024,p390,p844] [--jobs=1] [--extra=&quality=high] [--rm=1] [--notch=1]
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { chromium } from 'playwright';
import 'tsx/esm';
import { auditPage } from './uiAuditLib.mjs';

const { CHAPTERS, PLAYABLE_ISLAND_IDS: IDS } = await import('../src/data/chapters.ts');

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const BASE = arg('base') ?? 'http://127.0.0.1:4473';
const OUT = arg('out') ?? '/tmp/skyaudit-sweep';
const LANGS = (arg('lang') ?? 'en,tr').split(',');
const JOBS = Number(arg('jobs') ?? 1);
const EXTRA = arg('extra') ?? '';
const RM = arg('rm') === '1';
const NOTCH = arg('notch') === '1';
const SUFFIX = arg('suffix') ?? '';
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const IPAD_UA =
  'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const ALL_SIZES = [
  { key: 'd1280', w: 1280, h: 800, dpr: 1, touch: false },
  { key: 'd1920', w: 1920, h: 1080, dpr: 1, touch: false },
  { key: 'd2560', w: 2560, h: 1440, dpr: 1, touch: false },
  { key: 't1024', w: 1024, h: 768, dpr: 2, touch: true, ua: IPAD_UA },
  { key: 'p390', w: 390, h: 844, dpr: 3, touch: true, ua: IPHONE_UA },
  { key: 'p844', w: 844, h: 390, dpr: 3, touch: true, ua: IPHONE_UA },
];
const SIZES = ALL_SIZES.filter((s) => !arg('size') || arg('size').split(',').includes(s.key));

const N = IDS.length;
function makeSave(upTo, extra = {}) {
  const cleared = upTo === 'all' ? N : upTo === 'none' ? 0 : IDS.indexOf(upTo);
  const fill = (f) => Array.from({ length: N }, (_, i) => (i < cleared ? f(i) : 0));
  return JSON.stringify({
    ids: IDS,
    progress: {
      version: 2,
      unlockedLevelIndex: Math.min(N - 1, cleared),
      bestStars: fill((i) => 1 + ((i * 7) % 3)),
      bestEndlessWaves: fill((i) => (i % 4 === 0 ? 12 : 0)),
      bestLives: fill(() => 18),
      clears: fill(() => 1),
      workshop: cleared > 10 ? { treasury: 2, bastion: 1, fletcher: 1 } : {},
      challengeClears: Array.from({ length: N }, (_, i) => (i < cleared && i % 3 === 0 ? ['bowless'] : [])),
      daily: { lastDay: -1, streak: 2, bestStreak: 4, total: 5 },
      heroes: {
        selectedHero: 'bran',
        roster: cleared > 10 ? { bran: { xp: 9000, skills: [] }, wren: { xp: 2500, skills: [] }, mira: { xp: 800, skills: [] } } : { bran: { xp: cleared ? 400 : 0, skills: [] } },
      },
      market: cleared > 10 ? { crystals: 340, inventory: { emberPot: 3, frostLantern: 2, skyPurse: 2, heartstone: 1, cloudguard: 1, galeBell: 1 }, loadout: ['emberPot', 'frostLantern', 'skyPurse'] } : { crystals: 28, inventory: {}, loadout: [] },
      ...extra,
    },
  });
}
const SAVES = {
  FRESH: null,
  EARLY: makeSave('i03'),
  MID: makeSave('i31'),
  LATE: makeSave('i44'),
  DONE: makeSave('all', { campaignComplete: true }),
};
const chapterIds = CHAPTERS.map((c) => c.id);
const CARDS_SEEN = JSON.stringify({ title: ['prologue', ...chapterIds], done: ['prologue', ...chapterIds] });
const STORY_SEEN = JSON.stringify(IDS.flatMap((id) => [`${id}:intro`, `${id}:outro`]));

// [name, query, save, action, opts]
const SCREENS = [
  ['title', '?title=1', 'FRESH', 'titleTap', { real: true }],
  ['title-menu', '?title=1&titlemenu=1', 'MID', 'title'],
  ['map-fresh', '', 'FRESH', null, { real: true }],
  ['map-mid', '', 'MID', null],
  ['map-late', '', 'LATE', null],
  ['map-done', '', 'DONE', null],
  ['map-locked-ch5', '&chapter=5', 'EARLY', null],
  ['brief-fresh', '?screen=brief&island=0', 'FRESH', null],
  ['brief-mid', '?screen=brief', 'MID', null],
  ['brief-hard', '?screen=brief&island=5&diff=hard', 'MID', null],
  ['brief-endless', '?screen=brief&island=5&pick=endless', 'MID', null],
  ['brief-challenge', '?screen=brief&island=5&pick=bowless', 'MID', null],
  ['beltpick', '?screen=brief', 'MID', 'beltpick'],
  ['heroes', '?screen=heroes', 'MID', null],
  ['heroes-node', '?screen=heroes', 'MID', 'treeNode'],
  ['herosel', '?screen=herosel', 'MID', null],
  ['market', '?screen=market', 'MID', null],
  ['workshop', '?screen=workshop', 'MID', null],
  ['logbook', '?screen=logbook', 'MID', null],
  ['logbook-feats', '?screen=logbook&tab=feats', 'MID', null],
  ['daily', '?screen=daily', 'MID', null],
  ['settings-general', '?screen=settings&settab=general', 'MID', null],
  ['settings-graphics', '?screen=settings&settab=graphics', 'MID', null],
  ['settings-controls', '?screen=settings&settab=controls', 'MID', null],
  ['credits', '?screen=credits', 'MID', null],
  ['chapter-title', '&chapter=4&screen=chaptertitle', 'MID', null],
  ['story', '?level=i02&story=intro', 'MID', 'story', { storySeen: false }],
  ['hud-coach', '?level=l1c', 'FRESH', 'coach', { coach: true }],
  ['hud-wave', '?level=i02', 'MID', 'wave'],
  ['hud-late', '?level=i40', 'LATE', 'wave'],
  ['hud-ring', '?level=i02', 'MID', 'ring'],
  ['hud-tower', '?level=i02', 'MID', 'tower'],
  ['hud-pause', '?level=i02', 'MID', 'pause'],
  ['hud-confirm', '?level=i02', 'MID', 'confirm'],
  ['hud-codex', '?level=i09', 'MID', 'codex'],
  ['hud-lowlives', '?level=i02', 'MID', 'lowLives'],
  ['end-won', '?level=i02', 'MID', 'win'],
  ['end-lost', '?level=i02', 'MID', 'lose'],
  ['end-endless', '?level=i02&endless=1', 'MID', 'lose'],
  ['ending', '?screen=ending', 'DONE', 'ending'],
];

async function act(page, action, size) {
  const p0 = () => page.waitForFunction(() => window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90000 });
  const tap = async (x, y) => (size.touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  switch (action) {
    case 'titleTap':
      await page.waitForFunction(() => window.__title?.state().phase === 'tap', null, { timeout: 30000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      break;
    case 'title':
      await page.waitForFunction(() => window.__title?.state().phase === 'menu', null, { timeout: 30000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      break;
    case 'treeNode':
      await page.locator('[data-testid^="tree2d-node-"]').nth(1).click({ timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(450);
      break;
    case 'beltpick':
      await page.locator('[data-testid="brief2d-belt-slot-0"]').first().click({ timeout: 15000 }).catch(() => undefined);
      await page.waitForSelector('.pu-beltpick', { timeout: 10000 }).catch(() => undefined);
      await page.waitForTimeout(500);
      break;
    case 'story':
      await page.waitForSelector('.pu-story', { timeout: 60000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
      break;
    case 'ending':
      await page.waitForSelector('[data-testid="ending2d"]', { timeout: 60000 }).catch(() => undefined);
      await page.waitForTimeout(1500);
      break;
    case 'coach':
      await p0();
      await page.waitForTimeout(2200);
      break;
    case 'wave':
      await p0();
      await page.evaluate(() => {
        const p = window.__p0;
        p.setGold(1500);
        for (const pl of [1, 2, 3, 4]) p.replay.cmd({ k: 'build', plot: pl, type: pl % 2 ? 'archer' : 'cannon' });
        p.replay.cmd({ k: 'wave' });
        p.replay.step(150);
      });
      await page.waitForTimeout(1000);
      break;
    case 'lowLives':
      await p0();
      await page.evaluate(() => {
        window.__p0.replay.cmd({ k: 'wave' });
        window.__p0.replay.step(40);
        window.__p0.setLives(3);
      });
      await page.waitForTimeout(1200);
      break;
    case 'ring':
    case 'tower': {
      await p0();
      await page.evaluate((t) => {
        window.__p0.setGold(2000);
        if (t) window.__p0.replay.cmd({ k: 'build', plot: 2, type: 'archer' });
      }, action === 'tower');
      await page.waitForTimeout(350);
      const pl = await page.evaluate(() => window.__p0.plotScreen(2));
      await tap(pl.x, pl.y - (action === 'tower' ? 30 : 0));
      await page.waitForFunction(() => window.__p0.state().ring?.open, null, { timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(600);
      break;
    }
    case 'codex':
      await p0();
      await page.waitForTimeout(450);
      await page.click('[data-testid="codex2d-open"]', { timeout: 15000, force: true }).catch(() => undefined);
      await page.waitForSelector('.pu-overlay', { timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(700);
      break;
    case 'pause':
    case 'confirm':
      await p0();
      await page.waitForTimeout(450);
      {
        const b = await page.evaluate(() => window.__p0.state().buttons.pause);
        await tap(b.x, b.y);
      }
      await page.waitForTimeout(600);
      if (action === 'confirm') {
        await page.click('[data-testid="pause2d-map"]', { timeout: 10000, force: true }).catch(() => undefined);
        await page.waitForSelector('.pu-confirm', { timeout: 10000 }).catch(() => undefined);
        await page.waitForTimeout(500);
      }
      break;
    case 'win':
    case 'lose':
      await p0();
      await page.evaluate((o) => window.__p0.forceEnd(o), action === 'win' ? 'won' : 'lost');
      await page.waitForFunction(() => !!window.__p0.state().end, null, { timeout: 10000 }).catch(() => undefined);
      await page.locator('[data-testid="story2d-skip"]').click({ timeout: 2500, force: true }).catch(() => undefined);
      await page.waitForTimeout(2600);
      break;
    default:
      await page.waitForTimeout(1500);
  }
}

/** In-page: tap targets, unreachable/covered buttons, page scroll. */
function layoutChecks(touch) {
  const W = innerWidth;
  const H = innerHeight;
  const out = [];
  const vis = (e) => {
    for (let n = e; n && n instanceof Element; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (n.hidden || cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false;
    }
    return true;
  };
  const name = (e) => e.getAttribute('data-testid') || e.getAttribute('aria-label') || (e.textContent || '').trim().slice(0, 24);
  const overlays = [...document.querySelectorAll('.pu-overlay')].filter(vis);
  const top = overlays[overlays.length - 1] ?? null;
  for (const e of document.querySelectorAll('button, [role="button"], a[href]')) {
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (top && !top.contains(e)) continue; // under a sheet: not reachable by design
    const n = name(e);
    if (r.right <= 0 || r.bottom <= 0 || r.left >= W || r.top >= H) {
      out.push({ kind: 'offscreen-button', at: n, detail: `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}` });
      continue;
    }
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push({ kind: 'button-cut', at: n, detail: `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} vp ${W}x${H}` });
    if (touch && !e.disabled && (r.width < 44 || r.height < 44)) {
      // A transparent ::before / ::after with negative insets widens the hit area past the painted shape.
      let hw = r.width;
      let hh = r.height;
      for (const pseudo of ['::before', '::after']) {
        const ps = getComputedStyle(e, pseudo);
        if (ps.content === 'none' || ps.position !== 'absolute' || ps.pointerEvents === 'none') continue;
        const px = (v) => (v === 'auto' ? NaN : parseFloat(v));
        const w = r.width - px(ps.left) - px(ps.right);
        const h = r.height - px(ps.top) - px(ps.bottom);
        if (Number.isFinite(w)) hw = Math.max(hw, w);
        if (Number.isFinite(h)) hh = Math.max(hh, h);
      }
      if (hw < 44 - 0.5 || hh < 44 - 0.5) out.push({ kind: 'tap<44', at: n, detail: `${Math.round(r.width)}x${Math.round(r.height)}${hw !== r.width || hh !== r.height ? ` (hit ${Math.round(hw)}x${Math.round(hh)})` : ''}` });
    }
    const cx = Math.min(W - 1, Math.max(0, r.x + r.width / 2));
    const cy = Math.min(H - 1, Math.max(0, r.y + r.height / 2));
    const hit = document.elementFromPoint(cx, cy);
    if (hit && !e.contains(hit) && !hit.contains(e) && !(hit.closest('button') === e)) {
      const hc = typeof hit.className === 'string' ? hit.className.split(' ').slice(0, 2).join('.') : '';
      if (hit.tagName !== 'CANVAS') out.push({ kind: 'covered-button', at: n, detail: `by ${hit.tagName.toLowerCase()}.${hc}${hit.getAttribute('data-testid') ? `[${hit.getAttribute('data-testid')}]` : ''}` });
    }
  }
  const de = document.scrollingElement || document.documentElement;
  if (de.scrollWidth > W + 1 || de.scrollHeight > H + 1) out.push({ kind: 'page-scroll', at: 'document', detail: `${de.scrollWidth}x${de.scrollHeight} vp ${W}x${H}` });
  // raw i18n keys on screen (e.g. "end.flawless" / "brief.xxx")
  const keyRe = /\b[a-z][a-zA-Z0-9]+\.[a-z][a-zA-Z0-9]+(\.[a-zA-Z0-9]+)?\b/;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    const s = t.textContent.trim();
    if (!s || !t.parentElement || !vis(t.parentElement)) continue;
    if (keyRe.test(s) && !/\d\.\d/.test(s) && !/https?:|www\.|\.com|\.js|\.ts/.test(s)) out.push({ kind: 'raw-key?', at: t.parentElement.tagName.toLowerCase(), detail: s.slice(0, 60) });
    if (/\{[a-z]+\}|undefined|NaN|\[object/.test(s)) out.push({ kind: 'bad-text', at: t.parentElement.tagName.toLowerCase(), detail: s.slice(0, 60) });
  }
  return out;
}

// Playwright's own headless shell may be missing from the shared cache: fall back to another cached one.
function findCachedShell() {
  const base = `${homedir()}/.cache/ms-playwright`;
  const dirs = existsSync(base) ? readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse() : [];
  for (const d of dirs) {
    const p = `${base}/${d}/chrome-headless-shell-linux64/chrome-headless-shell`;
    if (existsSync(p)) return p;
  }
  return undefined;
}
const exe = arg('chromium') ?? (existsSync(chromium.executablePath()) ? undefined : findCachedShell());
const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
mkdirSync(OUT, { recursive: true });
const jobs = [];
for (const lang of LANGS)
  for (const size of SIZES)
    for (const s of SCREENS) {
      const key = `${lang}-${size.key}-${s[0]}${SUFFIX}`;
      if (only.length && !only.some((o) => key.includes(o))) continue;
      jobs.push([lang, size, s, key]);
    }

const results = [];
async function runOne(lang, size, [name, query, saveKey, action, opt = {}], key) {
  const ctx = await browser.newContext({
    viewport: { width: size.w, height: size.h },
    deviceScaleFactor: size.dpr,
    isMobile: size.touch,
    hasTouch: size.touch,
    ...(size.ua ? { userAgent: size.ua } : {}),
    locale: lang === 'tr' ? 'tr-TR' : 'en-US',
    reducedMotion: RM ? 'reduce' : 'no-preference',
  });
  await ctx.addInitScript(
    ([s, seen, cards, l, o]) => {
      if (o.real) Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
      try {
        if (sessionStorage.getItem('qa-seeded')) return;
        sessionStorage.setItem('qa-seeded', '1');
        localStorage.clear();
        localStorage.setItem('skyhold_isles_language_v1', l);
        localStorage.setItem('skyhold_isles_settings_v1', JSON.stringify({ language: l }));
        if (s) localStorage.setItem('skyhold_isles_progress2d_v1', s);
        if (s) localStorage.setItem('skyhold2d_chapter_cards_v1', cards);
        if (s && o.storySeen !== false) localStorage.setItem('skyhold_isles_story2d_seen_v1', seen);
        if (!o.coach && s) {
          localStorage.setItem('skyhold_isles_coach2d_v1', '1');
          localStorage.setItem('skyhold2d_coach_v1', 'done');
          localStorage.setItem('skyhold2d_foes_seen_v1', JSON.stringify(['raider', 'runner', 'brute', 'kite', 'mite', 'healer', 'splitter', 'golem', 'hexer', 'warden', 'tempest', 'blinker', 'carrier', 'burrower', 'boss', 'draftwing', 'kilnback', 'reedpiper', 'bellrunner']));
        }
      } catch {
        // ignore
      }
    },
    [SAVES[saveKey], STORY_SEEN, CARDS_SEEN, lang, opt],
  );
  if (NOTCH && size.touch) {
    await ctx.addInitScript(() => {
      const st = document.createElement('style');
      const land = innerWidth > innerHeight;
      st.textContent = land
        ? ':root, .pu { --safe-t: 0px !important; --safe-r: 59px !important; --safe-b: 21px !important; --safe-l: 59px !important; }'
        : ':root, .pu { --safe-t: 59px !important; --safe-r: 0px !important; --safe-b: 34px !important; --safe-l: 0px !important; }';
      const add = () => {
        if (!document.documentElement) return false;
        document.documentElement.appendChild(st);
        return true;
      };
      if (!add()) {
        const mo = new MutationObserver(() => add() && mo.disconnect());
        mo.observe(document, { childList: true, subtree: true });
      }
    });
  }
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver Message|GPU stall/.test(m.text())) logs.push(`${m.type()}: ${m.text().slice(0, 300)}`);
  });
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message.slice(0, 300)}`));
  page.on('requestfailed', (r) => logs.push(`requestfailed: ${r.url().replace(BASE, '')} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => {
    if (r.status() >= 400) logs.push(`http ${r.status()}: ${r.url().replace(BASE, '')}`);
  });
  let q = query.startsWith('?') ? query : `?x=1${query}`;
  if (q === '?x=1') q = '?';
  q = `${q}${q.length > 1 ? '&' : ''}lang=${lang}${EXTRA}`;
  let problems = [];
  let err = null;
  const t0 = Date.now();
  try {
    await page.goto(`${BASE}/2d.html${q}`);
    await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 90000 });
    await act(page, action, size);
    const base = await page.evaluate(auditPage, {});
    problems = base.problems ?? [];
    for (const c of await page.evaluate(() => (window.__p0?.textAudit ? window.__p0.textAudit() : [])).catch(() => [])) problems.push({ kind: `canvas:${c.kind ?? 'text'}`, at: c.name, text: c.text ?? '', detail: c.detail ?? '' });
    for (const c of await page.evaluate(layoutChecks, size.touch)) problems.push(c);
    const hud = await page.evaluate(() => (window.__p0?.hudCheck ? window.__p0.hudCheck() : null)).catch(() => null);
    if (hud && hud.overlaps?.length) problems.push({ kind: 'hudCheck', at: 'hud', detail: JSON.stringify(hud.overlaps).slice(0, 200) });
    await page.screenshot({ path: `${OUT}/${key}.jpg`, type: 'jpeg', quality: 70, scale: 'css', timeout: 60000 });
  } catch (e) {
    err = String(e).slice(0, 300);
    await page.screenshot({ path: `${OUT}/${key}.jpg`, type: 'jpeg', quality: 70, scale: 'css', timeout: 30000 }).catch(() => undefined);
  }
  await ctx.close();
  results.push({ key, name, lang, size: size.key, ms: Date.now() - t0, logs, problems, err });
  process.stdout.write(`done ${key} ${Date.now() - t0}ms logs=${logs.length} problems=${problems.length}${err ? ' ERR' : ''}\n`);
}

let next = 0;
await Promise.all(
  Array.from({ length: Math.max(1, JOBS) }, async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      await runOne(...j);
    }
  }),
);
await browser.close();
results.sort((a, b) => a.key.localeCompare(b.key));
writeFileSync(`${OUT}/report.json`, JSON.stringify(results, null, 1));
const lines = [];
for (const r of results) {
  if (!r.logs.length && !r.problems.length && !r.err) continue;
  lines.push(`== ${r.key}${r.err ? ` ERROR ${r.err}` : ''}`);
  for (const l of [...new Set(r.logs)]) lines.push(`  log ${l}`);
  for (const p of r.problems) lines.push(`  [${p.kind}] ${p.at} "${String(p.text ?? '').slice(0, 60)}" ${p.detail ?? ''}`);
}
writeFileSync(`${OUT}/report.txt`, lines.join('\n'));
console.log(`${results.length} runs; ${results.filter((r) => r.logs.length).length} with console logs; ${results.filter((r) => r.problems.length).length} with problems; ${results.filter((r) => r.err).length} errors`);
