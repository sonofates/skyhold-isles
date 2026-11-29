const r = {};
// re-enter replay and try to interact with the battle (plot, horn) like a curious player
const end = await S.page.evaluate(() => window.__p0.state().end);
const rep = end.buttons.find((b) => b.action === 'replay');
await S.page.mouse.click(rep.x, rep.y);
await S.sleep(1500);
const before = await S.cs();
await S.page.mouse.click(1066, 270); // plot
await S.sleep(600);
r.ringInReplay = (await S.cs()).ring;
await S.shot('c36-replay-plot-click-tr-1280');
await S.page.keyboard.press('Escape');
await S.sleep(300);
const horn = await S.page.evaluate(() => window.__p0.state().horn);
await S.page.mouse.click(horn.x, horn.y);
await S.sleep(600);
r.afterHorn = await S.cs();
r.replayState = await S.page.evaluate(() => window.__p0.state().replay);
r.before = before;
await S.page.click('[data-testid="replay2d-exit"]', { force: true }).catch((e) => (r.exitErr = String(e).slice(0, 200)));
await S.sleep(2000);
r.afterExit = { url: S.page.url(), end: !!(await S.page.evaluate(() => window.__p0?.state?.()?.end)) };
return r;
