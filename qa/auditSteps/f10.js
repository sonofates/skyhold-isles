// Fix check #10: the wave card is information only (taps pass through to the map), so its foe
// chips must not be buttons (they were 26-32 px "tap targets" that did nothing). Checks on touch
// (tablet 1024x768 and phone 844x390): no button chips, each chip is a labelled picture, and a tap
// at a chip's centre lands on the battlefield canvas.
const out = {};
for (const v of [{ k: 't1024', w: 1024, h: 768, dpr: 2 }, { k: 'p844', w: 844, h: 390, dpr: 3 }]) {
  await S.open({ w: v.w, h: v.h, dpr: v.dpr, touch: true, lang: 'en', save: S.mk('i31'), url: '?level=i02&lang=en' });
  await S.battle();
  await S.page.waitForSelector('.pu-wave-chip', { timeout: 20000 });
  await S.sleep(600);
  await S.shot(`f10-wave-chips-${v.k}`);
  out[v.k] = await S.page.evaluate(() => ({
    buttonChips: document.querySelectorAll('button.pu-wave-chip').length,
    chips: [...document.querySelectorAll('.pu-wave-chip')].map((chip) => {
      const r = chip.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return `${chip.tagName} role=${chip.getAttribute('role')} "${chip.getAttribute('aria-label')}" tap→${at?.tagName}`;
    }),
  }));
}
return out;
