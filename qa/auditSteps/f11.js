// Fix check #11 / #12 / #14: fresh first island (l1c) — the coach arrow marks the Archer token, tip 2
// mentions panning; meteor aim hides the arrow.
const out = {};
await S.open({ w: 1280, h: 800, lang: 'tr', url: '?level=l1c&lang=tr' });
await S.battle();
const coach = () => S.page.evaluate(() => window.__p0.coach?.() ?? null);
out.c0 = await coach();
const a0 = out.c0?.arrow;
if (a0) await S.page.mouse.click(a0.x, a0.y + 10);
await S.sleep(900);
out.c1 = await coach();
out.ring = await S.page.evaluate(() => window.__p0.state().ring);
await S.shot('f11-coach-pick-archer-tr-1280');
// The archer token = the arrow's target; click it twice.
const arrow = out.c1?.arrow;
const tok = out.ring?.tokens?.reduce((best, t) => (!best || Math.hypot(t.x - arrow.x, t.y - arrow.y) < Math.hypot(best.x - arrow.x, best.y - arrow.y) ? t : best), null);
if (tok) {
  await S.page.mouse.click(tok.x, tok.y);
  await S.sleep(500);
  await S.page.mouse.click(tok.x, tok.y);
  await S.sleep(900);
}
out.towers = await S.page.evaluate(() => window.__p0.state().towers ?? null);
out.c2 = await coach();
await S.shot('f14-coach-wave-pan-tr-1280');
out.card = await S.page.evaluate(() => document.querySelector('[data-testid="coach2d-card"]')?.innerText);
// Jump on: waves 1..7 so the meteor tip comes up, then aim it.
await S.page.evaluate(() => {
  window.__p0.setGold?.(2000);
  window.__p0.skipToWave?.(7);
});
await S.sleep(2500);
out.c3 = await coach();
await S.page.keyboard.press('q');
await S.sleep(700);
out.c4 = await coach();
out.arrowShown = await S.page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="coach2d-arrow"]')).display);
await S.shot('f12-meteor-aim-no-arrow-tr-1280');
return out;
