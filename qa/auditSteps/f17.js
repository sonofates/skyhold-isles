// Fix check #17: title → Settings → Türkçe: no ghost sheet during the reload; params stripped.
await S.open({ w: 1280, h: 800, url: null });
await S.ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
await S.page.goto(`${S.BASE}/2d.html?lang=en`);
await S.page.waitForFunction(() => window.__title?.state?.().phase === 'tap', null, { timeout: 90000 });
await S.sleep(500);
await S.page.mouse.click(640, 400);
await S.sleep(800);
await S.page.click('[data-testid="title2d-settings"]', { force: true });
await S.sleep(1200);
await S.page.click('[data-testid="set2d-lang-tr"]', { force: true });
const r = { frames: [] };
for (let i = 0; i < 8; i++) {
  await S.sleep(400);
  await S.shot(`f17-lang-${i}`);
  r.frames.push(await S.page.evaluate(() => ({ url: location.search, sheets: [...document.querySelectorAll('.pu-overlay')].map((o) => `${o.className} op=${getComputedStyle(o).opacity}`), boot: !!document.getElementById('boot') })).catch((e) => String(e)));
}
await S.sleep(2000);
r.after = await S.page.evaluate(() => location.search);
return r;
