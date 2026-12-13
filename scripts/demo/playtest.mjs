import { chromium } from 'playwright';
import { log } from 'node:console';
import assert from 'node:assert/strict';
import process from 'node:process';
const base = process.env.DEMO_URL || 'http://127.0.0.1:8140';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const issues = new Set();
try {
  for (const [width, height] of [
    [1100, 650],
    [390, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 600,
      hasTouch: width < 600,
      locale: width < 600 ? 'tr-TR' : 'en-US',
    });
    page.on('pageerror', (e) => issues.add(e.stack?.slice(0, 370) || e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') issues.add(m.text().slice(0, 220));
    });
    page.on('response', (r) => {
      if (r.status() >= 400) issues.add(r.status() + ' ' + r.url());
    });
    await page.goto(base + '/2d.html', { waitUntil: 'networkidle' });
    assert.equal(await page.locator('nav a').count(), 10);
    await page.screenshot({ path: 'qa-out/menu' + width + '.jpg' });
    for (const i of width < 600 ? [0] : process.env.ALL ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : [9]) {
      await page.locator('nav a').nth(i).click();
      await page.waitForSelector('#stage[data-ready]', { timeout: 20000 });
      await page.waitForTimeout(600);
      log(page.url(), (await page.locator('body').innerText()).slice(-150));
      await page.screenshot({ path: 'qa-out/play' + width + '.jpg' });
      await page.goto(base + '/2d.html');
    }
    await page.goto(base + '/2d.html?level=i10');
    await page.waitForSelector('#stage button');
    assert.equal(await page.locator('canvas').count(), 0);
    await page.close();
  }
} finally {
  await browser.close();
  log([...issues].slice(0, 15));
}
assert.equal(issues.size, 0);
