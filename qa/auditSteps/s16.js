const r = {};
await S.page.keyboard.press('q');
await S.sleep(500);
await S.shot('c25-meteor-aim-tr-1280');
r.aim = await S.page.evaluate(() => window.__p0.state().heroView.aim ?? window.__p0.state().abilities);
await S.page.mouse.click(400, 440);
await S.sleep(1500);
await S.shot('c26-meteor-cast-tr-1280');
r.afterCast = await S.cs();
r.coach = await S.page.evaluate(() => document.querySelector('[data-testid="coach2d-skip"]')?.closest('div')?.parentElement?.innerText ?? null);
// pause with Space
await S.page.keyboard.press('Space');
await S.sleep(800);
r.pausedSpace = (await S.cs()).paused;
await S.shot('c27-paused-space-tr-1280');
r.btnsPaused = (await S.buttons()).filter((b) => !b.id?.startsWith('item2d') && !b.id?.startsWith('hero2d'));
return r;
