// Refresh the touched multi-beat story surface after the phone strip layout correction.
const fs = await import('node:fs/promises');
S.uiResults = JSON.parse(await fs.readFile('docs/pass3/ui-matrix.json', 'utf8'))
  .filter(row => !(row.touch && row.name === 'ending'));
const previousScreens = S.uiScreens;
S.uiScreens = S.uiScreens.filter(([name]) => name === 'ending');
const results=[];
for(const [w,h,dpr] of [[844,390,3],[667,375,2],[1024,768,2]]) for(const lang of ['en','tr']) for(const scale of [1,1.3]) {
  const config={w,h,dpr,touch:true,lang,scale,capture:(w===667&&lang==='tr'&&scale===1.3)||(w===1024&&lang==='en'&&scale===1)};
  results.push({ ...config, flagged: (await S.uiRun(config)).length });
}
S.uiScreens=previousScreens;
await fs.writeFile('docs/pass3/ui-matrix.json',JSON.stringify(S.uiResults,null,2));
return results;
