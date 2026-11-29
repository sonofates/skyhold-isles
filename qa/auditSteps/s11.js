// first click on the 60-gold token (top-left of the ring) → should show what it is
await S.page.mouse.click(989, 196);
await S.sleep(900);
await S.shot('c16-ring-token-1click-tr-1280');
const tip = await S.page.evaluate(() => window.__p0.state().ring.layout.tooltip);
const sel = await S.page.evaluate(() => window.__p0.state().ring.layout.selected);
await S.page.mouse.click(989, 196);
await S.sleep(1500);
await S.shot('c17-built-tr-1280');
return { tip, sel, cs: await S.cs(), coach: await S.page.evaluate(() => document.querySelector('[data-testid="coach2d-skip"]')?.closest('div')?.parentElement?.innerText ?? null) };
