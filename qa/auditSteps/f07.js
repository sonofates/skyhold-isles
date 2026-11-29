// Fix check #7: briefing at 667x375 (100 %) — body height vs content, loadout row, modes reachable.
const save = S.mk('i31', { market: { crystals: 120, inventory: { emberPot: 3, frostLantern: 2, skyPurse: 2 }, loadout: ['emberPot', 'frostLantern', 'skyPurse'] } });
const out = {};
for (const v of [{ k: 'p667', w: 667, h: 375 }, { k: 'p844', w: 844, h: 390 }, { k: 'p667-130', w: 667, h: 375, ui: 130 }]) {
  const keys = v.ui ? { skyhold_isles_graphics_v1: JSON.stringify({ uiScale: v.ui / 100 }) } : {};
  await S.open({ w: v.w, h: v.h, dpr: 2, touch: true, lang: 'en', save: { ...save, ...keys }, url: '?screen=brief&island=5&lang=en' });
  await S.page.waitForSelector('[data-testid="brief2d-belt-slot-0"]', { timeout: 60000 });
  await S.sleep(1200);
  await S.shot(`f07-brief-${v.k}`);
  out[v.k] = await S.page.evaluate(() => {
    const b = document.querySelector('.pu-brief .pu-sheet-body');
    const r = (sel) => {
      const e = document.querySelector(sel);
      if (!e) return null;
      const x = e.getBoundingClientRect();
      return [Math.round(x.top), Math.round(x.bottom)];
    };
    return { bodyH: b.clientHeight, scrollH: b.scrollHeight, body: r('.pu-brief .pu-sheet-body'), scroller: r('.pu-brief-body'), scrollerCls: document.querySelector('.pu-brief-body').className, more: r('[data-testid="brief2d-more"]'), loadout: r('.pu-loadout'), modes: r('[data-testid="brief2d-modes"]'), play: r('[data-testid="brief2d-play"]'), cls: b.className };
  });
  out[v.k].audit = (await S.audit()).map((p) => `${p.kind} ${p.text} ${p.detail}`).slice(0, 6);
}
return out;
