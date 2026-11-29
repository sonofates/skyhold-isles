// Fix check #3: web phone portrait → "Turn your phone" card (map + battle; battle pauses), turning
// to landscape hides it; tablet portrait keeps its layout.
const out = {};
for (const lang of ['en', 'tr']) {
  await S.open({ w: 390, h: 844, dpr: 2, touch: true, lang, save: S.mk('i31'), url: `?lang=${lang}` });
  await S.page.waitForSelector('[data-testid="worldmap2d"]', { timeout: 60000 });
  await S.sleep(1500);
  await S.shot(`f03-rotate-map-p390-${lang}`);
  out[`map-${lang}`] = await S.page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="rotate2d"]')).display);
}
await S.page.setViewportSize({ width: 844, height: 390 });
await S.sleep(800);
out.mapLandscape = await S.page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="rotate2d"]')).display);
await S.open({ w: 844, h: 390, dpr: 2, touch: true, lang: 'en', save: S.mk('i31'), url: '?level=i02&lang=en' });
await S.battle();
await S.page.evaluate(() => window.__p0.setGold?.(500));
out.battleBefore = await S.page.evaluate(() => ({ paused: window.__p0.state().paused, rot: getComputedStyle(document.querySelector('[data-testid="rotate2d"]')).display }));
await S.page.setViewportSize({ width: 390, height: 844 });
await S.sleep(1200);
await S.shot('f03-rotate-battle-p390');
out.battlePortrait = await S.page.evaluate(() => ({ paused: window.__p0.state().paused, rot: getComputedStyle(document.querySelector('[data-testid="rotate2d"]')).display }));
await S.page.setViewportSize({ width: 844, height: 390 });
await S.sleep(1200);
await S.shot('f03-rotate-battle-back-p844');
out.battleBack = await S.page.evaluate(() => ({ paused: window.__p0.state().paused, rot: getComputedStyle(document.querySelector('[data-testid="rotate2d"]')).display }));
await S.open({ w: 768, h: 1024, dpr: 2, touch: true, lang: 'en', save: S.mk('i31'), url: '?lang=en' });
await S.page.waitForSelector('[data-testid="worldmap2d"]', { timeout: 60000 });
await S.sleep(800);
out.tabletPortrait = await S.page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="rotate2d"]')).display);
return out;
