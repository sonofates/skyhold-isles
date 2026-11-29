const r = {};
r.toast = await S.page.evaluate(() => {
  const all = [...document.querySelectorAll('*')].filter((e) => /FEAT EARNED/i.test(e.textContent) && e.children.length < 6);
  const e = all[all.length - 1];
  if (!e) return null;
  const box = e.closest('[class*="feat"]') ?? e;
  const rc = box.getBoundingClientRect();
  const cs = getComputedStyle(box);
  const hit = document.elementFromPoint(rc.x + rc.width / 2, rc.y + rc.height / 2);
  return { cls: box.className, rc: [rc.x, rc.y, rc.width, rc.height].map(Math.round), z: cs.zIndex, op: cs.opacity, hit: hit && `${hit.tagName}.${hit.className}`.slice(0, 80), visibleOnTop: box.contains(hit) };
});
const steps = [];
for (let i = 0; i < 12; i++) {
  const next = await S.page.$('[data-testid="story2d-next"]');
  const endSkip = await S.page.$('[data-testid="ending2d-next"], [data-testid="ending2d-skip"]');
  if (next) { await next.click({ force: true }); steps.push('story-next'); }
  else if (await S.page.$('[data-testid="ending2d"]')) { await S.shot(`e04-ending-beat${i}-1280`); const n = await S.page.$('[data-testid="ending2d-next"]'); if (n) { await n.click({ force: true }); steps.push('ending-next'); } else break; }
  else if (await S.page.$('[data-testid="roll2d"]')) { await S.shot('e05-credits-roll-1280'); steps.push('roll'); break; }
  else { steps.push('none'); await S.shot(`e04-unknown-${i}-1280`); break; }
  await S.sleep(1500);
}
r.steps = steps;
r.text = (await S.text()).slice(0, 300);
return r;
