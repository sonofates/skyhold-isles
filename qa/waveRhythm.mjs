// Selected rhythm previews only. One Chromium, serial pages, own preview port via withPreview.py.
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.argv.find(a => a.startsWith('--base='))?.slice(7) ?? 'http://127.0.0.1:4486';
const out = 'docs/sky6/shots/codex-waves';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const results = [];
const failures = [];
try {
  for (const [id, kind, lang, width, height] of [
    ['i05', 'breather', 'en', 1366, 768],
    ['i05', 'captain', 'tr', 1366, 768],
    ['i45', 'air', 'tr', 844, 390],
    ['i45', 'finale', 'en', 844, 390],
  ]) {
    const phone = width < 900;
    const tag = `${id}-${kind}-${lang}-${width}x${height}`;
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' });
    await context.addInitScript(() => localStorage.setItem('skyhold2d_coach_v1', 'done'));
    const page = await context.newPage();
    page.on('pageerror', error => failures.push(`${tag}: ${error.message}`));
    await page.goto(`${base}/2d.html?level=${id}&lang=${lang}&desktop=${phone ? 0 : 1}&quality=low`);
    await page.waitForFunction(() => window.__p0?.replay && !document.getElementById('boot'), null, { timeout: 90_000 });
    await page.evaluate(kind => {
      window.__p0.replay.probe(world => {
        const index = world.level.waves.findIndex(w => w.rhythm?.kind === kind && (kind === 'finale' || w.rhythm.extra));
        if (index < 0) throw new Error(`Missing rhythm ${kind}`);
        world.waveSystem.currentWaveIndex = index - 1;
        world.waveSystem.state = 'betweenWaves';
        world.waveSystem.interWaveTimer = 12;
        window.__rhythm = { kind, index, total: world.level.waves.length, preview: world.waveSystem.getNextWavePreview() };
        window.__p0.replay.probe(null);
      });
      window.__p0.replay.step(1);
    }, kind);
    await page.waitForFunction(() => {
      const title = document.querySelector('[data-testid="wave2d-card"] .pu-wave-head')?.textContent;
      if (Number(title?.match(/\d+/)?.[0]) !== window.__rhythm.preview.waveOneBased) return false;
      window.__p0.freeze(true);
      return true;
    });
    await page.waitForTimeout(500);
    const card = page.locator('[data-testid="wave2d-card"]');
    await card.waitFor({ state: 'visible' });
    const box = await card.boundingBox();
    const text = await card.innerText();
    const title = await card.locator('.pu-wave-head').textContent();
    const titleFits = await card.locator('.pu-wave-head').evaluate(el =>
      el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1);
    const opacity = await card.evaluate(el => Number(getComputedStyle(el).opacity));
    const data = await page.evaluate(() => window.__rhythm);
    const environment = await page.evaluate(() => ({
      quality: window.__p0.state().quality,
      reducedMotion: document.documentElement.classList.contains('pu-reduce-motion'),
    }));
    if (environment.quality !== 'low' || !environment.reducedMotion) failures.push(`${tag}: quality/motion settings not applied`);
    if (!box || box.x < 0 || box.y < 0 || box.x + box.width > width + 1 || box.y + box.height > height + 1) failures.push(`${tag}: card outside viewport`);
    if (text.includes('wave.rhythm.') || !text.trim()) failures.push(`${tag}: untranslated or empty text`);
    if (!phone && !titleFits) failures.push(`${tag}: rhythm title is clipped`);
    if (opacity < 0.99) failures.push(`${tag}: preview is still fading`);
    if (data.preview.rhythm !== kind) failures.push(`${tag}: preview rhythm mismatch`);
    const expectedTitle = { breather: 'Resupply', captain: 'Seçkin yüzbaşı', air: 'Hava akını' }[kind];
    if (expectedTitle && !title.includes(expectedTitle)) failures.push(`${tag}: missing localized rhythm title`);
    if (kind === 'finale' && data.preview.waveOneBased !== data.total) failures.push(`${tag}: not the finale`);
    await page.evaluate(() => window.__p0.freeze(true));
    await page.screenshot({ path: `${out}/${tag}.jpg`, type: 'jpeg', quality: 80 });
    results.push({ tag, ...data, text, title, box, environment, titleFits, opacity, bytes: statSync(`${out}/${tag}.jpg`).size });
    await context.close();
  }
} finally {
  await browser.close();
}
if (results.reduce((n, shot) => n + shot.bytes, 0) >= 8 * 1024 * 1024) failures.push('Screenshots exceed 8 MB budget');
writeFileSync('docs/sky6/wave-preview-qa.json', JSON.stringify({ results, failures }, null, 2) + '\n');
console.log(JSON.stringify({ previews: results.length, failures }));
process.exitCode = failures.length ? 1 : 0;
