const fs=await import('node:fs/promises');
const changed=new Set(['heroes','brief','endless','controls']);
S.uiResults=JSON.parse(await fs.readFile('docs/pass3/ui-matrix.json','utf8')).filter(row=>!(row.w===1024&&changed.has(row.name)));
const previousScreens=S.uiScreens;
S.uiScreens=S.uiScreens.filter(([name])=>changed.has(name));
const results=[];
for(const lang of ['en','tr'])for(const scale of [1,1.3]) {
  const config={w:1024,h:768,dpr:2,touch:true,lang,scale,capture:lang==='en'&&scale===1};
  results.push({...config,flagged:(await S.uiRun(config)).length});
}
S.uiScreens=previousScreens;
await fs.writeFile('docs/pass3/ui-matrix.json',JSON.stringify(S.uiResults,null,2));
return results;
