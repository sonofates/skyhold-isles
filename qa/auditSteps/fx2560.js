// Sweep follow-up: at 2560x1440 on a fresh save the briefing's Play plank was flagged "cut by
// .pu-sheet-body". Measures Play / the actions row against the scroll box over a few frames.
await S.open({ w: 2560, h: 1440, dpr: 1, touch: false, lang: 'en', save: null, url: '?screen=brief&island=0&lang=en' });
await S.page.waitForSelector('[data-testid="brief2d-play"]', { timeout: 60000 });
const samples = [];
for (let i = 0; i < 6; i++) {
  await S.sleep(400);
  samples.push(
    await S.page.evaluate(() => {
      const p = document.querySelector('[data-testid="brief2d-play"]').getBoundingClientRect();
      const b = document.querySelector('.pu-brief .pu-sheet-body') ?? document.querySelector('.pu-sheet-body');
      const q = b.getBoundingClientRect();
      const y1 = q.top + b.clientTop + b.clientHeight;
      return { playBottom: +p.bottom.toFixed(1), bodyInnerBottom: +y1.toFixed(1), over: +(p.bottom - y1).toFixed(1), scrollH: b.scrollHeight, clientH: b.clientHeight, overflowY: getComputedStyle(b).overflowY };
    }),
  );
}
await S.shot('fx-brief-fresh-d2560');
return samples;
