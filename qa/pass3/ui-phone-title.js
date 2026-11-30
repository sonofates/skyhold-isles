// Saved progress is the tallest title menu; preserve real touch targets at both interface sizes.
const out = [];
const failures = [];
const observe = process.argv.includes('--observe=1');
const phase = observe ? 'before' : 'after';
for (const [w, h, dpr] of [[844, 390, 3], [667, 375, 2]]) {
  for (const lang of ['en', 'tr']) {
    for (const scale of [1, 1.3]) {
      await S.open({ w, h, dpr, touch: true, lang, save: S.uiSeed(scale), url: `?title=1&titlemenu=1&lang=${lang}` });
      await S.page.waitForFunction(() => window.__title?.state().phase === 'menu', null, { timeout: 60000 });
      await S.sleep(850);
      const layout = await S.page.evaluate(() => {
        const rect = el => {
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
        };
        const buttons = [...document.querySelectorAll('[data-testid="title2d-menu"] button')].map(el => {
          const r = rect(el);
          return { id: el.dataset.testid, text: el.innerText, ...r, inside: r.x >= -0.5 && r.y >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, tapSize: r.w >= 40 && r.h >= 40 };
        });
        return {
          title: window.__title.state(),
          front: rect(document.querySelector('.pu-title-front')),
          logo: rect(document.querySelector('.pu-title-logo')),
          tagline: rect(document.querySelector('.pu-title-tagline')),
          stage: rect(document.querySelector('.pu-title-stage')),
          menu: rect(document.querySelector('.pu-title-menu')),
          buttons,
        };
      });
      const entry = { w, h, lang, scale, layout, opened: [] };
      out.push(entry);
      const bad = layout.buttons.filter(button => !button.inside || !button.tapSize);
      if (bad.length) failures.push({ w, h, lang, scale, buttons: bad });
      if (scale === 1.3 && lang === 'tr') await S.shot(`title-phone-${w}-${lang}-130-${phase}`, { quality: 60 });
      // Bounds are checked before touch so Playwright cannot scroll a clipped control into view.
      if (!observe && scale === 1.3 && !bad.length) {
        for (const name of ['settings', 'credits']) {
          const id = `title2d-${name}`;
          const target = await S.page.locator(`[data-testid="${id}"]`).boundingBox();
          await S.tap(target.x + target.width / 2, target.y + target.height / 2);
          await S.page.waitForSelector(`[data-testid="${name}2d"]`);
          await S.page.locator(`[data-testid="${name}2d-close"]`).tap();
          await S.page.waitForSelector(`[data-testid="${name}2d"]`, { state: 'detached' });
          const focus = await S.page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
          if (focus !== id) failures.push({ w, h, lang, scale, expectedFocus: id, focus });
          entry.opened.push(name);
          await S.sleep(650);
        }
      }
    }
  }
}
await (await import('node:fs/promises')).writeFile(`docs/pass3/ui-phone-title-${phase}.json`, JSON.stringify(out, null, 2));
if (!observe && failures.length) throw Error('Phone title controls: ' + JSON.stringify(failures));
return out;
