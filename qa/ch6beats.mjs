// [sky6-ch6bal] Chapter 6 rhythm beats in the next-wave card: the Glasswing air raid on i50 and the
// captain on i54 (EN + TR, desktop + phone). Same capture as qa/waveRhythm.mjs: one Chromium, serial
// pages, the wave system parked just before the beat so the card previews it.
// Run: python3 qa/withPreview.py --port=4691 node qa/ch6beats.mjs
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

const base = process.argv.find((a) => a.startsWith('--base='))?.slice(7) ?? 'http://127.0.0.1:4691';
const out = 'docs/sky6/shots/sky6-ch6bal';
mkdirSync(out, { recursive: true });
const exe = existsSync(chromium.executablePath()) ? undefined : findCachedShell();
const browser = await chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const results = [];
const failures = [];
try {
  for (const [id, kind, lang, width, height, foe] of [
    ['i50', 'air', 'en', 1920, 1080, 'glasswing'],
    ['i54', 'captain', 'tr', 932, 430, null],
  ]) {
    const phone = width < 1000;
    const tag = `beat-${id}-${kind}-${lang}-${width}x${height}`;
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' });
    await context.addInitScript(() => {
      localStorage.setItem('skyhold2d_coach_v1', 'done');
      localStorage.setItem('skyhold2d_towerhint_v1', 'done');
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
    });
    const page = await context.newPage();
    page.on('pageerror', (error) => failures.push(`${tag}: ${error.message}`));
    await page.goto(`${base}/2d.html?level=${id}&lang=${lang}&desktop=${phone ? 0 : 1}&quality=low`);
    await page.waitForFunction(() => window.__p0?.replay && !document.getElementById('boot'), null, { timeout: 120_000 });
    await page.evaluate((k) => {
      window.__p0.replay.probe((world) => {
        const index = world.level.waves.findIndex((w) => w.rhythm?.kind === k && w.rhythm.extra);
        if (index < 0) throw new Error(`Missing rhythm ${k}`);
        world.waveSystem.currentWaveIndex = index - 1;
        world.waveSystem.state = 'betweenWaves';
        world.waveSystem.interWaveTimer = 12;
        window.__beat = { kind: k, index, total: world.level.waves.length, preview: world.waveSystem.getNextWavePreview(), groups: world.level.waves[index].groups };
        window.__p0.replay.probe(null);
      });
      window.__p0.replay.step(1);
    }, kind);
    await page.waitForFunction(() => {
      const title = document.querySelector('[data-testid="wave2d-card"] .pu-wave-head')?.textContent;
      const shown = window.__p0.waveCard()?.shown;
      if (!shown) return false;
      if (title && Number(title.match(/\d+/)?.[0]) !== window.__beat.preview.waveOneBased) return false;
      window.__p0.freeze(true);
      return true;
    }, null, { timeout: 30_000 });
    await page.waitForTimeout(500);
    const card = page.locator('[data-testid="wave2d-card"]');
    const box = await card.boundingBox();
    const text = await card.innerText();
    const data = await page.evaluate(() => window.__beat);
    if (!box || box.x < 0 || box.y < 0 || box.x + box.width > width + 1 || box.y + box.height > height + 1) failures.push(`${tag}: card outside viewport`);
    if (text.includes('wave.rhythm.') || !text.trim()) failures.push(`${tag}: untranslated or empty text`);
    if (data.preview.rhythm !== kind) failures.push(`${tag}: preview rhythm ${data.preview.rhythm}`);
    if (foe && !data.preview.items.some((i) => i.enemyType === foe)) failures.push(`${tag}: beat lacks ${foe}`);
    if (kind === 'captain' && !data.preview.items.some((i) => (i.eliteCount ?? 0) > 0)) failures.push(`${tag}: captain is not elite`);
    const file = `${out}/${tag}.jpg`;
    await page.screenshot({ path: file, type: 'jpeg', quality: phone ? 74 : 66 });
    results.push({ tag, text, wave: data.preview.waveOneBased, total: data.total, groups: data.groups, bytes: statSync(file).size });
    await context.close();
  }
} finally {
  await browser.close();
}
writeFileSync(`${out}/beats-qa.json`, JSON.stringify({ results, failures }, null, 2) + '\n');
console.log(JSON.stringify({ beats: results.length, failures, texts: results.map((r) => r.text.replace(/\n/g, ' | ')) }, null, 1));
process.exitCode = failures.length ? 1 : 0;
