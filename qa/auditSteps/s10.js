await S.page.mouse.click(1066, 270);
await S.sleep(1200);
await S.shot('c15-ring-open-tr-1280');
const r = { cs: await S.cs(), ring: await S.page.evaluate(() => { const g = window.__p0.state().ring; return { mode: g.mode, plot: g.plot, tokens: g.tokens, tooltip: g.layout.tooltip }; }), coach: await S.page.evaluate(() => document.querySelector('.pu-coach, [data-testid^="coach2d"]')?.closest('div')?.innerText ?? null) };
return r;
