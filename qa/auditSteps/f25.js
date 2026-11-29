// Fix check #25: sheet titles inside the ribbon on phones / tablet (uiAuditLib "frame" on .pu-sheet-title).
const out = {};
const sizes = [
  { k: 'p844', w: 844, h: 390, dpr: 2, touch: true },
  { k: 'p667', w: 667, h: 375, dpr: 2, touch: true },
  { k: 't1024', w: 1024, h: 768, dpr: 2, touch: true },
  { k: 'd1280', w: 1280, h: 800 },
];
for (const v of sizes) {
  for (const scr of ['settings', 'market', 'logbook', 'chaptertitle']) {
    await S.open({ ...v, lang: 'tr', save: S.mk('i31'), url: `?screen=${scr}&lang=tr${scr === 'chaptertitle' ? '&chapter=4' : ''}` });
    await S.page.waitForSelector('.pu-sheet-title', { timeout: 60000 });
    await S.sleep(900);
    const probs = (await S.audit()).filter((p) => p.at.includes('pu-sheet-title'));
    const geo = await S.page.evaluate(() => {
      const t = document.querySelector('.pu-sheet-title');
      const s = t.closest('.pu-sheet');
      const a = t.getBoundingClientRect();
      const b = s.getBoundingClientRect();
      return { titleTop: +(a.top - b.top).toFixed(1), titleH: +a.height.toFixed(1), fs: getComputedStyle(t).fontSize, k: getComputedStyle(s).getPropertyValue('--k') };
    });
    out[`${v.k}-${scr}`] = { geo, probs: probs.map((p) => p.detail) };
    if (scr === 'settings') await S.shot(`f25-${v.k}-${scr}`, { clip: { x: 0, y: 0, width: v.w, height: Math.min(v.h, 140) } });
  }
}
return out;
