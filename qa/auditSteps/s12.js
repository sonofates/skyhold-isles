await S.page.mouse.click(953, 335);
await S.sleep(900);
const tk = await S.page.evaluate(() => window.__p0.state().ring.tokens);
await S.page.mouse.click(tk[0].x, tk[0].y);
await S.sleep(800);
await S.shot('c18-ring-archer-tip-tr-1280');
await S.page.mouse.click(tk[0].x, tk[0].y);
await S.sleep(800);
// press the horn (call wave)
const horn = await S.page.evaluate(() => window.__p0.state().horn);
await S.page.mouse.click(horn.x, horn.y);
await S.sleep(4000);
await S.shot('c19-wave1-tr-1280');
return { tk0: tk[0], cs: await S.cs(), coach: await S.page.evaluate(() => document.querySelector('[data-testid="coach2d-skip"]')?.closest('div')?.parentElement?.innerText ?? null) };
