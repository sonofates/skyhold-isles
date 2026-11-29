S.cs = async () => S.page.evaluate(() => {
  const s = window.__p0?.state?.();
  if (!s) return null;
  return { gold: s.gold, lives: s.lives, wave: s.wave, ws: s.waveState, paused: s.paused, speed: s.speed, out: s.outcome, en: s.enemies, towers: s.towers.map((t) => `${t.type ?? t.kind}@${t.plot}:L${t.level ?? t.tier}`), ring: s.ring.open ? s.ring.mode : null, hero: s.hero && `${s.hero.state} hp${Math.round(s.hero.hp)}/${s.hero.maxHp} L${s.hero.level}`, ab: s.abilities.map((a) => `${a.id}:${a.ready ? 'R' : Math.ceil(a.cooldown)}${a.usable ? '' : '(u0)'}`), end: s.end && JSON.stringify(s.end).slice(0, 300) };
});
for (let i = 0; i < 3; i++) {
  const b = await S.page.$('[data-testid="story2d-next"]');
  if (!b) break;
  await b.click({ force: true });
  await S.sleep(1300);
  await S.shot(`c13-story-beat${i + 2}-tr-1280`);
}
await S.sleep(2500);
await S.shot('c14-battle-start-tr-1280');
return { cs: await S.cs(), buttons: await S.buttons(), text: await S.text(), audit: await S.audit(), canvas: await S.page.evaluate(() => window.__p0?.textAudit?.() ?? []) };
