const r = {};
const tap = (x, y) => S.page.touchscreen.tap(x, y);
const gold0 = (await S.state()).gold;
// upgrade token (top)
await tap(201, 41);
await S.sleep(600);
await tap(201, 41);
await S.sleep(800);
r.afterUp = { gold: (await S.state()).gold, gold0, towers: (await S.state()).towers.map((t) => `${t.type}:L${t.level}`) };
// reopen and sell (right token)
await tap(201, 138);
await S.sleep(800);
const tk = await S.page.evaluate(() => window.__p0.state().ring.tokens);
r.tk = tk.map((t) => [Math.round(t.x), Math.round(t.y)]);
const sell = tk[2];
if (sell) {
  await tap(sell.x, sell.y);
  await S.sleep(600);
  await S.shot('t04-sell-confirm-p844');
  r.sellTip = await S.page.evaluate(() => window.__p0.state().ring.layout.tooltip);
  await tap(sell.x, sell.y);
  await S.sleep(900);
}
r.afterSell = { gold: (await S.state()).gold, towers: (await S.state()).towers.length };
await S.shot('t05-after-sell-p844');
// hero: tap hero, then tap road
const hv = await S.page.evaluate(() => window.__p0.state().heroView.screen);
await tap(hv.x, hv.y - 15);
await S.sleep(500);
r.heroSel = await S.page.evaluate(() => window.__p0.state().heroView.selected);
await tap(420, 180);
await S.sleep(1500);
r.heroMoved = await S.page.evaluate(() => window.__p0.state().heroView.moves);
// meteor: tap ability then tap map
const mb = await (await S.page.$('[data-testid="ab2d-meteor"]')).boundingBox();
await tap(mb.x + mb.width / 2, mb.y + mb.height / 2);
await S.sleep(600);
await S.shot('t06-meteor-aim-p844');
r.aimHint = await S.page.evaluate(() => document.querySelector('.pu-ab-hint')?.innerText ?? null);
return r;
