const r = {};
for (const id of ['heroes', 'market', 'workshop', 'logbook', 'daily']) {
  await S.page.click(`[data-testid="map2d-${id}"]`, { force: true });
  await S.sleep(1800);
  await S.shot(`c41-${id}-tr-1280`);
  const audit = await S.audit();
  const btns = (await S.buttons()).filter((b) => !b.id?.startsWith('map2d-')).map((b) => `${b.id}:${b.t.slice(0, 30)}:${b.w}x${b.h}${b.dis ? ':dis' : ''}`);
  const text = (await S.page.evaluate(() => [...document.querySelectorAll('.pu-overlay, .pu-sheet, [role="dialog"]')].map((e) => e.innerText).join('\n---\n'))).slice(0, 1500);
  await S.page.keyboard.press('Escape');
  await S.sleep(900);
  const closed = await S.page.evaluate(() => !document.querySelector('.pu-overlay, .pu-sheet, [role="dialog"]'));
  r[id] = { audit, btns: btns.slice(0, 40), text, closedByEsc: closed };
  if (!closed) {
    await S.page.keyboard.press('Escape');
    await S.sleep(900);
  }
}
return r;
