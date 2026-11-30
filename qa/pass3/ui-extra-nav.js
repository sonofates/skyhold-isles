// Run through ui-browser.mjs after a production build; one page, real controller routing.
const out = {};
const check = (ok, message) => { if (!ok) throw Error(message); };
const attachPad = async () => {
  await S.page.evaluate(() => {
    window.__uiPad = -1;
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => [{ connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === window.__uiPad, value: i === window.__uiPad ? 1 : 0 })) }],
    });
    window.dispatchEvent(new Event('gamepadconnected'));
  });
};
const padPress = async (button) => {
  await S.page.evaluate((i) => window.__uiPad = i, button);
  await S.sleep(180);
  await S.page.evaluate(() => window.__uiPad = -1);
  await S.sleep(180);
};
out.tabs = [];
for (const screen of ['logbook', 'heroes', 'herosel']) {
  await S.open({ w: 1280, h: 800, lang: 'en', save: S.uiSeed(1), url: `?screen=${screen}&lang=en` });
  await S.page.waitForSelector('.pu-overlay:not(.closing) [role="tablist"]');
  await S.sleep(500);
  await attachPad();
  const activeTab = () => S.page.locator('.pu-overlay:not(.closing) [role="tablist"] [aria-selected="true"]');
  const before = await activeTab().getAttribute('data-testid');
  await activeTab().focus();
  await padPress(5);
  const after = await activeTab().getAttribute('data-testid');
  const focused = await S.page.evaluate(() => document.activeElement?.dataset.testid);
  check(before !== after, `${screen}: RB must switch tabs`);
  check(focused === after, `${screen}: focus must follow the new tab`);
  await padPress(0);
  check(await activeTab().getAttribute('data-testid') === after, `${screen}: A must not return to the old tab`);
  await padPress(4);
  check(await activeTab().getAttribute('data-testid') === before, `${screen}: LB returns to the previous tab`);
  check(await S.page.evaluate(() => document.activeElement?.dataset.testid) === before, `${screen}: focus must follow LB`);
  out.tabs.push({ screen, before, after, focused });
  if (screen === 'logbook') await S.shot('controller-logbook-tab-focus');
}

// Existing save → Settings language reload → reset → title must now offer Play, without the old tally.
await S.open({ w: 1280, h: 800, lang: 'en', save: S.uiSeed(1), url: '?title=1&titlemenu=1&lang=en' });
await S.page.waitForSelector('[data-testid="title2d-continue"]', { timeout: 60000 });
await S.sleep(500);
await S.page.locator('[data-testid="title2d-settings"]').click();
await S.page.locator('[data-testid="set2d-lang-tr"]').click();
await S.page.waitForLoadState('domcontentloaded');
await S.page.waitForSelector('[data-testid="settings2d-close"]', { timeout: 60000 });
await S.sleep(500);
const reset = S.page.locator('[data-testid="set2d-reset"]');
await reset.click();
await reset.click();
await S.page.keyboard.press('Escape');
await S.sleep(350);
out.titleAfterReset = await S.page.locator('[data-testid="title2d-menu"]').innerText();
check(await S.page.locator('[data-testid="title2d-continue"]').count() === 0, 'Reset after language reload must remove Continue');
check(await S.page.locator('.pu-title-note').count() === 0, 'Reset after language reload must remove the old progress tally');
check(await S.page.evaluate(() => document.activeElement?.dataset.testid) === 'title2d-settings', 'Reset must return focus to Settings');
await S.shot('title-language-reset-tr');

await S.open({ w: 844, h: 390, dpr: 3, touch: true, lang: 'tr', save: S.uiSeed(1.3), url: '?screen=endcredits&at=0.5&lang=tr' });
await S.page.waitForSelector('[data-testid="roll2d-skip"]');
await S.sleep(600);
await attachPad();
await padPress(1);
await S.page.waitForSelector('[data-testid="roll2d"]', { state: 'detached' });
out.controllerCreditsBack = true;
return out;
