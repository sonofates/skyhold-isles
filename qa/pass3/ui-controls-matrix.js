const fs=await import('node:fs/promises');
S.uiResults=JSON.parse(await fs.readFile('docs/pass3/ui-matrix.json','utf8')).filter(row=>!([667,844].includes(row.w)&&row.name==='controls'));
const previousScreens=S.uiScreens;
S.uiScreens=S.uiScreens.filter(([name])=>name==='controls');
const results=[];
for(const [w,h,dpr] of [[844,390,3],[667,375,2]])for(const lang of ['en','tr'])for(const scale of [1,1.3]) {
  const config={w,h,dpr,touch:true,lang,scale,capture:false};
  const flags=await S.uiRun(config);
  const problems=flags.flatMap(row=>row.audit.filter(p=>p.kind==='overlap'||p.kind==='overflow'));
  if(problems.length)throw Error('Phone Controls layout: '+JSON.stringify({config,problems}));
  results.push({...config,flagged:flags.length});
  if(w===667&&lang==='tr'&&scale===1.3)await S.shot('controls-phone-tr130-final',{quality:60});
}
S.uiScreens=previousScreens;
await fs.writeFile('docs/pass3/ui-matrix.json',JSON.stringify(S.uiResults,null,2));
return results;
