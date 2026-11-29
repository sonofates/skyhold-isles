// Play the rest of the tutorial island with real gold: build archers/cannons near the path, upgrade, call waves.
const log = await S.page.evaluate(async () => {
  const p = window.__p0;
  const plan = [[5, 'archer'], [10, 'cannon'], [12, 'archer'], [8, 'archer'], [11, 'cannon'], [21, 'archer'], [6, 'archer'], [9, 'frost']];
  const out = [];
  let k = 0;
  for (let i = 0; i < 400; i++) {
    const s = p.state();
    if (s.outcome !== 'ongoing') break;
    if (k < plan.length) {
      const before = s.towers.length;
      p.replay.cmd({ k: 'build', plot: plan[k][0], type: plan[k][1] });
      if (p.state().towers.length > before) { out.push(`w${s.wave} build ${plan[k][1]}@${plan[k][0]} gold ${s.gold}`); k++; }
    } else {
      for (const t of s.towers) {
        const g = p.state().gold;
        p.replay.cmd({ k: 'upgrade', id: t.id });
        if (p.state().gold < g) out.push(`w${s.wave} upgrade ${t.type}@${t.plot}`);
      }
    }
    if (s.waveState === 'betweenWaves') p.replay.cmd({ k: 'wave' });
    p.replay.step(20);
    await new Promise((r) => setTimeout(r, 5));
  }
  return out;
});
await S.sleep(3000);
await S.shot('c31-end-tr-1280');
return { log: log.slice(-20), n: log.length, cs: await S.cs(), text: await S.text(), buttons: await S.buttons(), audit: await S.audit() };
