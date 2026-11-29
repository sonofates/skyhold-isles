// Fix check #22 / #23: belt picker over the briefing (one ribbon / one close), Escape closes only the
// picker; TR Endless briefing "Kapalı" stamp.
const save = S.mk('i31', { market: { crystals: 120, inventory: { emberPot: 3, frostLantern: 2, skyPurse: 2 }, loadout: ['emberPot', 'frostLantern', 'skyPurse'] } });
const out = {};
for (const v of [{ k: 'd1280', w: 1280, h: 800 }, { k: 'p844', w: 844, h: 390, dpr: 2, touch: true }]) {
  await S.open({ ...v, lang: 'tr', save, url: '?screen=brief&island=5&pick=endless&lang=tr' });
  await S.page.waitForSelector('[data-testid="brief2d-belt-slot-0"]', { timeout: 60000 });
  await S.sleep(1200);
  await S.shot(`f23-brief-endless-tr-${v.k}`);
  out[`${v.k}-endless`] = (await S.audit()).filter((p) => /Kapal|belt/i.test(p.text + p.at)).map((p) => `${p.kind} ${p.text} ${p.detail}`);
  await S.open({ ...v, lang: 'en', save, url: '?screen=brief&island=5&lang=en' });
  await S.page.waitForSelector('[data-testid="brief2d-belt-slot-0"]', { timeout: 60000 });
  await S.sleep(1000);
  await S.page.click('[data-testid="brief2d-belt-slot-0"]', { force: true });
  await S.sleep(900);
  await S.shot(`f22-beltpick-${v.k}`);
  out[`${v.k}-pick`] = await S.page.evaluate(() => [...document.querySelectorAll('.pu-sheet')].map((s) => `${s.className} vis=${getComputedStyle(s).visibility}`));
  out[`${v.k}-closeBtns`] = (await S.buttons()).filter((b) => b.id?.endsWith('-close')).map((b) => b.id);
  await S.page.keyboard.press('Escape');
  await S.sleep(600);
  out[`${v.k}-afterEsc`] = await S.page.evaluate(() => [...document.querySelectorAll('.pu-overlay:not(.closing) .pu-sheet')].map((s) => `${s.className} vis=${getComputedStyle(s).visibility}`));
}
return out;
