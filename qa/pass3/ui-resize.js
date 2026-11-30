// Persistent HUD adjuncts must follow their anchors when a window/phone is resized.
const measure = (selector, anchorSelector) => S.page.evaluate(({ selector, anchorSelector }) => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, hidden: el.hidden };
  };
  return {
    viewport: { w: innerWidth, h: innerHeight },
    shown: box(document.querySelector(selector)),
    anchor: box(document.querySelector(anchorSelector)),
  };
}, { selector, anchorSelector });
const result = {};
const visibleInside = (entry, name) => {
  const r = entry.shown;
  if (!r || r.hidden || r.w <= 0 || r.h <= 0) throw Error(`${name} unexpectedly hidden after resize`);
  if (r.x < 0 || r.y < 0 || r.x + r.w > entry.viewport.w + 1 || r.y + r.h > entry.viewport.h + 1) {
    throw Error(`${name} left the viewport after resize: ${JSON.stringify(entry)}`);
  }
};

await S.open({ w: 1920, h: 1080, lang: 'en', save: S.uiSeed(1.3), url: '?level=i02&lang=en' });
await S.battle();
await S.page.locator('[data-testid="hero2d-portrait"]').click();
await S.sleep(250);
result.heroBefore = await measure('[data-testid="hero2d-hint"]', '[data-testid="hero2d-hud"]');
if (result.heroBefore.shown?.hidden) throw Error('Hero movement hint did not open');
await S.page.setViewportSize({ width: 667, height: 375 });
await S.sleep(650);
result.heroAfter = await measure('[data-testid="hero2d-hint"]', '[data-testid="hero2d-hud"]');
result.heroSelected = (await S.page.evaluate(() => window.__p0.hero.state())).selected;
result.heroShot = await S.shot('resize-hero-1920-to-667');
result.heroAudit = await S.audit();
visibleInside(result.heroAfter, 'Hero hint');
if (!result.heroSelected) throw Error('Resize dropped the hero selection');
if (result.heroAfter.shown.y + result.heroAfter.shown.h > result.heroAfter.anchor.y - 5) {
  throw Error('Hero hint no longer sits above its HUD anchor');
}

await S.open({ w: 844, h: 390, dpr: 3, touch: true, lang: 'tr', save: S.uiSeed(1.3), url: '?level=i02&lang=tr' });
await S.battle();
await S.page.locator('[data-testid="item2d-pouch"]').tap();
await S.sleep(250);
result.pouchBefore = await measure('[data-testid="item2d-pop"]', '[data-testid="item2d-pouch"]');
if (result.pouchBefore.shown?.hidden) throw Error('Item pouch did not open');
await S.page.setViewportSize({ width: 667, height: 375 });
await S.sleep(650);
result.pouchAfter = await measure('[data-testid="item2d-pop"]', '[data-testid="item2d-pouch"]');
result.pouchState = await S.page.evaluate(() => window.__p0.items());
result.pouchShot = await S.shot('resize-pouch-844-to-667');
result.pouchAudit = await S.audit();
visibleInside(result.pouchAfter, 'Item pouch');
const popCenter = result.pouchAfter.shown.x + result.pouchAfter.shown.w / 2;
const buttonCenter = result.pouchAfter.anchor.x + result.pouchAfter.anchor.w / 2;
if (Math.abs(popCenter - buttonCenter) > 2) throw Error('Open pouch did not follow its moved button');
return result;
