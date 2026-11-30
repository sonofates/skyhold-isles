// Diagnose desktop 130% sheet action clipping separately from actual scroll/key reachability.
const out = [];
const check = (ok, message) => { if (!ok) throw Error(message); };
const measure = testid => S.page.evaluate(id => {
  const button = document.querySelector(`[data-testid="${id}"]`);
  const rect = button.getBoundingClientRect();
  const box = r => [r.x,r.y,r.width,r.height].map(n => Math.round(n*10)/10);
  const clips = [];
  const scrollers = [];
  for (let el=button.parentElement;el && el!==document.body;el=el.parentElement) {
    const cs=getComputedStyle(el),r=el.getBoundingClientRect();
    const top=r.top+el.clientTop,bottom=top+el.clientHeight;
    if(cs.overflowY!=='visible' && (rect.top<top-1 || rect.bottom>bottom+1)) clips.push(el.dataset.testid || el.className);
    if(/auto|scroll/.test(cs.overflowY) && el.scrollHeight>el.clientHeight+1) scrollers.push({class:el.className,top:Math.round(el.scrollTop),height:el.clientHeight,total:el.scrollHeight,rect:box(r)});
  }
  const viewportFits=rect.left>=0 && rect.top>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight;
  const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
  return {text:button.innerText,disabled:button.disabled,rect:box(rect),clips,scrollers,viewportFits,fullyVisible:viewportFits&&!clips.length,centerHit:hit===button || button.contains(hit),focus:document.activeElement?.dataset.testid};
},testid);
const keyboardReach = async testid => {
  for(let i=0;i<18;i++) {
    if(await S.page.evaluate(id => document.activeElement?.dataset.testid===id,testid)) return i;
    await S.page.keyboard.press('Tab');
  }
  throw Error(`Tab cannot reach ${testid}`);
};
let shots=0;
for(const [w,h] of [[1920,1080],[1280,800]]) {
  await S.open({w,h,lang:'tr',save:S.uiSeed(1.3),url:null});
  // Record when the real loader consumes the preload, without changing request semantics.
  await S.page.addInitScript(() => {
    window.__pass3ManifestCalls=[];
    const original=window.fetch;
    window.fetch=function(input,init) {
      const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;
      if(url.includes('/art2d/manifest.json')) window.__pass3ManifestCalls.push(Math.round(performance.now()));
      return original.call(this,input,init);
    };
  });
  await S.page.goto(S.BASE+'/2d.html?screen=herosel&lang=tr',{waitUntil:'domcontentloaded'});
  await S.page.waitForSelector('[data-testid="hero2d-choose"]');await S.sleep(650);
  const hero={w,h,screen:'herosel',initial:await measure('hero2d-choose')};
  // The default Bran action is disabled. Wren exposes the real, enabled Choose action.
  await S.page.locator('[data-testid="hero2d-tab-wren"]').focus();
  await S.page.keyboard.press('Enter');await S.sleep(250);
  hero.enabled=await measure('hero2d-choose');
  check(!hero.enabled.disabled,'Wren can be chosen in the progressed fixture');
  if(!hero.enabled.fullyVisible && shots<2) { await S.shot(`scroll-${w}-tr-130-herosel`);shots++; }
  await S.page.locator('[data-testid="hero2d-choose"]').scrollIntoViewIfNeeded();
  hero.scrolled=await measure('hero2d-choose');
  check(hero.scrolled.fullyVisible && hero.scrolled.centerHit,'Hero Choose is reachable by scrolling');
  await S.page.locator('[data-testid="hero2d-select"] .pu-sheet-body').evaluate(el => {el.scrollTop=0;});
  await S.page.locator('[data-testid="hero2d-tab-wren"]').focus();
  hero.tabs=await keyboardReach('hero2d-choose');await S.sleep(350);
  hero.keyboard=await measure('hero2d-choose');
  check(hero.keyboard.fullyVisible,'Keyboard navigation reveals Hero Choose');
  await S.page.keyboard.press('Enter');
  await S.page.waitForSelector('[data-testid="hero2d-select"]',{state:'detached'});
  hero.selected=await S.page.evaluate(() => JSON.parse(localStorage.getItem('skyhold_isles_progress2d_v1')).progress.heroes.selectedHero);
  check(hero.selected==='wren','Enter commits the selected hero');out.push(hero);

  await S.page.evaluate(save => localStorage.setItem('skyhold_isles_progress2d_v1',save.skyhold_isles_progress2d_v1),S.mk('all',{campaignComplete:true}));
  await S.page.goto(S.BASE+'/2d.html?screen=ending&lang=tr',{waitUntil:'domcontentloaded'});
  await S.page.waitForSelector('[data-testid="ending2d-next"]');await S.sleep(650);
  const ending={w,h,screen:'ending',initial:await measure('ending2d-next')};
  if(!ending.initial.fullyVisible && shots<2) { await S.shot(`scroll-${w}-tr-130-ending`);shots++; }
  await S.page.locator('[data-testid="ending2d-next"]').scrollIntoViewIfNeeded();
  ending.scrolled=await measure('ending2d-next');
  check(ending.scrolled.fullyVisible && ending.scrolled.centerHit,'Ending Next is reachable by scrolling');
  await S.page.locator('[data-testid="ending2d"] .pu-sheet-body').evaluate(el => {el.scrollTop=0;});
  // Move from the story content into its actions with the actual keyboard navigation handler.
  await S.page.locator('[data-testid="ending2d-skip"]').focus();
  ending.tabs=await keyboardReach('ending2d-next');await S.sleep(1200);
  ending.keyboard=await measure('ending2d-next');
  check(ending.keyboard.fullyVisible,'Keyboard navigation reveals Ending Next: '+JSON.stringify(ending.keyboard));
  const before=await S.page.locator('[data-testid="ending2d"] .pu-panel.current').getAttribute('data-beat');
  await S.page.keyboard.press('Enter');
  await S.page.waitForFunction(previous => document.querySelector('[data-testid="ending2d"] .pu-panel.current')?.getAttribute('data-beat')!==previous,before);
  ending.beat=await S.page.locator('[data-testid="ending2d"] .pu-panel.current').getAttribute('data-beat');
  check(ending.beat==='1','Enter advances the ending to its second beat');out.push(ending);
}
await S.page.goto(S.BASE+'/2d.html?screen=campaign&lang=tr',{waitUntil:'domcontentloaded'});
await S.page.waitForSelector('[data-testid="campaign2d-go"]');await S.sleep(650);
out.push({screen:'campaign',manifest:await S.page.evaluate(() => ({
  consumedAt:window.__pass3ManifestCalls,
  resources:performance.getEntriesByType('resource').filter(r=>r.name.includes('/art2d/manifest.json')).map(r=>({initiator:r.initiatorType,start:Math.round(r.startTime),end:Math.round(r.responseEnd),bytes:r.transferSize})),
  loadEventEnd:Math.round(performance.getEntriesByType('navigation')[0]?.loadEventEnd ?? 0),
}))});
return out;
