S.uiResults=[];
const waitForBattle=S.battle;
S.battle=async()=>{await waitForBattle();const errors=S.logs.filter(line=>/^(pageerror:|error:|HTTP |requestfailed:)/.test(line));if(errors.length)throw Error('Battle boot errors: '+errors.join('\n'));};
S.uiScreens=[['map',''],['brief','?screen=brief&island=5'],['endless','?screen=brief&island=5&pick=endless'],['heroes','?screen=heroes'],['herosel','?screen=herosel'],['market','?screen=market'],['workshop','?screen=workshop'],['logbook','?screen=logbook'],['feats','?screen=logbook&tab=feats'],['daily','?screen=daily'],['settings','?screen=settings'],['audio','?screen=settings&settab=audio'],['graphics','?screen=settings&settab=graphics'],['controls','?screen=settings&settab=controls'],['credits','?screen=credits'],['chapter','?screen=chaptertitle&chapter=4'],['ending','?screen=ending'],['endcredits','?screen=endcredits&at=0.5'],['chapterdone','?screen=chapterdone&chapter=4'],['campaign','?screen=campaign'],['story','?level=i02&story=intro']];
S.uiSeed=(scale)=>S.mk('i31',{market:{counters:{pass3:{earned:300,bought:{emberPot:2,frostLantern:1,skyPurse:1}}},loadout:['emberPot','frostLantern','skyPurse']}},{skyhold_isles_graphics_v1:JSON.stringify({uiScale:scale,fpsCap:30})});
S.uiRun=async(v)=>{
const out=[];
const initialSave=S.uiScreens[0]?.[0]==='ending'?{...S.uiSeed(v.scale),...S.mk('all')}:S.uiSeed(v.scale);
await S.open({...v,save:initialSave,url:null});
for(const [name,query] of S.uiScreens){
 if(name==='ending'&&S.page.url()!=='about:blank'){const data=S.mk('all');await S.page.evaluate(data=>localStorage.setItem('skyhold_isles_progress2d_v1',data.skyhold_isles_progress2d_v1),data);}
 await S.page.goto(`${S.BASE}/2d.html${(query||'?')+(query?'&':'')}lang=${v.lang}`,{waitUntil:'domcontentloaded'});
 await S.page.waitForSelector(name==='story'?'.pu-story':'[data-testid="worldmap2d"]',{timeout:60000});
 if(name==='ending')await S.page.waitForSelector('[data-testid="ending2d-next"]');
 if(name==='endcredits')await S.page.waitForSelector('[data-testid="roll2d-skip"]');
 await S.sleep(650);
 const audit=await S.audit();
 const checks=await S.page.evaluate(()=>{const overlays=[...document.querySelectorAll('.pu-overlay:not(.closing)')]; const root=overlays.at(-1)||document.querySelector('[data-testid="worldmap2d"]');const rows=[];
 for(const el of root.querySelectorAll('button,input,select')){const r=el.getBoundingClientRect(); const cs=getComputedStyle(el);if(!r.width||!r.height||cs.visibility==='hidden'||cs.display==='none'||el.disabled)continue;
 let scroll=false;for(let p=el.parentElement;p&&p!==root;p=p.parentElement){const st=getComputedStyle(p);if(['auto','scroll'].includes(st.overflowY)&&p.scrollHeight>p.clientHeight+2)scroll=true;}
 const issues=[]; if(!scroll&&(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth)&&!el.closest('.pu-map-scroll'))issues.push('outside');
 if(matchMedia('(pointer:coarse)').matches&&(r.width<39.5||r.height<39.5)&&!el.classList.contains('pu-ch-tab')&&!el.classList.contains('pu-brief-more'))issues.push('under40');
 if(issues.length)rows.push({id:el.dataset.testid,cls:el.className,text:el.textContent?.slice(0,80),rect:[r.x,r.y,r.width,r.height].map(Math.round),issues});
 }
 return {rows,overflow:document.documentElement.scrollWidth>innerWidth+2,raw:/\bundefined\b|\bNaN\b|\{[a-zA-Z]+\}/.test(root.innerText)};});
 const entry={...v,name,audit,checks,logs:S.logs.splice(0)};out.push(entry);S.uiResults.push(entry);await (await import('node:fs/promises')).writeFile('docs/pass3/ui-matrix.json',JSON.stringify(S.uiResults,null,2));
 if(v.capture&&['map','brief','heroes','market','settings','chapter','story','ending'].includes(name))await S.shot(`matrix-${v.w}-${v.lang}-${v.scale}-${name}`,{quality:60});
}
await (await import('node:fs/promises')).writeFile('docs/pass3/ui-matrix.json',JSON.stringify(S.uiResults,null,2));
return out.filter(x=>x.audit.length||x.checks.rows.length||x.checks.raw||x.checks.overflow||x.logs.length);
};

S.uiBattleRun=async(v)=>{
 await S.open({...v,save:S.uiSeed(v.scale),url:'?level=i02&lang='+v.lang});await S.battle();
 const out=[];
 const capture=async(name)=>{await S.sleep(350);const entry={...v,name,audit:await S.audit(),checks:await S.page.evaluate(()=>({canvas:window.__p0.textAudit(),hud:window.__p0.hudCheck()})),logs:S.logs.splice(0)};out.push(entry);S.uiResults.push(entry);await(await import('node:fs/promises')).writeFile('docs/pass3/ui-matrix.json',JSON.stringify(S.uiResults,null,2));if(v.capture&&['battle-hud','battle-pause','battle-win'].includes(name))await S.shot(`matrix-${v.w}-${v.lang}-${v.scale}-${name}`,{quality:60});};
 await capture('battle-hud');
 await S.page.evaluate(()=>window.__p0.setGold(2000));const pl=await S.page.evaluate(()=>window.__p0.plotScreen(2));await S.tap(pl.x,pl.y);await S.sleep(250);const token=(await S.state()).ring.tokens[0];if(token)await S.tap(token.x,token.y);await capture('battle-ring');
 if((await S.state()).ring.open)await S.page.keyboard.press('Escape');if(!(await S.state()).paused){const b=await S.page.evaluate(()=>window.__p0.state().buttons.pause);await S.tap(b.x,b.y);}await capture('battle-pause');
 await S.page.locator('[data-testid="pause2d-map"]').click();await capture('battle-confirm');await S.page.keyboard.press('Escape');await S.sleep(250);await S.page.locator('[data-testid="pause2d-resume"]').click();
 await S.page.locator('[data-testid="codex2d-open"]').click();await capture('battle-codex');await S.page.keyboard.press('Escape');await S.sleep(250);
 await S.page.evaluate(()=>window.__p0.forceEnd('won'));await S.sleep(500);await S.page.evaluate(()=>window.__p0.replay.step(60));await capture('battle-win');
 const retry=await S.page.evaluate(()=>window.__p0.state().end.buttons.find(b=>b.action==='retry'));await S.tap(retry.x,retry.y);await S.sleep(300);await S.page.evaluate(()=>window.__p0.forceEnd('lost'));await S.sleep(500);await S.page.evaluate(()=>window.__p0.replay.step(60));await capture('battle-loss');
 return out.filter(x=>x.audit.length||x.logs.length);
};

S.uiTitleRun=async(v)=>{
 await S.open({...v,save:S.uiSeed(v.scale),url:'?title=1&titlemenu=1&lang='+v.lang});await S.page.waitForFunction(()=>window.__title?.state().phase==='menu',null,{timeout:60000});await S.sleep(400);
 const entry={...v,name:'title-menu',audit:await S.audit(),checks:{},logs:S.logs.splice(0)};S.uiResults.push(entry);await(await import('node:fs/promises')).writeFile('docs/pass3/ui-matrix.json',JSON.stringify(S.uiResults,null,2));if(v.capture)await S.shot(`matrix-${v.w}-${v.lang}-${v.scale}-title`,{quality:60});return entry.audit.length||entry.logs.length?[entry]:[];
};
return 'ready';
