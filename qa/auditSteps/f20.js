// Fix check #20: Market "Buy ×5" shows its price and why it is greyed (1280 TR, 844 / 390 phone EN).
const save = S.mk('i31', { market: { crystals: 74, inventory: { emberPot: 1, frostLantern: 1, heartstone: 1, skyPurse: 96 }, loadout: ['emberPot', 'frostLantern', 'heartstone'] } });
const out = {};
for (const v of [
  { k: 'd1280-tr', w: 1280, h: 800, lang: 'tr' },
  { k: 'p844-en', w: 844, h: 390, dpr: 2, touch: true, lang: 'en' },
  { k: 'p390-en', w: 390, h: 844, dpr: 2, touch: true, lang: 'en' },
]) {
  await S.open({ ...v, save, url: `?screen=market&lang=${v.lang}` });
  await S.page.waitForSelector('[data-testid^="market2d-buy5-"]', { timeout: 60000 });
  await S.sleep(1500);
  await S.shot(`f20-market-${v.k}`);
  out[v.k] = {
    audit: (await S.audit()).slice(0, 8),
    rows: await S.page.evaluate(() => [...document.querySelectorAll('.pu-market-row')].map((r) => r.innerText.replace(/\s+/g, ' '))),
  };
}
return out;
