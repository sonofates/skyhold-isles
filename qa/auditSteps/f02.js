// Fix check #2: the credits roll with no names filled in (`who: null`) — no "Names to come" and no
// empty role rows; the studio line stands for the team. Seeks the roll (&at=) and shoots three spots.
const out = {};
for (const at of [0.2, 0.45, 0.75]) {
  await S.open({ w: 1280, h: 800, dpr: 1, touch: false, lang: 'en', save: S.mk('all', { campaignComplete: true }), url: `?screen=endcredits&at=${at}&lang=en` });
  await S.page.waitForSelector('.pu-roll, [data-testid="credits2d-roll"], [data-testid^="roll"]', { timeout: 60000 }).catch(() => undefined);
  await S.sleep(1500);
  await S.shot(`f02-credits-roll-${String(at).replace('.', '')}`);
  out[at] = await S.page.evaluate(() => document.body.innerText.includes('Names to come'));
}
out.text = await S.page.evaluate(() => {
  const roll = document.querySelector('[class*="roll"]');
  return roll ? roll.innerText.split('\n').filter(Boolean).slice(0, 60) : null;
});
return out;
