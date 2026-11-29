const r = {};
await S.open({ w: 844, h: 390, dpr: 3, touch: true, lang: 'en', save: S.mk('i36'), url: '?level=i02&lang=en' });
await S.page.waitForFunction(() => window.__p0?.state, null, { timeout: 90000 });
await S.sleep(2000);
const tap = (x, y) => S.page.touchscreen.tap(x, y);
// find a plot that's on screen and not under HUD
const plots = await S.page.evaluate(() => { const out = []; for (let i = 0; i < 30; i++) { try { const p = window.__p0.plotScreen(i); if (p) out.push({ i, x: Math.round(p.x), y: Math.round(p.y) }); } catch { break; } } return out; });
const pl = plots.find((p) => p.x > 150 && p.x < 650 && p.y > 90 && p.y < 280) ?? plots[0];
r.plot = pl;
await tap(pl.x, pl.y);
await S.sleep(900);
await S.shot('t01-ring-p844');
const ring = await S.page.evaluate(() => { const g = window.__p0.state().ring; return { open: g.open, tokens: g.tokens, r: g.layout.tokenR, tip: g.layout.tooltip, compare: g.compare }; });
r.ring = { open: ring.open, n: ring.tokens.length, tokenR: ring.r };
if (ring.open) {
  const t = ring.tokens[0];
  await tap(t.x, t.y);
  await S.sleep(700);
  await S.shot('t02-ring-tip-p844');
  r.tipAfter1 = await S.page.evaluate(() => window.__p0.state().ring.layout.tooltip);
  await tap(t.x, t.y);
  await S.sleep(900);
}
r.afterBuild = await S.page.evaluate(() => window.__p0.state().towers.map((t) => `${t.type}@${t.plot}`));
// tap the tower to open its ring: try the plot point then slightly above
await tap(pl.x, pl.y - 20);
await S.sleep(900);
await S.shot('t03-tower-ring-p844');
const tr = await S.page.evaluate(() => { const g = window.__p0.state().ring; return { open: g.open, mode: g.mode, tokens: g.tokens, r: g.layout.tokenR }; });
r.towerRing = { open: tr.open, mode: tr.mode, n: tr.tokens.length, tokenR: tr.r, tokens: tr.tokens.map((t) => [Math.round(t.x), Math.round(t.y)]) };
return r;
