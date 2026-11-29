const r = {};
await S.open({ w: 1280, h: 800, lang: 'en', save: S.mk('i05'), url: '?lang=en' });
await S.page.waitForSelector('[data-testid="worldmap2d"]', { timeout: 60000 });
await S.sleep(1500);
// keyboard-only: Tab / arrows / Enter on the map
const focusSeq = [];
for (let i = 0; i < 8; i++) {
  await S.page.keyboard.press('ArrowRight');
  await S.sleep(250);
  focusSeq.push(await S.page.evaluate(() => { const a = document.activeElement; return a ? (a.getAttribute('data-testid') ?? a.tagName) : null; }));
}
r.arrowFocus = focusSeq;
await S.shot('k01-map-keyboard-focus-1280');
await S.page.keyboard.press('Enter');
await S.sleep(1200);
r.afterEnter = await S.page.evaluate(() => ({ brief: !!document.querySelector('[data-testid="brief2d-play"]'), active: document.activeElement?.getAttribute('data-testid') }));
await S.shot('k02-map-enter-1280');
await S.page.keyboard.press('Escape');
await S.sleep(800);
r.afterEsc = await S.page.evaluate(() => ({ brief: !!document.querySelector('[data-testid="brief2d-play"]'), active: document.activeElement?.getAttribute('data-testid') }));
// Reset progress flow
await S.page.click('[data-testid="map2d-settings"]', { force: true });
await S.sleep(1000);
await S.page.click('[data-testid="set2d-reset"]', { force: true });
await S.sleep(900);
await S.shot('k03-reset-confirm-1280');
r.resetText = await S.page.evaluate(() => document.querySelector('.pu-confirm')?.innerText ?? null);
r.resetBtns = (await S.buttons()).filter((b) => /confirm/.test(b.id ?? '')).map((b) => `${b.id}:${b.t}`);
const yes = (await S.buttons()).find((b) => /confirm-.*yes/.test(b.id ?? ''));
if (yes) { await S.page.mouse.click(yes.x + yes.w / 2, yes.y + yes.h / 2); }
await S.sleep(4000);
await S.shot('k04-after-reset-1280');
r.afterReset = { url: S.page.url(), text: (await S.text()).slice(0, 300), unlocked: await S.page.evaluate(() => { try { return JSON.parse(localStorage.getItem('skyhold_isles_progress2d_v1'))?.progress?.unlockedLevelIndex ?? 'none'; } catch { return 'err'; } }), crystals: await S.page.evaluate(() => document.querySelector('[data-testid="map2d-crystals"]')?.textContent) };
return r;
