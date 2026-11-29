// #7: tap the "more" chevron at 667x375 → the modes scroll into view; then a no-modes island (i01).
await S.open({ w: 667, h: 375, dpr: 2, touch: true, lang: 'tr', save: S.mk('i31'), url: '?screen=brief&island=5&lang=tr' });
await S.page.waitForSelector('[data-testid="brief2d-more"]', { timeout: 60000 });
await S.sleep(1200);
await S.page.click('[data-testid="brief2d-more"]', { force: true });
await S.sleep(900);
await S.shot('f07-brief-p667-tr-after-more');
const after = await S.page.evaluate(() => ({ top: document.querySelector('.pu-brief-body').scrollTop, cls: document.querySelector('.pu-brief-body').className }));
await S.open({ w: 667, h: 375, dpr: 2, touch: true, lang: 'en', save: S.mk('i02'), url: '?screen=brief&island=1&lang=en' });
await S.page.waitForSelector('[data-testid="brief2d-play"]', { timeout: 60000 });
await S.sleep(1200);
await S.shot('f07-brief-p667-early');
return { after, early: (await S.audit()).map((p) => `${p.kind} ${p.text} ${p.detail}`) };
