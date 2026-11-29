const r = {};
r.info = await S.page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), disp: cs.display, vis: cs.visibility }; };
  const scrollers = [...document.querySelectorAll('.pu-brief *')].filter((e) => { const cs = getComputedStyle(e); return /(auto|scroll)/.test(cs.overflowY + cs.overflowX) && (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2); }).map((e) => ({ cls: String(e.className).slice(0, 60), sh: e.scrollHeight, ch: e.clientHeight, sw: e.scrollWidth, cw: e.clientWidth }));
  return { endless: box(q('[data-testid="brief2d-endless"]')), modes: box(q('.pu-brief-modes')), belt0: box(q('[data-testid="brief2d-belt-slot-0"]')), hero: box(q('[data-testid="brief2d-hero-change"]')), sheet: box(q('.pu-brief')), scrollers, testids: [...document.querySelectorAll('.pu-brief [data-testid]')].map((e) => e.getAttribute('data-testid')).slice(0, 40) };
});
return r;
