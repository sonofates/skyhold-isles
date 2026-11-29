// Fix check #5 / #13 / #19 / #24: win the prologue (scripted build, fixed steps) → end panel (Next
// Isle offered? caption) → Watch → Esc (the HUD shows the real result) → set 3× → Retry (1×).
const out = {};
await S.open({ w: 1280, h: 800, lang: 'tr', save: S.mk('l1c'), url: '?level=l1c&lang=tr' });
await S.battle();
// 3× before the end (the speed plank in the top-right corner, twice).
const sp = await S.page.evaluate(() => window.__p0.hudCheck().pieces.speed);
for (let i = 0; i < 2; i++) {
  await S.page.mouse.click(sp.x + sp.w / 2, sp.y + sp.h / 2);
  await S.sleep(250);
}
out.speedSet = await S.page.evaluate(() => window.__p0.state().speed);
out.log = await S.page.evaluate(async () => {
  const p = window.__p0;
  const plan = [[5, 'archer'], [10, 'cannon'], [12, 'archer'], [8, 'archer'], [11, 'cannon'], [21, 'archer'], [6, 'archer'], [9, 'frost']];
  let k = 0;
  let n = 0;
  for (let i = 0; i < 500; i++) {
    const s = p.state();
    if (s.outcome !== 'ongoing') break;
    if (k < plan.length) {
      const before = s.towers.length;
      p.replay.cmd({ k: 'build', plot: plan[k][0], type: plan[k][1] });
      if (p.state().towers.length > before) k++;
    } else for (const t of s.towers) p.replay.cmd({ k: 'upgrade', id: t.id });
    if (s.waveState === 'betweenWaves' || s.waveState === 'preFirstWave') p.replay.cmd({ k: 'wave' });
    p.replay.step(20);
    n++;
    await new Promise((r) => setTimeout(r, 5));
  }
  return { n, outcome: p.state().outcome };
});
await S.sleep(3500);
const hud = () => S.page.evaluate(() => { const s = window.__p0.state(); return { lives: s.lives, gold: s.gold, wave: s.wave, speed: s.speed, outcome: s.outcome }; });
out.endState = await hud();
const end = await S.page.evaluate(() => window.__p0.state().end);
out.endButtons = end?.buttons?.map((b) => b.action);
out.endText = (await S.text()).slice(0, 300);
await S.shot('f19-prologue-win-tr-1280');
const rep = end?.buttons?.find((b) => b.action === 'replay');
if (rep) {
  await S.page.mouse.click(rep.x, rep.y);
  await S.sleep(3000);
  out.inReplay = await hud();
  await S.page.keyboard.press('Escape');
  await S.sleep(2500);
  out.afterReplayEsc = await hud();
  await S.shot('f05-after-replay-esc-tr-1280');
}
const end2 = await S.page.evaluate(() => window.__p0.state().end);
const retry = end2?.buttons?.find((b) => b.action === 'retry');
if (retry) {
  await S.page.mouse.click(retry.x, retry.y);
  await S.sleep(2500);
  out.afterRetry = await hud();
}
return out;
