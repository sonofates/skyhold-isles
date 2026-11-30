// Recheck only the three phone surfaces changed after the full phone matrix.
// Keep the already verified screens, then replace these states in all eight phone configs.
const fs = await import('node:fs/promises');
const changed = new Set(['title-menu', 'map', 'heroes']);
S.uiResults = JSON.parse(await fs.readFile('docs/pass3/ui-matrix.json', 'utf8'))
  .filter(row => !([667, 844].includes(row.w) && changed.has(row.name)));
const previousScreens = S.uiScreens;
S.uiScreens = S.uiScreens.filter(([name]) => changed.has(name));
const results = [];
for (const [w, h, dpr] of [[844, 390, 3], [667, 375, 2]]) {
  for (const lang of ['en', 'tr']) for (const scale of [1, 1.3]) {
    const config = {w, h, dpr, touch: true, lang, scale, capture: w === 667 && lang === 'tr' && scale === 1.3};
    const flags = [...await S.uiTitleRun(config), ...await S.uiRun(config)];
    results.push({ ...config, flagged: flags.length });
  }
}
S.uiScreens = previousScreens;
await fs.writeFile('docs/pass3/ui-matrix.json', JSON.stringify(S.uiResults, null, 2));
return results;
