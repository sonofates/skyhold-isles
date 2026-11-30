const observe=process.argv.includes('--observe=1');
const rows=[];
for(const lang of ['en','tr']) {
  await S.open({w:1024,h:768,dpr:2,touch:true,lang,save:S.uiSeed(1.3),url:null});
  for(const [name,query] of [['heroes','?screen=heroes'],['brief','?screen=brief&island=5'],['endless','?screen=brief&island=5&pick=endless'],['controls','?screen=settings&settab=controls']]) {
    await S.page.goto(S.BASE+'/2d.html'+query+'&lang='+lang,{waitUntil:'domcontentloaded'});
    await S.page.waitForSelector('[data-testid="worldmap2d"]');await S.sleep(650);
    const row={lang,name,audit:await S.audit()};
    if(lang==='tr'&&name!=='endless')row.screenshot=await S.shot(`tablet-${name}-tr130-${observe?'before':'after'}`,{quality:60});
    row.layout=await S.page.evaluate(()=>{const selectors=['.pu-brief-main','.pu-brief-side','.pu-loadout','.pu-brief-body','.pu-hero-tree-head','.pu-hero-tree-grid'];const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};return selectors.map(selector=>({selector,rects:[...document.querySelectorAll(selector)].map(rect)}));});
    rows.push(row);
  }
}
await(await import('node:fs/promises')).writeFile(`docs/pass3/ui-tablet-layout-${observe?'before':'after'}.json`,JSON.stringify(rows,null,2));
const failures=rows.flatMap(row=>row.audit.filter(p=>p.kind==='overlap'||p.kind==='overflow').map(p=>({lang:row.lang,name:row.name,...p})));
if(!observe&&failures.length)throw Error('Tablet layout: '+JSON.stringify(failures));
return rows;
