const r = {};
const end = await S.page.evaluate(() => window.__p0.state().end);
const rep = end.buttons.find((b) => b.action === 'replay');
await S.page.mouse.click(rep.x, rep.y);
await S.sleep(3000);
await S.shot('c34-replay-tr-1280');
r.replay = await S.page.evaluate(() => window.__p0.state().replay);
r.cs = await S.cs();
r.btns = (await S.buttons()).map((b) => `${b.id}:${b.t}`);
r.text = (await S.text()).slice(0, 400);
// leave replay with Esc
await S.page.keyboard.press('Escape');
await S.sleep(2500);
await S.shot('c35-after-replay-esc-tr-1280');
r.after = { url: S.page.url(), cs: await S.cs(), end: !!(await S.page.evaluate(() => window.__p0?.state?.()?.end)) };
r.btns2 = (await S.buttons()).map((b) => `${b.id}:${b.t}`);
return r;
