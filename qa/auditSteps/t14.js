const r = {};
const notch = () => S.ctx.addInitScript(() => {
  const st = document.createElement('style');
  st.textContent = ':root, .pu { --safe-t: 0px !important; --safe-r: 59px !important; --safe-b: 21px !important; --safe-l: 59px !important; }';
  const add = () => { if (!document.documentElement) return false; document.documentElement.appendChild(st); return true; };
  if (!add()) { const mo = new MutationObserver(() => add() && mo.disconnect()); mo.observe(document, { childList: true, subtree: true }); }
});
const cases = [['n-p844-map', 844, 390, '?lang=en', true], ['n-p844-hud', 844, 390, '?level=i02&lang=en', true], ['n-p844-brief', 844, 390, '?screen=brief&island=5&lang=en', true], ['n-p844-market', 844, 390, '?screen=market&lang=en', true], ['p667-hud', 667, 375, '?level=i02&lang=en', false], ['p667-map', 667, 375, '?lang=en', false], ['p667-brief', 667, 375, '?screen=brief&island=5&pick=endless&lang=en', false]];
for (const [name, w, h, url, n] of cases) {
  await S.open({ w, h, dpr: 2, touch: true, lang: 'en', save: S.mk('i36'), url: null });
  if (n) await notch();
  await S.page.goto(`${S.BASE}/2d.html${url}`);
  await S.page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 60000 });
  if (url.includes('level=')) {
    await S.page.waitForFunction(() => window.__p0?.state, null, { timeout: 90000 });
    await S.page.evaluate(() => { const p = window.__p0; p.replay.cmd({ k: 'wave' }); p.replay.step(80); });
  }
  await S.sleep(2000);
  await S.shot(`sa-${name}`);
  // anything interactive inside the 59px side insets?
  r[name] = await S.page.evaluate((nn) => {
    if (!nn) return null;
    const W = innerWidth;
    return [...document.querySelectorAll('button, [role="button"]')].filter((e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 2 && cs.visibility !== 'hidden' && cs.display !== 'none' && (b.left < 59 || b.right > W - 59) && b.right > 0 && b.left < W; }).map((e) => `${e.getAttribute('data-testid') ?? e.textContent.trim().slice(0, 15)}@${Math.round(e.getBoundingClientRect().left)}-${Math.round(e.getBoundingClientRect().right)}`);
  }, n);
  r[name + '-insets'] = await S.page.evaluate(() => window.__p0?.state?.()?.insets ?? null).catch(() => null);
}
return r;
