const r = {};
const tapSel = async (sel) => { const b = await (await S.page.$(sel)).boundingBox(); await S.page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
await tapSel('[data-testid="chapter2d-next"]');
await S.sleep(2500);
await S.shot('p09-after-next-chapter-p844');
r.cards = await S.page.evaluate(() => [...document.querySelectorAll('[data-testid^="chapter2d-"]')].map((e) => e.getAttribute('data-testid')));
const go = await S.page.$('[data-testid="chapter2d-go"]');
if (go) { await tapSel('[data-testid="chapter2d-go"]'); await S.sleep(3500); }
await S.shot('p10-ch5-map-p844');
r.chapter = await S.page.evaluate(() => window.__map?.chapter?.());
r.btns = (await S.buttons()).filter((b) => b.id?.startsWith('map2d-chapter')).map((b) => `${b.id}:${b.w}x${b.h}${b.dis ? ':dis' : ''}`);
return r;
