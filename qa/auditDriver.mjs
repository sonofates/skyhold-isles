// Interactive QA driver for the UI/UX audit (docs/audit-ui-ux.md). Starts ONE `vite preview` and
// ONE Chromium, then waits for steps over a local HTTP port so a human/agent can play the game step
// by step (boot → title → map → battle …) and look at every screenshot before the next action.
//
// Usage (run in the background):  node qa/auditDriver.mjs [--port=4473] [--ctl=4474] [--dev=1]
//   then: python3 qa/auditSend.py <step.js>   (POSTs the file; prints the JSON result)
// A step is the body of an async function `(S) => { ... }`. S holds:
//   S.page, S.ctx, S.browser, S.BASE, S.sleep(ms), S.logs (console/page errors, failed requests),
//   S.open({ w, h, dpr, touch, lang, save, clear, extra }) → new context + page (closes the old one),
//   S.shot(name, opts) → docs/audit-ui-shots/<name>.jpg, S.audit() → uiAuditLib problems,
//   S.tap(x, y) (touch or mouse), S.state() (window.__p0.state()), S.vars (free scratch object).
// POST /quit closes everything. `--dev=1` serves the vite dev server instead (for src module imports).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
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

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const PORT = Number(arg('port') ?? 4473);
const CTL = Number(arg('ctl') ?? 4474);
const DEV = arg('dev') === '1';
const OUT = arg('out') ?? 'docs/audit-ui-shots';
mkdirSync(OUT, { recursive: true });

const viteArgs = DEV
  ? ['node_modules/vite/bin/vite.js', '--port', String(PORT), '--strictPort']
  : ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'];
const vite = spawn('node', viteArgs, { stdio: 'ignore' });
// never leave an orphaned preview on the port if this script dies
process.on('exit', () => vite.kill());
process.on('uncaughtException', (e) => {
  console.error(e);
  vite.kill();
  process.exit(1);
});
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 120; i++) {
  try {
    await fetch(BASE + '/2d.html');
    break;
  } catch {
    await sleep(500);
  }
}

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
// `--chromium=<path>` (or the first cached headless shell found) when Playwright's own build is missing.
const exe = arg('chromium') ?? (existsSync(chromium.executablePath()) ? undefined : findCachedShell());
const browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const S = { browser, BASE, sleep, logs: [], vars: {}, ctx: null, page: null, touch: false };

function hook(page) {
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') S.logs.push(`${m.type()}: ${m.text().slice(0, 400)}`);
  });
  page.on('pageerror', (e) => S.logs.push(`pageerror: ${e.message.slice(0, 400)}`));
  page.on('requestfailed', (r) => S.logs.push(`requestfailed: ${r.url().replace(BASE, '')} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => {
    if (r.status() >= 400) S.logs.push(`http ${r.status()}: ${r.url().replace(BASE, '')}`);
  });
}

S.open = async (o = {}) => {
  if (S.ctx) await S.ctx.close().catch(() => undefined);
  const touch = !!o.touch;
  S.touch = touch;
  S.ctx = await browser.newContext({
    viewport: { width: o.w ?? 1280, height: o.h ?? 800 },
    deviceScaleFactor: o.dpr ?? 1,
    isMobile: touch,
    hasTouch: touch,
    ...(touch ? { userAgent: IPHONE_UA } : {}),
    locale: o.lang === 'tr' ? 'tr-TR' : 'en-US',
    reducedMotion: o.reducedMotion ? 'reduce' : 'no-preference',
  });
  if (o.clear !== false || o.save) {
    await S.ctx.addInitScript(
      ([save, clear]) => {
        if (sessionStorage.getItem('audit-seeded')) return;
        sessionStorage.setItem('audit-seeded', '1');
        if (clear) localStorage.clear();
        if (save) for (const [k, v] of Object.entries(save)) localStorage.setItem(k, v);
      },
      [o.save ?? null, o.clear !== false],
    );
  }
  S.page = await S.ctx.newPage();
  hook(S.page);
  S.logs = [];
  if (o.url !== null) {
    await S.page.goto(`${BASE}/2d.html${o.url ?? ''}`);
  }
  return S.page;
};
S.shot = async (name, o = {}) => {
  const path = `${OUT}/${name}.jpg`;
  await S.page.screenshot({ path, type: 'jpeg', quality: o.quality ?? 70, scale: 'css', fullPage: false, timeout: 60000, ...(o.clip ? { clip: o.clip } : {}) });
  return path;
};
S.audit = async (opts = {}) => {
  const r = await S.page.evaluate(auditPage, opts);
  return r.problems;
};
S.tap = async (x, y) => (S.touch ? S.page.touchscreen.tap(x, y) : S.page.mouse.click(x, y));
S.state = () => S.page.evaluate(() => window.__p0?.state?.());
/** Visible buttons/links with their text, testid and box (what a player could press). */
S.buttons = () =>
  S.page.evaluate(() =>
    [...document.querySelectorAll('button, [role="button"], a, [data-testid]')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) return false;
        const cs = getComputedStyle(e);
        return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
      })
      .filter((e) => e.matches('button, [role="button"], a') || e.onclick)
      .map((e) => {
        const r = e.getBoundingClientRect();
        return { id: e.getAttribute('data-testid'), t: (e.textContent || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), dis: e.disabled || e.getAttribute('aria-disabled') === 'true' };
      }),
  );
S.text = () => S.page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 3000));

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
let busy = Promise.resolve();
const server = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    busy = busy.then(async () => {
      if (req.url === '/quit') {
        res.end('{"ok":true}');
        await browser.close().catch(() => undefined);
        vite.kill();
        server.close();
        setTimeout(() => process.exit(0), 200);
        return;
      }
      const t0 = Date.now();
      let out;
      try {
        const fn = new AsyncFunction('S', body);
        const value = await Promise.race([fn(S), sleep(240000).then(() => { throw new Error('step timeout 240s'); })]);
        out = { ok: true, ms: Date.now() - t0, value, logs: S.logs.splice(0) };
      } catch (e) {
        out = { ok: false, ms: Date.now() - t0, error: String(e?.stack ?? e).slice(0, 1500), logs: S.logs.splice(0) };
      }
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(out, null, 1));
    });
  });
});
server.listen(CTL, '127.0.0.1', () => console.log(`audit driver ready: ctl ${CTL}, app ${BASE}`));
const stop = () => {
  vite.kill();
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
