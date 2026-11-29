// #25 experiment: candidate phone title CSS, audit result per candidate (844x390 Settings + chapter card).
const out = {};
const cands = {
  base: '',
  a: 'html.pu-phone .pu-sheet{--k:0.235px} html.pu-phone .pu-sheet-title{font-size:16px; --title-y: calc(var(--k) * -140)} html.pu-phone .pu-story .pu-sheet-title{--title-y: calc(var(--k) * -78)}',
  b: 'html.pu-phone .pu-sheet{--k:0.24px} html.pu-phone .pu-sheet-title{font-size:16px; --title-y: calc(var(--k) * -138)} html.pu-phone .pu-story .pu-sheet-title{--title-y: calc(var(--k) * -76)}',
  c: 'html.pu-phone .pu-sheet{--k:0.24px} html.pu-phone .pu-sheet-title{font-size:17px; --title-y: calc(var(--k) * -140)} html.pu-phone .pu-story .pu-sheet-title{--title-y: calc(var(--k) * -78)}',
};
for (const [scr, url] of [['set', '?screen=settings&lang=tr'], ['ch', '?chapter=4&screen=chaptertitle&lang=en']]) {
  await S.open({ w: 844, h: 390, dpr: 2, touch: true, lang: 'tr', save: S.mk('i31'), url });
  await S.page.waitForSelector('.pu-sheet-title', { timeout: 60000 });
  await S.sleep(1500);
  for (const [k, css] of Object.entries(cands)) {
    await S.page.evaluate((css) => {
      let s = document.getElementById('cand');
      if (!s) { s = document.createElement('style'); s.id = 'cand'; document.head.append(s); }
      s.textContent = css;
    }, css);
    await S.sleep(200);
    out[`${scr}-${k}`] = (await S.audit()).filter((p) => p.at.includes('pu-sheet-title')).map((p) => p.detail);
    await S.shot(`f25b-${scr}-${k}`, { clip: { x: 150, y: 0, width: 544, height: 80 } });
  }
}
return out;
