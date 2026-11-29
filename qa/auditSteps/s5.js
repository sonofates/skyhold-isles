await S.sleep(1500);
await S.shot('c06-settings-tr-after-reload-1280');
const a = await S.audit();
await S.page.click('[data-testid="settings2d-close"]', { force: true });
await S.sleep(1200);
await S.shot('c07-title-tr-after-close-1280');
return { audit: a, title: await S.page.evaluate(() => window.__title?.state?.()), url: S.page.url(), buttons: await S.buttons() };
