// Run after build:api, build:demo and vite build --outDir qa-out/web.
import { createServer } from 'node:http';
import { Buffer } from 'node:buffer';
import { log } from 'node:console';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { validEvent } from '../../.challenge/telemetry.mjs';

const mime = { '.js':'text/javascript','.webp':'image/webp','.css':'text/css','.html':'text/html',
  '.json':'application/json','.woff2':'font/woff2','.otf':'font/otf' };
let root = resolve('dist-demo');
const batches = [], errors = [];
const server = createServer(async (req, res) => {
  try {
    const url = new globalThis.URL(req.url, origin);
    if (url.pathname === '/api/telemetry') {
      const parts = [];
      for await (const data of req) parts.push(data);
      const {events} = JSON.parse(Buffer.concat(parts).toString());
      batches.push(events);
      log('received batch',batches.length,events.length);
      if (req.headers.cookie || req.headers.referer || !events.every(validEvent)) errors.push('bad request');
      res.writeHead(batches.length === 1 ? 503 : 204).end();
      return;
    }
    const f = resolve(root, '.' + url.pathname);
    assert.ok(f.startsWith(root+'/'));
    const file = await readFile(f);
    res.setHeader('Content-Type', mime[extname(f)] ?? 'application/octet-stream');
    res.end(file);
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0,'127.0.0.1',done));
const origin = 'http://127.0.0.1:'+server.address().port;
const browser = await chromium.launch({ args:['--enable-unsafe-swiftshader'] });
const open = async mobile => {
  const context = await browser.newContext({viewport:{width:1100,height:650}, hasTouch:mobile, isMobile:mobile});
  const page = await context.newPage();
  await page.context().addCookies([{name:'unrelated',value:'never-send',url:origin}]);
  page.on('pageerror',e => { log(e.message); errors.push(e.message); });
  await page.goto(origin+'/2d.html?level=i01&lang=en');
  return page;
};
const queued = () => new Promise(resolve => {
  const r=globalThis.indexedDB.open('skyhold-battle-outbox');
  r.onsuccess=()=>{
    const read=r.result.transaction('pending').objectStore('pending').getAll();
    read.onsuccess=()=>{r.result.close(); resolve(read.result);};
  };
});
try {
  const demo=await open(true);
  await demo.waitForSelector('#stage[data-ready]');
  await demo.context().setOffline(true);
  await demo.keyboard.press('n');
  await demo.getByText('Start anyway',{exact:true}).click();
  await demo.keyboard.press('3');
  await demo.waitForSelector('dialog .story',{timeout:120000});
  await demo.waitForTimeout(500);
  const saved=await demo.evaluate(queued);
  assert.equal(saved.length,1);
  assert.equal(saved[0].event.device,'mobile');
  assert.equal(saved[0].event.edition,'demo');
  assert.equal(saved[0].event.outcome,'lost');
  assert.ok(saved[0].event.firstLeak && saved[0].event.seconds>0);
  assert.equal(batches.length,0);
  log('Offline demo defeat recorded, result visible without network');
  // Close the page offline. A new tab on the menu must drain the durable queue.
  const ctx=demo.context();
  await demo.close();
  await ctx.setOffline(false);
  const menu=await ctx.newPage();
  menu.on('pageerror',e=>log(e.message));
  menu.on('requestfailed',r=>log('failed',r.url().split('?')[0],r.failure()));
  const ack=menu.waitForResponse(r=>r.url().endsWith('/api/telemetry') && r.status()===204);
  await menu.goto(origin+'/2d.html');
  await menu.waitForTimeout(2000);
  log('menu',await menu.evaluate(()=>globalThis.navigator.onLine),(await menu.evaluate(queued)).length);
  await ack;
  assert.deepEqual(batches[0],batches[1]);
  assert.deepEqual(batches[0],[saved[0].event]);
  await menu.waitForTimeout(400);
  assert.equal((await menu.evaluate(queued)).length,0);
  await ctx.close();
  log('Offline queue survived navigation and a 503, retried identical event, then drained');
  root=resolve('qa-out/web');
  const full=await open(false);
  await full.waitForFunction(()=>globalThis.__p0?.replay);
  await full.context().setOffline(true);
  await full.evaluate(()=>{
    const run=globalThis.__p0.replay;
    for (let i=0;i<2;i++){
      if(i) run.restart();
      run.cmd({k:'build',plot:0,type:'archer'});
      const t=globalThis.__p0.spec().towers[0];
      run.cmd({k:'upgrade',id:t.id});
      run.cmd({k:'wave'});
      for (let k=0; k<24 && globalThis.__p0.state().outcome==='ongoing'; k++) run.step(200);
      run.step(12);
      if (!globalThis.__p0.state().replay.last) throw new Error('Battle did not finish');
    }
  });
  await full.waitForTimeout(500);
  const pending=await full.evaluate(queued);
  assert.equal(pending.length,2);
  const received=full.waitForResponse(r=>r.url().endsWith('/api/telemetry') && r.status()===204);
  await full.context().setOffline(false);
  await received;
  const last=batches.at(-1);
  assert.equal(last.length,2);
  assert.equal(last[0].session,last[1].session);
  assert.notEqual(last[0].id,last[1].id);
  assert.notEqual(last[0].session,batches[0][0].session);
  for(const e of last) {
    assert.equal(e.edition,'full');
    assert.equal(e.device,'desktop');
    assert.deepEqual(e.towers,[{plot:0,type:'archer',tier:2}]);
  }
  const matched=await full.evaluate(()=>{
    const replay=globalThis.__p0.replay;
    if (!replay.start()) return false;
    replay.step(4800);
    return globalThis.__p0.state().replay.matched;
  });
  assert.equal(matched,true);
  await full.waitForTimeout(650);
  assert.equal(batches.length,3);
  assert.deepEqual(errors,[]);
  log('Full web batched two real battles in one session, ignored replay, omitted cookies and referrers');
} finally {
  await browser.close();
  server.close();
}
