await S.page.click('[data-testid="title2d-settings"]', { force: true });
await S.sleep(1500);
await S.shot('c03-title-settings-1280');
const out = { url: S.page.url(), buttons: await S.buttons(), audit: await S.audit(), text: await S.text() };
return out;
