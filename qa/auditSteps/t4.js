const save = S.mk('i45');
const out = {};
for (const id of S.vars.ids ?? ['i28', 'i29', 'i30', 'i31', 'i32', 'i33', 'i34', 'i35', 'i37', 'i38', 'i39', 'i41', 'i42', 'i43', 'i44', 'i45']) {
  await S.open({ w: 1280, h: 800, lang: 'en', save, url: `?level=${id}&lang=en` });
  const ok = await S.page.waitForFunction(() => window.__p0?.state, null, { timeout: 90000 }).then(() => true).catch(() => false);
  await S.sleep(2000);
  await S.page.screenshot({ path: `/tmp/skyaudit-isles/${id}.jpg`, type: 'jpeg', quality: 60 });
  out[id] = ok;
}
return out;
