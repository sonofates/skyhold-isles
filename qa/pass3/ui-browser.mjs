// Production pass3 UI runner: one Chromium, one page, sequential matrix and player steps.
// python3 qa/withPreview.py --port=4481 node qa/pass3/ui-browser.mjs --from=0 --to=20
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { auditPage } from '../uiAuditLib.mjs';
const arg=k=>process.argv.find(v=>v.startsWith(`--${k}=`))?.slice(k.length+3);
const BASE=arg('base')??'http://127.0.0.1:4481';
const OUT='docs/pass3/shots/ui';await mkdir(OUT,{recursive:true});
const cachedShells=()=>{const paths=[];for(const base of [process.env.PLAYWRIGHT_BROWSERS_PATH,`${homedir()}/.cache/ms-playwright`].filter(Boolean)){if(!existsSync(base))continue;for(const d of readdirSync(base).filter(x=>x.startsWith('chromium_headless_shell-')).sort().reverse())for(const bin of ['chrome-headless-shell-linux64/chrome-headless-shell','chrome-linux/headless_shell']){const p=`${base}/${d}/${bin}`;if(existsSync(p))paths.push(p);}}return paths;};
// Some cached shells cannot create WebGL on Hermes. Probe before the game, then close that
// browser before trying another cache entry. Never audit a silent Canvas fallback as gameplay.
const launch=async()=>{
 const envPath='docs/pass3/ui-browser-env.json';
 const previous=existsSync(envPath)?JSON.parse(await readFile(envPath,'utf8')).executablePath:null;
 const candidates=arg('chromium')?[arg('chromium')]:[...new Set([...(previous&&existsSync(previous)?[previous]:[]),...(existsSync(chromium.executablePath())?[undefined]:[]),...cachedShells()])];
 for(const executablePath of candidates){
  const candidate=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--use-gl=angle',`--use-angle=${arg('angle')??'swiftshader'}`,'--enable-unsafe-swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
  const probe=await candidate.newPage();
  const supports=await probe.evaluate(()=>{const c=document.createElement('canvas');const gl=c.getContext('webgl2',{stencil:true});return !!gl?.getContextAttributes()?.stencil;});
  await probe.close();
  if(supports){await writeFile(envPath,JSON.stringify({version:candidate.version(),executablePath:executablePath??null},null,2));console.log(`WebGL browser: ${candidate.version()} (${executablePath??'default'})`);return candidate;}
  await candidate.close();console.log(`No WebGL in ${executablePath??'default'}; trying next cached shell`);
 }
 throw Error('No cached Chromium can create WebGL on Hermes');
};
const browser=await launch();
const S={browser,BASE,vars:{},logs:[],touch:false,ctx:null,page:null,sleep:ms=>new Promise(r=>setTimeout(r,ms))};
S.open=async(o={})=>{
 if(S.ctx)await S.ctx.close();S.touch=!!o.touch;
 S.ctx=await browser.newContext({viewport:{width:o.w??1280,height:o.h??800},deviceScaleFactor:o.dpr??1,isMobile:S.touch,hasTouch:S.touch,locale:o.lang==='tr'?'tr-TR':'en-US'});
 await S.ctx.addInitScript(save=>{if(sessionStorage.getItem('pass3-seeded'))return;sessionStorage.setItem('pass3-seeded','1');localStorage.clear();for(const[k,v]of Object.entries(save??{}))localStorage.setItem(k,v);},o.save??{});
 S.page=await S.ctx.newPage();S.page.setDefaultTimeout(60000);
 S.page.on('console',m=>{if(['warning','error'].includes(m.type()))S.logs.push(`${m.type()}: ${m.text().slice(0,400)}`)});
 S.page.on('pageerror',e=>S.logs.push('pageerror: '+(e.stack??e.message)));
 S.page.on('response',r=>{if(r.status()>=400)S.logs.push(`HTTP ${r.status()} ${r.url()}`)});
 S.page.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ERR_ABORTED'))S.logs.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`)});
 if(o.url!==null)await S.page.goto(BASE+'/2d.html'+(o.url??''),{waitUntil:'domcontentloaded'});
 return S.page;
};
S.shot=async(name,o={})=>{const path=`${OUT}/${name}.jpg`;await S.page.screenshot({path,type:'jpeg',quality:o.quality??65,scale:'css',timeout:60000});return path;};
S.audit=async()=>(await S.page.evaluate(auditPage,{})).problems;
S.state=()=>S.page.evaluate(()=>window.__p0?.state());
S.text=()=>S.page.locator('body').innerText();
S.tap=(x,y)=>S.touch?S.page.touchscreen.tap(x,y):S.page.mouse.click(x,y);
const Fn=Object.getPrototypeOf(async()=>{}).constructor;
const run=async path=>new Fn('S',await readFile(path,'utf8'))(S);
try{
 await run('qa/auditSteps/f00.js');await run('qa/pass3/ui-matrix-helpers.js');
 const from=Number(arg('from')??0),to=Number(arg('to')??20);
 if(from)S.uiResults=JSON.parse(await readFile('docs/pass3/ui-matrix.json','utf8'));
 const configs=[...[ [1920,1080,1,false],[1280,800,1,false],[844,390,3,true],[667,375,2,true],[1024,768,2,true] ].flatMap(([w,h,dpr,touch])=>['en','tr'].flatMap(lang=>[1,1.3].map(scale=>({w,h,dpr,touch,lang,scale,capture:(w===667&&lang==='tr'&&scale===1.3)||(w===1024&&lang==='en'&&scale===1)||(w===1920&&lang==='en'&&scale===1)}))))];
 if(from)S.uiResults=S.uiResults.filter(r=>configs.slice(0,from).some(v=>v.w===r.w&&v.h===r.h&&v.lang===r.lang&&v.scale===r.scale));
 for(let i=from;i<to;i++){const start=Date.now();const flags=[...await S.uiTitleRun(configs[i]),...await S.uiRun(configs[i]),...await S.uiBattleRun(configs[i])];console.log(JSON.stringify({index:i,...configs[i],flagged:flags.length,ms:Date.now()-start}));}
 if(arg('steps')){const results=[];for(const path of arg('steps').split(',')){const result=await run(path);results.push({path,viewport:S.page.viewportSize(),touch:S.touch,result,logs:S.logs.splice(0)});await writeFile(`docs/pass3/ui-${arg('report')??'playerflows'}.json`,JSON.stringify(results,null,2));console.log(`PASS ${path}`);}}
}catch(e){if(S.page){await S.shot(`failure-${arg('report')??'matrix'}`).catch(()=>{});await writeFile(`docs/pass3/ui-failure-${arg('report')??'matrix'}.json`,JSON.stringify({error:String(e),logs:S.logs,dom:await S.page.locator('body').innerText().catch(()=>''),state:await S.state().catch(()=>null),htmlClass:await S.page.locator('html').getAttribute('class').catch(()=>''),sheets:await S.page.locator('.pu-sheet').evaluateAll(els=>els.map(el=>({cls:el.className,parent:el.parentElement?.className,visibility:getComputedStyle(el).visibility,display:getComputedStyle(el).display}))).catch(()=>[])},null,2));}console.error(e);process.exitCode=1;}
finally{await browser.close();}
