// Final copy change: recheck the longer three-star label at every requested viewport/locale/scale.
const results=[];
for(const [w,h,dpr,touch] of [[1920,1080,1,false],[1280,800,1,false],[844,390,3,true],[667,375,2,true],[1024,768,2,true]]) {
  for(const lang of ['en','tr']) for(const scale of [1,1.3]) {
    await S.open({w,h,dpr,touch,lang,save:S.uiSeed(scale),url:`?screen=brief&island=5&lang=${lang}`});
    await S.page.waitForSelector('[data-testid="brief2d-play"]');await S.sleep(500);
    const result=await S.page.evaluate(()=>({
      label:document.querySelector('.pu-brief-goal').textContent,
      counts:[...document.querySelectorAll('.pu-beltchip-uses')].map(el=>el.textContent),
      slots:[...document.querySelectorAll('.pu-beltchip-slot')].map(el=>el.getAttribute('aria-label')),
      loadout:(()=>{const body=document.querySelector('.pu-brief-body').getBoundingClientRect(),row=document.querySelector('.pu-loadout').getBoundingClientRect(),info=document.querySelector('.pu-brief-info').getBoundingClientRect();return{bodyTop:body.top,infoTop:info.top,bodyBottom:body.bottom,loadoutBottom:row.bottom};})(),
      sealGaps:[...document.querySelectorAll('.pu-mode')].map(el=>el.querySelector('.pu-mode-text').getBoundingClientRect().left-el.querySelector('.pu-mode-seal > .pu-round').getBoundingClientRect().right),
    }));
    if(result.label!==(lang==='tr'?'Üç yıldızlı savunma':'Three-star defense'))throw Error(`Wrong three-star briefing label: ${JSON.stringify(result)}`);
    if(result.counts.join()!=='1,1,1')throw Error(`Briefing must show the Normal per-run cap, not stock: ${JSON.stringify(result)}`);
    if(result.loadout.loadoutBottom>result.loadout.bodyBottom+1)throw Error(`Longer label pushes loadout below the fold: ${w} ${lang} ${scale} ${JSON.stringify(result)}`);
    if(result.loadout.infoTop<result.loadout.bodyTop-1)throw Error(`Briefing starts above its scroller: ${JSON.stringify(result)}`);
    if(result.sealGaps.some(gap=>gap<4))throw Error(`Mode seal paints over its label: ${JSON.stringify(result)}`);
    const audit=await S.audit();
    if(audit.some(p=>/brief-goal/.test(p.at)))throw Error(`Three-star caption is clipped: ${JSON.stringify(audit)}`);
    const row={w,h,dpr,touch,lang,scale,...result,audit};
    if((w===1920&&lang==='en'&&scale===1)||(w===667&&lang==='tr'&&scale===1.3)||(w===844&&scale===1.3))row.screenshot=await S.shot(`u17-brief-${w}-${lang}-${scale}`);
    results.push(row);
  }
}
return results;
