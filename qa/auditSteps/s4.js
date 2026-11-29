const r = {};
for (const tab of ['audio', 'graphics', 'controls']) {
  await S.page.click(`[data-testid="set2d-tab-${tab}"]`, { force: true });
  await S.sleep(700);
  await S.shot(`c04-settings-${tab}-1280`);
  r[tab] = { audit: await S.audit(), text: (await S.page.evaluate(() => document.querySelector('.pu-sheet, .pu-overlay')?.innerText ?? '')).slice(0, 1500) };
}
// Is the title menu behind the settings sheet clickable? (hit-test the Set sail centre)
r.hitBehind = await S.page.evaluate(() => {
  const e = document.elementFromPoint(640, 660);
  return e ? `${e.tagName}.${e.className}` : null;
});
// switch language to Turkish live
await S.page.click('[data-testid="set2d-tab-general"]', { force: true });
await S.sleep(400);
await S.page.click('[data-testid="set2d-lang-tr"]', { force: true });
await S.sleep(2500);
r.urlAfterLang = S.page.url();
await S.shot('c05-settings-lang-tr-1280');
r.textTr = await S.text();
return r;
