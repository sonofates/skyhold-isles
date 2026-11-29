const r = {};
await S.open({ w: 1280, h: 800, lang: 'en', save: S.mk('i05'), url: '?lang=en' });
await S.page.waitForSelector('[data-testid="worldmap2d"]', { timeout: 60000 });
await S.sleep(1500);
r.hist0 = await S.page.evaluate(() => history.length);
await S.page.click('[data-testid="map2d-island-i05"]', { force: true });
await S.sleep(1200);
await S.page.click('[data-testid="brief2d-play"]', { force: true });
await S.page.waitForFunction(() => window.__p0?.state, null, { timeout: 90000 });
await S.sleep(1500);
r.urlBattle = S.page.url();
r.hist1 = await S.page.evaluate(() => history.length);
await S.page.evaluate(() => { const p = window.__p0; p.replay.cmd({ k: 'build', plot: 2, type: 'archer' }); p.replay.cmd({ k: 'wave' }); p.replay.step(50); });
// browser back mid-battle
await S.page.goBack({ timeout: 30000 }).catch((e) => (r.backErr = String(e).slice(0, 120)));
await S.sleep(4000);
r.urlAfterBack = S.page.url();
r.afterBack = { map: !!(await S.page.$('[data-testid="worldmap2d"]')), battle: await S.page.evaluate(() => !!window.__p0?.state).catch(() => null), confirm: !!(await S.page.$('.pu-confirm')) };
await S.shot('b01-after-browser-back-1280');
// forward again
await S.page.goForward({ timeout: 30000 }).catch((e) => (r.fwdErr = String(e).slice(0, 120)));
await S.sleep(5000);
r.urlAfterFwd = S.page.url();
r.afterFwd = await S.page.evaluate(() => { const s = window.__p0?.state?.(); return s ? { wave: s.wave, towers: s.towers.length, gold: s.gold } : null; }).catch(() => null);
await S.shot('b02-after-browser-forward-1280');
return r;
