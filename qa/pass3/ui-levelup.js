// Exercise the longer victory XP row, which an ordinary high-level seeded win misses.
// Bran starts one XP short of level 2 (HERO_LEVEL_XP[1] = 120).
const save = S.mk('i31', {
  heroes: { selectedHero: 'bran', roster: { bran: { xp: 119, skills: [] } } },
}, {
  skyhold_isles_graphics_v1: JSON.stringify({ uiScale: 1.3, fpsCap: 30 }),
});
await S.open({ w: 667, h: 375, dpr: 2, touch: true, lang: 'tr', save, url: '?level=i02&lang=tr' });
await S.battle();
const before = await S.page.evaluate(() => window.__p0.hero.state().sim);
if (before?.level !== 1) throw Error(`Expected level 1 before victory; got ${before?.level}`);
await S.page.evaluate(() => window.__p0.forceEnd('won'));
await S.sleep(1800);
// Finish the result animation independently of the shared host's software-rendering frame rate.
await S.page.evaluate(() => window.__p0.replay.step(60));
const result = await S.page.evaluate(() => ({
  state: window.__p0.state(),
  hero: window.__p0.hero.state().sim,
  textAudit: window.__p0.textAudit(),
  saved: JSON.parse(localStorage.getItem('skyhold_isles_progress2d_v1')),
}));
// In-run stats intentionally keep the entry level; persistent XP is applied on the board.
const savedXp = result.saved?.progress?.heroes?.roster?.bran?.xp;
if (!(savedXp >= 120 && savedXp < 289)) throw Error(`Expected saved level 2 XP after victory; got ${savedXp}`);
const levelBox = result.state.end?.boxes.find(box => box.name === 'heroLvl');
if (!levelBox) throw Error('Victory level-up row is missing');
result.screenshot = await S.shot('levelup-667-tr-130');
result.domAudit = await S.audit();
const panel = result.state.end.panel;
for (const box of result.state.end.boxes.filter(box => ['heroText', 'heroLvl'].includes(box.name))) {
  if (box.x < panel.x + panel.w * 0.12 - 1 || box.x + box.w > panel.x + panel.w * 0.88 + 1) {
    throw Error(`Hero reward text reaches the wooden frame: ${JSON.stringify(box)}`);
  }
}
return result;
