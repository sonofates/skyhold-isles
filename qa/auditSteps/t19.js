const r = {};
for (const [w, h, q] of [[1280, 800, 'low'], [1920, 1080, 'high']]) {
  await S.open({ w, h, lang: 'en', save: S.mk('i45'), url: `?level=i40&lang=en&quality=${q}` });
  await S.page.waitForFunction(() => window.__p0?.state, null, { timeout: 90000 });
  await S.page.evaluate(() => { const p = window.__p0; p.setGold(5000); for (const pl of [0, 1, 2, 3, 4, 5, 6, 7]) p.replay.cmd({ k: 'build', plot: pl, type: ['archer', 'tesla', 'mortar', 'cannon'][pl % 4] }); p.replay.cmd({ k: 'wave' }); p.replay.step(120); });
  await S.sleep(1500);
  r[`${w}-${q}`] = await S.page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); let worst = 0; let last = t0; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < 5000) requestAnimationFrame(f); else res({ fps: +(n / ((t - t0) / 1000)).toFixed(1), worstMs: Math.round(worst), enemies: window.__p0.state().enemies }); }; requestAnimationFrame(f); }));
}
return r;
