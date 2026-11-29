await S.shot('c32-outro-tr-1280');
for (let i = 0; i < 4; i++) {
  const b = await S.page.$('[data-testid="story2d-next"]');
  if (!b) break;
  await b.click({ force: true });
  await S.sleep(1200);
}
await S.sleep(3500);
await S.shot('c33-endpanel-won-tr-1280');
return { text: await S.text(), buttons: await S.buttons(), audit: await S.audit(), canvas: await S.page.evaluate(() => window.__p0?.textAudit?.() ?? []), end: await S.page.evaluate(() => window.__p0.state().end) };
