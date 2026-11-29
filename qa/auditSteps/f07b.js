// #7 probe: why the 844x390 briefing scroller stops at its height.
await S.open({ w: 844, h: 390, dpr: 2, touch: true, lang: 'en', save: S.mk('i31'), url: '?screen=brief&island=5&lang=en' });
await S.page.waitForSelector('[data-testid="brief2d-play"]', { timeout: 60000 });
await S.sleep(1200);
return await S.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const box = (e) => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), sh: e.scrollHeight, ch: e.clientHeight, maxH: cs.maxHeight, flex: cs.flex, ov: cs.overflowY };
  };
  return { overlay: box(q('.pu-overlay')), sheet: box(q('.pu-brief')), sbody: box(q('.pu-brief .pu-sheet-body')), scroller: box(q('.pu-brief-body')), modes: box(q('.pu-modes')), main: box(q('.pu-brief-main')), actions: box(q('.pu-brief-actions')) };
});
