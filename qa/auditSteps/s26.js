const r = {};
const end = await S.page.evaluate(() => window.__p0.state().end);
const b = end.buttons.find((x) => x.action === 'retry');
await S.page.mouse.click(b.x, b.y);
await S.sleep(1500);
await S.shot('c46-after-retry-click-tr-1280');
r.confirm = (await S.text()).slice(0, 300);
await S.page.waitForFunction(() => window.__p0?.state?.()?.outcome === 'ongoing' && window.__p0.state().wave === 0, null, { timeout: 60000 }).catch((e) => (r.waitErr = String(e).slice(0, 100)));
await S.sleep(2500);
const skip = await S.page.$('[data-testid="story2d-skip"]');
r.storyAgain = !!skip;
if (skip) { await skip.click({ force: true }); await S.sleep(1200); }
await S.shot('c47-retry-start-tr-1280');
r.cs = await S.cs();
r.url = S.page.url();
r.items = await S.page.evaluate(() => [...document.querySelectorAll('[data-testid^="item2d-"]')].map((e) => `${e.getAttribute('data-testid')}:${e.innerText.replace(/\s+/g, ' ')}:${e.className}`));
return r;
