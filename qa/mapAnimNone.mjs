// Run against vite preview: an island without an Omni descriptor must load a battle with
// motion enabled on High and make zero requests for living-map media (and log no errors).
// Usage: python3 qa/withPreview.py --port=N node qa/mapAnimNone.mjs --island=i43
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const base = arg('base', 'http://127.0.0.1:4173');
const island = arg('island', 'i43');
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const results = [];
try {
  for (const v of [{ width: 2000, height: 991, dpr: 1 }, { width: 844, height: 390, dpr: 2, phone: true }]) {
    const ctx = await browser.newContext({
      viewport: { width: v.width, height: v.height }, deviceScaleFactor: v.dpr,
      isMobile: !!v.phone, hasTouch: !!v.phone, reducedMotion: 'no-preference',
    });
    const page = await ctx.newPage();
    const errors = [], requests = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request', req => { if (req.url().includes('/art2d/ambient/')) requests.push(req.url().split('/').pop()); });
    await page.addInitScript(() => {
      localStorage.setItem('skyhold2d_coach_v1', 'done');
      localStorage.setItem('skyhold_isles_settings_v1', JSON.stringify({ graphics: { reducedMotion: false } }));
    });
    await page.goto(`${base}/2d.html?level=${island}&quality=high&hero=none&lang=en`);
    await page.waitForFunction(() => !!window.__p0?.state, undefined, { timeout: 90000 });
    await page.waitForTimeout(4000);
    const s = await page.evaluate(() => {
      const st = window.__p0.state();
      return { quality: st.quality, map: st.mapInfo.texelScale, videos: document.querySelectorAll('video').length };
    });
    const row = { island, ...v, ...s, omniRequests: requests, errors };
    results.push(row);
    console.log(JSON.stringify(row));
    await ctx.close();
    assert.equal(s.quality, 'high');
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
  }
} finally { await browser.close(); }
