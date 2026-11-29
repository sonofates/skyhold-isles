// Fix check #4 (+ #21 workshop dot): 667x375 / 844x390 at 130 % — every top-bar button on screen,
// difficulty badge clear of the "Wave n/N" lettering.
const out = {};
const keys = { skyhold_isles_graphics_v1: JSON.stringify({ uiScale: 1.3 }) };
for (const v of [{ k: 'p667', w: 667, h: 375 }, { k: 'p844', w: 844, h: 390 }]) {
  await S.open({ w: v.w, h: v.h, dpr: 2, touch: true, lang: 'en', save: S.mk('i31', {}, keys), url: '?lang=en' });
  await S.page.waitForSelector('[data-testid="worldmap2d"]', { timeout: 60000 });
  await S.sleep(1500);
  await S.shot(`f04-map-130-${v.k}`);
  out[`map-${v.k}`] = await S.page.evaluate(() =>
    [...document.querySelectorAll('.pu-topbar-right > *')].map((e) => {
      const r = e.getBoundingClientRect();
      return `${e.getAttribute('data-testid') ?? e.className} x${Math.round(r.left)}-${Math.round(r.right)} ${r.right <= innerWidth ? 'ok' : 'OFF'}`;
    }),
  );
  out[`tight-${v.k}`] = await S.page.evaluate(() => document.querySelector('.pu-topbar-right')?.className);
  await S.open({ w: v.w, h: v.h, dpr: 2, touch: true, lang: 'en', save: S.mk('i31', {}, keys), url: '?level=i02&lang=en' });
  await S.battle();
  await S.shot(`f04-hud-130-${v.k}`);
  out[`hud-${v.k}`] = await S.page.evaluate(() => {
    const b = document.querySelector('.pu-diff-badge, [data-testid="diff2d-badge"]');
    const br = b?.getBoundingClientRect();
    const wt = window.__p0.state().hudRects?.waveText ?? null;
    return { badge: br ? [Math.round(br.top), Math.round(br.bottom), Math.round(br.left), Math.round(br.right)] : null, waveText: wt, hudCheck: window.__p0.hudCheck?.() ?? null };
  });
}
return out;
