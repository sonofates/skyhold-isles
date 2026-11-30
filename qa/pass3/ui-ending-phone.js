const observe = process.argv.includes('--observe=1');
const rows = [];
const measure = () => S.page.evaluate(() => {
  const strip = document.querySelector('.pu-story-strip');
  const box = el => {const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom};};
  return {
    strip: {...box(strip), scrollTop:strip.scrollTop, scrollHeight:strip.scrollHeight, clientHeight:strip.clientHeight},
    revealed: document.querySelectorAll('.pu-panel:not(.pending)').length,
    panels: [...document.querySelectorAll('.pu-panel')].map(el => ({
      panel:box(el), painting:box(el.querySelector('.pu-vignette')), words:box(el.querySelector('.pu-panel-text')),
    })),
  };
});
for (const [w,h,dpr] of [[844,390,3],[667,375,2],[1024,768,2]]) for(const lang of ['en','tr']) for(const scale of [1,1.3]) {
  const save = {...S.uiSeed(scale), ...S.mk('all')};
  // Preserve interface size: the all-islands fixture sets progress, not graphics options.
  save.skyhold_isles_graphics_v1 = JSON.stringify({uiScale:scale,fpsCap:30});
  await S.open({w,h,dpr,touch:true,lang,save,url:`?screen=ending&lang=${lang}`});
  await S.page.waitForSelector('[data-testid="ending2d-next"]'); await S.sleep(600);
  const row={w,h,lang,scale,initial:await measure()};
  if(w===667&&lang==='tr'&&scale===1.3)row.screenshot=await S.shot(`ending-phone-${observe?'before':'after'}`);
  if (!observe) {
    for(const panel of row.initial.panels) {
      // Pending panels are deliberately scaled0.97 during reveal.
      if(panel.painting.h<60 || panel.words.bottom>panel.panel.bottom-3)throw Error('Collapsed/overflowed ending panel: '+JSON.stringify(row));
    }
    if(row.initial.strip.scrollHeight>row.initial.strip.clientHeight+2) {
      const cdp=await S.ctx.newCDPSession(S.page);
      const {x,y,w:sw,h:sh}=row.initial.strip;
      const tx=x+sw*.5, start=y+sh*.85, end=y+sh*.15;
      for(let swipe=0;swipe<4;swipe++) {
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tx,y:start}]});
        for(let i=1;i<=6;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:tx,y:start+(end-start)*i/6}]});await S.sleep(45);}
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await S.sleep(500);
        const progress=await measure();
        if(progress.revealed!==1)throw Error('Story swipe advanced a beat');
        if(progress.strip.scrollTop+progress.strip.clientHeight>=progress.strip.scrollHeight-3)break;
      }
      await cdp.detach();
      row.scrolled=await measure();
      if(row.scrolled.strip.scrollTop<=5||row.scrolled.revealed!==1)throw Error('Story swipe did not scroll, or advanced a beat: '+JSON.stringify(row));
      if(row.scrolled.strip.scrollTop+row.scrolled.strip.clientHeight<row.scrolled.strip.scrollHeight-3)throw Error('Story tail was not reachable by touch: '+JSON.stringify(row));
      if(w===667&&lang==='tr'&&scale===1.3)row.scrolledShot=await S.shot('ending-phone-scrolled-after');
    }
    for(let beat=2;beat<=3;beat++) {
      await S.page.locator('[data-testid="ending2d-next"]').tap();
      await S.sleep(450);
      const state=await measure();
      if(state.revealed!==beat)throw Error(`Ending expected beat${beat}: ${JSON.stringify(state)}`);
      if(state.strip.scrollTop>1)throw Error('New story beat did not start at its painting: '+JSON.stringify(state));
    }
    await S.page.locator('[data-testid="ending2d-next"]').tap();
    await S.page.waitForSelector('[data-testid="roll2d-skip"]');
    row.credits=true;
  }
  rows.push(row);
  await(await import('node:fs/promises')).writeFile(`docs/pass3/ui-ending-phone-${observe?'before':'after'}.json`,JSON.stringify(rows,null,2));
}
return rows;
