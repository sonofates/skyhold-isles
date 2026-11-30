const out=[];const observe=process.argv.includes('--observe=1');
const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y));
for(const [w,h,dpr] of [[844,390,3],[667,375,2]]) for(const lang of ['en','tr']) for(const scale of [1,1.3]) {
 await S.open({w,h,dpr,touch:true,lang,save:S.uiSeed(scale),url:`?lang=${lang}`});
 await S.page.waitForSelector('[data-testid="map2d-market-new"]');await S.sleep(600);
 const samples=[];
 for(let i=0;i<4;i++) {
  const row=await S.page.evaluate(()=>{const box=selector=>{const el=document.querySelector(selector);if(!el||!el.getClientRects().length)return null;const r=el.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom};};return {badge:box('[data-testid="map2d-market-new"]'),wallet:box('[data-testid="map2d-crystals"]'),caption:box('[data-testid="map2d-market"] .pu-round-label'),tight:document.querySelector('.pu-topbar-right').classList.contains('tight')};});
  row.walletOverlap=overlap(row.badge,row.wallet);row.captionOverlap=row.caption?overlap(row.badge,row.caption):0;samples.push(row);await S.sleep(600);
 }
 const result={w,h,lang,scale,samples};
 if(w===844&&lang==='tr'&&scale===1.3)result.screenshot=await S.shot(`market-badge-844-tr130-${observe?'before':'after'}`);
 if(!observe&&samples.some(row=>row.walletOverlap>0.5||row.captionOverlap>0.5))throw Error(`Market badge collision: ${JSON.stringify(result)}`);
 out.push(result);
}
await(await import('node:fs/promises')).writeFile(`docs/pass3/ui-map-badges-${observe?'before':'after'}.json`,JSON.stringify(out,null,2));
return out;
