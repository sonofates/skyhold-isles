await S.page.click('[data-testid="title2d-new"]', { force: true });
await S.sleep(2500);
await S.shot('c08-after-setsail-tr-1280');
const r1 = { url: S.page.url(), buttons: await S.buttons(), text: await S.text() };
await S.sleep(3000);
await S.shot('c09-after-setsail-tr-1280-b');
r1.url2 = S.page.url();
r1.audit = await S.audit();
return r1;
