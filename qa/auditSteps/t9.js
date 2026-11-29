await S.sleep(9000);
await S.shot('e06-credits-roll-names-to-come-1280');
await S.page.keyboard.press('Escape');
await S.sleep(3500);
await S.shot('e07-after-roll-1280');
const r = { url: S.page.url(), text: (await S.text()).slice(0, 600), cards: await S.page.evaluate(() => [...document.querySelectorAll('[data-testid^="campaign2d"], [data-testid^="chapter2d"]')].map((e) => e.getAttribute('data-testid'))) };
return r;
