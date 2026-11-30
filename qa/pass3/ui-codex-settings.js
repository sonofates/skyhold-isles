// Codex numbers, selection and Settings controls through the production UI.
const out = [];
const check = (ok, message) => { if (!ok) throw Error(message); };
const byId = (id) => S.page.locator(`[data-testid="${id}"]`);
const toggleWithKeyboard = async (id) => {
  const control = byId(id);
  check(!!await control.getAttribute('aria-label'), `${id}: accessible name`);
  const before = await control.getAttribute('aria-checked');
  await control.focus();
  await S.page.keyboard.press('Space');
  check(await control.getAttribute('aria-checked') === String(before !== 'true'), `${id}: Space toggles the switch`);
  await S.page.keyboard.press('Space');
  check(await control.getAttribute('aria-checked') === before, `${id}: second Space restores the switch`);
  return before;
};

for (const lang of ['en', 'tr']) {
  const phone = lang === 'tr';
  const config = phone ? { w: 844, h: 390, dpr: 3, touch: true } : { w: 1280, h: 800 };
  const result = { lang, phone };
  await S.open({ ...config, lang, save: S.uiSeed(phone ? 1.3 : 1), url: `?level=i02&lang=${lang}` });
  await S.battle();
  await byId('codex2d-open').click();
  await byId('codex-detail').waitFor();
  check((await S.state()).paused, `${lang}: Codex pauses the battle`);
  check(await byId('codex').locator('[role="dialog"]').getAttribute('aria-modal') === 'true', `${lang}: Codex is modal`);
  check(await byId('codex-tab-enemies').getAttribute('aria-selected') === 'true', `${lang}: Foes tab initially selected`);

  await byId('codex-tile-healer').focus();
  await S.page.keyboard.press('Enter');
  check(await byId('codex-tile-healer').getAttribute('aria-pressed') === 'true', `${lang}: keyboard selects the healer`);
  check(await S.page.evaluate(() => document.activeElement?.dataset.testid) === 'codex-tile-healer', `${lang}: selection retains focus`);
  result.healer = await byId('codex-detail').innerText();
  check(result.healer.includes(lang === 'tr' ? 'Sersemletme yürüyüşünü durdurur' : 'A stun stops it walking'), `${lang}: the intentional stun rule is stated`);

  await byId('codex-tile-elite').click();
  result.eliteStats = await byId('codex-detail').locator('.pu-cx-stat strong').allTextContents();
  const expected = lang === 'tr' ? ['×1,75', '×1,6'] : ['×1.75', '×1.6'];
  check(result.eliteStats.length === 3 && expected.every(value => result.eliteStats.includes(value)), `${lang}: elite multipliers are localized`);
  if (phone) await S.shot('codex-phone-tr-elite');

  await byId('codex-tab-towers').focus();
  await S.page.keyboard.press('Enter');
  check(await byId('codex-tab-towers').getAttribute('aria-selected') === 'true', `${lang}: Towers tab selected`);
  await byId('codex-tile-tesla').click();
  check(await byId('codex-tile-tesla').getAttribute('aria-pressed') === 'true', `${lang}: Tesla selected`);
  result.teslaTiers = await byId('codex-detail').locator('.pu-cx-tier').allTextContents();
  check(result.teslaTiers.length === 3, `${lang}: all Tesla tiers present`);
  result.teslaTiers.forEach((text, index) => {
    check(text.includes(`${index + 2} ${lang === 'tr' ? 'sıçrama' : 'jumps'}`), `${lang}: Tesla tier ${index + 1} shows jumps, not foes hit`);
  });
  check(await byId('codex-specs').locator('section').count() === 2, `${lang}: both specializations present`);
  await byId('codex-tab-enemies').click();
  check(await byId('codex-tab-enemies').getAttribute('aria-selected') === 'true', `${lang}: Foes tab returns`);
  await S.page.keyboard.press('Escape');
  await byId('codex').waitFor({ state: 'detached' });
  check(!(await S.state()).paused, `${lang}: closing Codex restores battle playback`);

  await S.page.keyboard.press('Space');
  await byId('pause2d-settings').click();
  await byId('set2d-tab-general').waitFor();
  const selectTab = async (tab) => {
    await byId(`set2d-tab-${tab}`).focus();
    await S.page.keyboard.press('Enter');
    check(await byId(`set2d-tab-${tab}`).getAttribute('aria-selected') === 'true', `${lang}: ${tab} tab selected`);
    check(await byId('settings2d').locator('.pu-sheet-body').getAttribute('data-tab') === tab, `${lang}: ${tab} tab content shown`);
  };
  await selectTab('general');
  result.damageNumbers = await toggleWithKeyboard('set2d-dmg');
  await selectTab('audio');
  result.sound = await toggleWithKeyboard('set2d-sound');
  const volume = byId('set2d-volume');
  const volumeBefore = Number(await volume.getAttribute('aria-valuenow'));
  await volume.focus();
  await S.page.keyboard.press(volumeBefore > 0 ? 'ArrowLeft' : 'ArrowRight');
  check(Number(await volume.getAttribute('aria-valuenow')) !== volumeBefore, `${lang}: horizontal arrow changes volume`);
  check(await S.page.evaluate(() => document.activeElement?.dataset.testid) === 'set2d-volume', `${lang}: slider keeps arrow focus`);
  await S.page.keyboard.press(volumeBefore > 0 ? 'ArrowRight' : 'ArrowLeft');
  check(Number(await volume.getAttribute('aria-valuenow')) === volumeBefore, `${lang}: volume restored`);
  await selectTab('graphics');
  result.reducedMotion = await toggleWithKeyboard('set2d-motion');
  result.showFps = await toggleWithKeyboard('set2d-fps');
  if (phone) await S.shot('settings-phone-tr-graphics-controls');
  await selectTab('controls');
  result.keyboardBindings = await S.page.locator('.pu-key-bind').count();
  if (!phone) {
    const cap = byId('set2d-key-meteor');
    const oldKey = await cap.innerText();
    await cap.click();
    check(await cap.evaluate(el => el.classList.contains('waiting')), 'Controls enters key capture');
    await S.page.keyboard.press('Escape');
    check(await cap.innerText() === oldKey, 'Escape cancels rebind without changing the key');
  } else check(result.keyboardBindings === 0, 'Phone controls show touch instructions instead of keyboard binding buttons');
  await byId('settings2d-close').focus();
  await S.page.keyboard.press('Tab');
  check(await S.page.evaluate(() => document.activeElement?.closest('.pu-overlay')?.dataset.testid) === 'settings2d', `${lang}: Tab stays in Settings`);
  await S.page.keyboard.press('Escape');
  await byId('settings2d').waitFor({ state: 'detached' });
  check((await S.state()).paused, `${lang}: Settings returns to the existing pause menu`);
  await byId('pause2d-resume').click();
  check(!(await S.state()).paused, `${lang}: Resume returns to battle`);
  out.push(result);
}
return out;
