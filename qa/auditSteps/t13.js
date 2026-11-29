const r = {};
const shots = [['map', '?lang=en'], ['brief', '?screen=brief&island=5&pick=endless&lang=en'], ['market', '?screen=market&lang=en'], ['heroes', '?screen=heroes&lang=en'], ['settings', '?screen=settings&settab=graphics&lang=en'], ['hud', '?level=i02&lang=en'], ['end', '?level=i02&lang=en']];
for (const [vp, w, h, touch] of [['p844', 844, 390, true], ['p667', 667, 375, true]]) {
  for (const [name, url] of shots) {
    const save = { ...S.mk('i36'), skyhold_isles_graphics_v1: JSON.stringify({ uiScale: 1.3 }) };
    await S.open({ w, h, dpr: 2, touch, lang: 'en', save, url });
    if (name === 'hud' || name === 'end') {
      await S.page.waitForFunction(() => window.__p0?.state, null, { timeout: 90000 });
      await S.page.evaluate(() => { const p = window.__p0; p.replay.cmd({ k: 'wave' }); p.replay.step(80); });
      if (name === 'end') { await S.page.evaluate(() => window.__p0.forceEnd('won')); await S.sleep(2500); }
    } else await S.page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 60000 });
    await S.sleep(2000);
    await S.shot(`s130-${vp}-${name}`);
    const a = await S.audit();
    const canv = await S.page.evaluate(() => window.__p0?.textAudit?.() ?? []).catch(() => []);
    const ui = await S.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-scale') || getComputedStyle(document.documentElement).getPropertyValue('--s'));
    r[`${vp}-${name}`] = { n: a.length + canv.length, ui, kinds: [...new Set([...a.map((p) => `${p.kind}:${p.text.slice(0, 20)}`), ...canv.map((c) => `canvas:${c.name}:${c.text}`)])].slice(0, 12) };
  }
}
return r;
