await S.page.mouse.move(640, 500);
await S.page.mouse.click(1066, 250);
await S.sleep(900);
await S.shot('c20-tower-ring-tr-1280');
const ring = await S.page.evaluate(() => { const g = window.__p0.state().ring; return { mode: g.mode, plot: g.plot, tokens: g.tokens, compare: g.compare }; });
return { ring, cs: await S.cs(), canvas: await S.page.evaluate(() => window.__p0?.textAudit?.() ?? []) };
