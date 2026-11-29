const r = {};
await S.page.click('[data-testid="map2d-island-i01"]', { force: true });
await S.sleep(1800);
await S.shot('c42-brief-i01-tr-1280');
r.brief = (await S.page.evaluate(() => document.querySelector('[data-testid="brief2d-play"]')?.closest('.pu-sheet, .pu-overlay')?.innerText ?? '')).slice(0, 600);
await S.page.click('[data-testid="brief2d-play"]', { force: true });
await S.page.waitForFunction(() => window.__p0?.state || document.querySelector('.pu-story'), null, { timeout: 60000 });
await S.sleep(1500);
const skip = await S.page.$('[data-testid="story2d-skip"]');
r.hadStory = !!skip;
if (skip) { await skip.click({ force: true }); await S.sleep(1500); }
await S.shot('c43-i01-start-tr-1280');
r.start = await S.cs();
// set 3x, use ember pot item on the road, then call waves and let it lose
const sp = await S.page.evaluate(() => window.__p0.state().buttons.speed);
await S.page.mouse.click(sp.x, sp.y);
await S.page.mouse.click(sp.x, sp.y);
await S.sleep(300);
const horn = await S.page.evaluate(() => window.__p0.state().horn);
await S.page.mouse.click(horn.x, horn.y);
await S.sleep(4000);
await S.page.keyboard.press('z');
await S.sleep(400);
await S.shot('c44-item-aim-tr-1280');
r.itemAimText = (await S.text()).slice(0, 300);
await S.page.mouse.click(640, 400);
await S.sleep(800);
r.afterItem = await S.cs();
r.items = await S.page.evaluate(() => [...document.querySelectorAll('[data-testid^="item2d-"]')].map((e) => `${e.getAttribute('data-testid')}:${e.innerText.replace(/\s+/g, ' ')}:${e.className}`));
await S.page.evaluate(async () => {
  const p = window.__p0;
  for (let i = 0; i < 600 && p.state().outcome === 'ongoing'; i++) {
    if (p.state().waveState === 'betweenWaves') p.replay.cmd({ k: 'wave' });
    p.replay.step(20);
    await new Promise((res) => setTimeout(res, 3));
  }
});
await S.sleep(3500);
await S.shot('c45-lost-tr-1280');
r.end = await S.cs();
r.text = (await S.text()).slice(0, 500);
return r;
