const r = {};
await S.open({ w: 1280, h: 800, lang: 'en', save: S.mk('i36'), url: '?level=i01&endless=1&lang=en' });
await S.page.waitForFunction(() => window.__p0?.state, null, { timeout: 90000 });
await S.sleep(1500);
const skip = await S.page.$('[data-testid="story2d-skip"]');
if (skip) { await skip.click({ force: true }); await S.sleep(1000); }
await S.page.evaluate(async () => {
  const p = window.__p0;
  p.setGold(6000);
  for (const pl of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) p.replay.cmd({ k: 'build', plot: pl, type: ['archer', 'cannon', 'tesla', 'mortar'][pl % 4] });
  for (let k = 0; k < 3; k++) for (const t of p.state().towers) p.replay.cmd({ k: 'upgrade', id: t.id });
  for (let i = 0; i < 1500 && p.state().wave < 12 && p.state().outcome === 'ongoing'; i++) {
    const ws = p.state().waveState;
    if (ws === 'betweenWaves' || ws === 'preFirstWave') p.replay.cmd({ k: 'wave' });
    p.replay.step(20);
    if (i % 40 === 0) p.setLives(20);
    await new Promise((res) => setTimeout(res, 2));
  }
});
await S.sleep(1500);
await S.shot('n02-endless-wave12-1280');
r.mid = { cs: await S.page.evaluate(() => { const s = window.__p0.state(); return { wave: s.wave, ws: s.waveState, out: s.outcome, lives: s.lives }; }), waveTexts: await S.page.evaluate(() => document.body.innerText.match(/(Wave|Next|Endless)[^\n]*/g)), canvas: await S.page.evaluate(() => window.__p0?.textAudit?.() ?? []) };
await S.page.evaluate(() => window.__p0.forceEnd('lost'));
await S.sleep(3500);
await S.shot('n03-endless-end-1280');
return r;
