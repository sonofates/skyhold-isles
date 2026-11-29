const end = await S.page.evaluate(() => window.__p0.state().end);
const m = end.buttons.find((b) => b.action === 'menu');
await S.page.mouse.click(m.x, m.y);
await S.sleep(2500);
await S.shot('c37-map-after-win-a-tr-1280');
await S.sleep(3500);
await S.shot('c38-map-after-win-b-tr-1280');
return { url: S.page.url(), text: (await S.text()).slice(0, 800), btns: (await S.buttons()).map((b) => `${b.id}:${b.t}:${b.w}x${b.h}${b.dis ? ':dis' : ''}`), audit: await S.audit() };
