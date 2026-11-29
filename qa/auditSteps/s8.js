await S.page.click('[data-testid="brief2d-play"]', { force: true });
const t0 = Date.now();
await S.sleep(3000);
await S.shot('c11-after-play-3s-tr-1280');
await S.page.waitForFunction(() => window.__p0?.state || document.querySelector('.pu-story'), null, { timeout: 60000 }).catch(() => undefined);
const ms = Date.now() - t0;
await S.sleep(1500);
await S.shot('c12-after-play-tr-1280');
return { ms, url: S.page.url(), story: !!(await S.page.$('.pu-story')), buttons: (await S.buttons()).slice(0, 30), audit: await S.audit(), text: await S.text(), st: await S.state() };
