// [sky6-ch6bal] Chapter 6 waves in the real game: the Mirage Dancer's first wave (i47 wave 4), the
// Glasswing's first flight (i50 wave 5) and the Dune Wyrm finale (i54 last wave). One Chromium, serial
// pages. Per case: the next-wave card before the wave (foe chips, "New" badge, rhythm title) and a
// battle still once the new foe is on the road. Autoplay builds the island's scripted defence with a
// topped-up purse (render QA, not a balance check). The foes-seen save holds every ch1–ch5 foe, like a
// player arriving in campaign order, so only the new Sunspire foe is marked "New".
// Run: python3 qa/withPreview.py --port=4691 node qa/ch6waves.mjs [--sizes=1920x1080,932x430]
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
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
const BASE = arg('base', 'http://127.0.0.1:4691');
const SIZES = arg('sizes', '1920x1080,932x430').split(',').map((s) => s.split('x').map(Number));
const ONLY = arg('cases', '');
const OUT = 'docs/sky6/shots/sky6-ch6bal';
mkdirSync(OUT, { recursive: true });
const OLDER = ['grunt', 'runner', 'brute', 'flyer', 'healer', 'splitter', 'warden', 'burrower', 'carrier', 'blinker', 'golem',
  'mite', 'hexer', 'bellrunner', 'kilnback', 'reedpiper', 'draftwing', 'tempest', 'boss', 'rimebeetle', 'sledguard',
  'glacier_warden', 'duskhound', 'veilcaster', 'eclipse_sovereign', 'eclipse_shade'];
const CASES = [
  { id: 'i47', wave: 4, foe: 'mirage', lang: 'en', want: 2 },
  { id: 'i50', wave: 5, foe: 'glasswing', lang: 'tr', want: 3 },
  { id: 'i54', wave: 22, foe: 'dune_wyrm', lang: 'en', want: 1 },
].filter((c) => !ONLY || ONLY.split(',').includes(c.id));

const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const failures = [];
const results = [];
try {
  for (const c of CASES) {
    for (const [width, height] of SIZES) {
      const phone = width < 1000;
      const tag = `${c.id}-${width}x${height}`;
      const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
      await ctx.addInitScript((older) => {
        try {
          localStorage.setItem('skyhold2d_coach_v1', 'done');
          localStorage.setItem('skyhold2d_spechint_v1', 'done');
          localStorage.setItem('skyhold2d_towerhint_v1', 'done');
          localStorage.setItem('skyhold2d_foes_seen_v1', JSON.stringify(older));
        } catch {
          // ignore
        }
        Object.defineProperty(navigator, 'webdriver', { get: () => false });
      }, OLDER);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => failures.push(`${tag}: pageerror ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) failures.push(`${tag}: console ${m.text().slice(0, 160)}`);
      });
      await page.goto(`${BASE}/2d.html?level=${c.id}&hero=bran&lang=${c.lang}&desktop=${phone ? 0 : 1}&autoplay=1`);
      await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 240_000 });
      // Autoplay buys the scripted defence with a fat purse.
      for (let i = 0; i < 12; i++) {
        await page.evaluate(() => { window.__p0.setGold(Math.max(window.__p0.state().gold, 30000)); window.__p0.setLives(200); });
        await page.waitForTimeout(250);
      }
      // 1) The next-wave card for the target wave. In play the wave's art is prefetched one wave
      // ahead; do the same (skip to the wave before, let the loads land) so the chips show portraits.
      await page.evaluate((wave) => window.__p0.skipToWave(wave - 1), c.wave);
      await page.waitForTimeout(2500);
      await page.evaluate((wave) => {
        window.__p0.replay.probe((world) => {
          world.waveSystem.currentWaveIndex = wave - 2;
          world.waveSystem.state = 'betweenWaves';
          world.waveSystem.interWaveTimer = 20;
          window.__ch6 = { total: world.level.waves.length, preview: world.waveSystem.getNextWavePreview(), kind: world.level.waves[wave - 1].rhythm?.kind };
          window.__p0.replay.probe(null);
        });
        window.__p0.replay.step(1);
      }, c.wave);
      try {
        await page.waitForFunction((wave) => {
          const head = document.querySelector('[data-testid="wave2d-card"]');
          if (!head || getComputedStyle(head).opacity < 0.99) return false;
          return window.__p0.waveCard()?.shown && window.__ch6?.preview?.waveOneBased === wave;
        }, c.wave, { timeout: 20_000 });
      } catch {
        failures.push(`${tag}: wave card for wave ${c.wave} did not show`);
      }
      await page.waitForTimeout(400);
      const card = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="wave2d-card"]');
        return { text: el?.innerText ?? '', news: el ? el.querySelectorAll('.pu-wave-new').length : 0, rect: el?.getBoundingClientRect().toJSON() ?? null };
      });
      const data = await page.evaluate(() => window.__ch6);
      if (!data.preview.items.some((i) => i.enemyType === c.foe)) failures.push(`${tag}: preview lacks ${c.foe}`);
      if (card.news !== 1) failures.push(`${tag}: want exactly one "New" badge, got ${card.news}`);
      if (/wave\.|foe\./.test(card.text)) failures.push(`${tag}: raw i18n key in the wave card`);
      if (c.foe === 'dune_wyrm' && data.preview.waveOneBased !== data.total) failures.push(`${tag}: wyrm card is not the finale`);
      if (card.rect && (card.rect.x < 0 || card.rect.y < 0 || card.rect.right > width + 1 || card.rect.bottom > height + 1)) failures.push(`${tag}: card outside viewport`);
      if (!phone || c.foe === 'dune_wyrm') {
        await page.evaluate(() => window.__p0.freeze(true));
        const file = `${OUT}/${tag}-card.jpg`;
        await page.screenshot({ path: file, type: 'jpeg', quality: phone ? 72 : 66, timeout: 90_000 });
        results.push({ tag: `${tag}-card`, file, bytes: statSync(file).size, card, wave: data.preview.waveOneBased, total: data.total, kind: data.kind });
        await page.evaluate(() => window.__p0.freeze(false));
      }
      // 2) Battle: start the wave and step until enough of the new foe are well on the road.
      // skipToWave prefetches art for the next four waves asynchronously (in play that happens one wave
      // ahead): skip to the wave before first, give the loads a moment, then start the target wave.
      await page.evaluate((wave) => { window.__p0.freeze(true); window.__p0.skipToWave(wave - 1); }, c.wave);
      await page.waitForTimeout(2500);
      await page.evaluate((wave) => window.__p0.skipToWave(wave), c.wave);
      const battle = await page.evaluate(({ wave, foe, want }) => {
        const p = window.__p0;
        let since = -1;
        window.__seen = { n: 0, best: 0, coils: 0, mirages: 0 };
        p.replay.probe((w) => {
          const pool = w.enemyPool;
          let n = 0; let coils = 0; let mirages = 0;
          for (let i = 0; i < pool.getActiveCount(); i++) {
            const e = pool.items[pool.getActiveIndex(i)];
            if (!e.active) continue;
            if (e.type === foe) {
              n++;
              // QA-only health floor: the topped-up defence would kill a dancer before its first cast
              // and a kite before it crosses the screen; the wyrm keeps its real health.
              if (foe !== 'dune_wyrm') e.hp = Math.max(e.hp, e.maxHp * 0.6);
            }
            if (e.type === 'wyrm_coil') coils++;
            if (e.type === 'mirage_double') mirages++;
          }
          window.__seen = { n, coils, mirages, wave: w.waveSystem.currentWaveIndex + 1 };
        });
        // Keep the defence alive and stop once the foe has walked in (wyrm: all coils out too).
        for (let i = 0; i < 4000; i++) {
          p.replay.step(1);
          if (i % 20 === 0) { p.setLives(200); p.setGold(30000); }
          const s = window.__seen;
          if (s.wave > wave) return { step: -2, ...s };
          if (foe === 'dune_wyrm' && s.n === 1 && since < 0) since = i;
          const ready = foe === 'dune_wyrm' ? s.n === 1 && s.coils === 3 && since >= 0 && i - since > 150
            : foe === 'mirage' ? s.n >= want && s.mirages >= 1
            : s.n >= want && i > 40;
          if (ready) return { step: i, ...s };
        }
        return { step: -1, ...window.__seen };
      }, c);
      // Let the ticker-driven HUD (wave call-out, new-foe toast, boss bar) catch up on live frames.
      await page.evaluate(() => window.__p0.freeze(false));
      await page.waitForTimeout(3000);
      await page.evaluate(() => window.__p0.freeze(true));
      if (battle.step < 0) failures.push(`${tag}: ${c.foe} never reached the road (${JSON.stringify(battle)})`);
      const st = await page.evaluate(() => { const s = window.__p0.state(); return { wave: s.wave, waveState: s.waveState, outcome: s.outcome, boss: s.feel?.bossBar ?? null }; });
      if (st.wave !== c.wave) failures.push(`${tag}: HUD wave ${st.wave}, want ${c.wave}`);
      if (st.outcome && st.outcome !== 'ongoing') failures.push(`${tag}: outcome ${st.outcome}`);
      if (c.foe === 'dune_wyrm' && !st.boss?.shown) failures.push(`${tag}: no boss bar for the wyrm`);
      const hud = await page.evaluate(() => window.__p0.hudWave?.() ?? '');
      const file = `${OUT}/${tag}-battle.jpg`;
      await page.screenshot({ path: file, type: 'jpeg', quality: phone ? 72 : 66, timeout: 90_000 });
      results.push({ tag: `${tag}-battle`, file, bytes: statSync(file).size, battle, state: st, hud });
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
const bytes = results.reduce((n, r) => n + r.bytes, 0);
if (bytes >= 6 * 1024 * 1024) failures.push(`shots total ${bytes} bytes (budget 6 MB)`);
writeFileSync(`${OUT}/qa.json`, JSON.stringify({ results, failures, bytes }, null, 2) + '\n');
console.log(JSON.stringify({ shots: results.length, bytes, failures }, null, 1));
process.exitCode = failures.length ? 1 : 0;
