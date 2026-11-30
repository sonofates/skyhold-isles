// Regression: unavailable WebGL must stop at a readable boot error, never an unsupported Canvas run.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const base = process.argv.find(a => a.startsWith('--base='))?.slice(7) ?? 'http://127.0.0.1:4482';
const browser = await chromium.launch({ args: ['--disable-webgl', '--disable-webgl2'] });
const result = { cases: [], errors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  page.on('pageerror', e => result.errors.push(e.message));
  for (const lang of ['en', 'tr']) {
    await page.goto(`${base}/2d.html?level=l1c&lang=${lang}`);
    await page.waitForFunction(() => document.getElementById('boot')?.textContent.includes('WebGL'), null, { timeout: 60000 });
    result.cases.push(await page.evaluate(lang => ({ lang, text: document.getElementById('boot').textContent, canvas: !!document.querySelector('#stage canvas'), game: !!window.__p0 }), lang));
    await page.screenshot({ path: `docs/pass3/shots/flow/boot-no-webgl-${lang}.jpg`, type: 'jpeg', quality: 65 });
  }
} finally { await browser.close(); }
writeFileSync('docs/pass3/results/flow/boot-failure.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result));
if (result.errors.length || result.cases.some(c => c.canvas || c.game || !c.text.includes('WebGL'))) process.exitCode = 1;
