// Measure text itself: the two round HUD buttons can be apart while their captions touch.
const results = [];
await S.open({ w: 667, h: 375, dpr: 2, touch: true, lang: 'tr', save: S.uiSeed(1.3), url: '?level=i02&lang=tr' });
await S.battle();
for (const [w, h] of [[667, 375], [844, 390]]) {
  await S.page.setViewportSize({ width: w, height: h });
  await S.sleep(500);
  const entry = await S.page.evaluate(() => {
    const rect = r => ({ x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom });
    const measure = id => {
      const button = document.querySelector(`[data-testid="${id}"]`);
      const label = button?.querySelector('.pu-round-label');
      if (!button || !label) throw Error(`Missing caption ${id}`);
      const range = document.createRange();
      range.selectNodeContents(label);
      const style = getComputedStyle(label);
      return {
        id, text: label.textContent, button: rect(button.getBoundingClientRect()),
        label: rect(label.getBoundingClientRect()), textBounds: rect(range.getBoundingClientRect()),
        fontSize: style.fontSize, fontFamily: style.fontFamily,
        stroke: style.webkitTextStrokeWidth, shadow: style.textShadow,
      };
    };
    const settings = measure('settings2d-open');
    const codex = measure('codex2d-open');
    const a = settings.textBounds;
    const b = codex.textBounds;
    return {
      viewport: { w: innerWidth, h: innerHeight }, settings, codex,
      buttonGap: codex.button.x - settings.button.right,
      textGap: b.x - a.right,
      // .pu-letter's horizontal outline extends 0.07em on either side.
      outlineGap: b.x - a.right - 0.07 * (parseFloat(settings.fontSize) + parseFloat(codex.fontSize)),
      overlap: { x: Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x)), y: Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y)) },
    };
  });
  entry.screenshot = await S.shot(`top-captions-${w}-tr130`);
  if (entry.outlineGap < 6) throw Error(`HUD caption outlines touch: ${JSON.stringify(entry)}`);
  results.push(entry);
}
return results;
