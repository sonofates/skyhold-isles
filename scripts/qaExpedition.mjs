/* global process, console, URL, localStorage, window */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const arg = key => process.argv.find(x => x.startsWith('--' + key + '='))?.split('=')[1];
const base = arg('base') || 'http://127.0.0.1:4693';
const out = arg('out') || '.review';
const web = process.argv.includes('--web');
mkdirSync(out, { recursive: true });
const key = 'skyhold_isles_progress2d_v1';
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale:'tr-TR' });
page.setDefaultTimeout(26000);
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if(m.type() === 'error') console.log('console', m.text().slice(0,150)); });
const test = id => page.getByTestId(id);
const go = q => page.goto(new URL('/2d.html?' + q, base).href);
const snap = async name => {
  await page.waitForTimeout(700);
  await page.screenshot({path:out + '/u5-' + name + '.jpg',quality:90});
};
const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).progress,key);
const last = async () => (await read()).expedition?.last;
const open = async () => {
  await go('screen=logbook&tab=voyage');
  await test('voyage').waitFor();
};
const enter = async id => {
  await test('voyage-play-' + id).click();
  await page.waitForFunction(() => window.__p0?.mode === 'play',null,{timeout:60000});
  assert.equal(new URL(page.url()).searchParams.get('level'),id);
  await page.waitForTimeout(350);
};
const end = async (result,stop) => {
  await page.evaluate(o => window.__p0.forceEnd(o),result);
  if(result==='won') await page.waitForFunction(([k,n])=>JSON.parse(localStorage.getItem(k)).progress.expedition.last.stars.length===n,[key,stop]);
  await page.waitForTimeout(850);
};
const back = async () => {
  await page.evaluate(()=>window.__p0.menu());
  await test('map2d-voyage').waitFor();
  await open();
};
const seed = async () => {
  await go('screen=logbook');
  await test('logbook2d').waitFor();
  assert.equal(await test('lb2d-tab-voyage').count(),0);
  await page.evaluate(k=>{
    const ids=['l1c', ...Array.from({length:54},(_,i)=>'i'+String(i+1).padStart(2,'0'))];
    const wins=ids.map((_,i)=>Number(i<=45));
    const progress={unlockedLevelIndex:46,clears:wins,bestStars:wins.map(n=>n*3),challengeClears:ids.map(id=>id==='i09'?['silentSkies','ironTide']:[])};
    localStorage.setItem(k,JSON.stringify({ids,progress}));
  },key);
};
try {
  await seed();
  if(web) {
    for(const desktop of [1,0]){
      if(!desktop)await page.setViewportSize({width:844,height:390});
      await go('screen=logbook&tab=voyage&desktop='+desktop);
      await test('logbook2d').waitFor();
      for(const id of ['voyage','lb2d-tab-voyage','map2d-voyage'])assert.equal(await test(id).count(),0);
      console.log('Web desktop='+desktop+' has no voyage UI');
    }
    await go('level=i03&voyage=invalid&desktop=1');
    await test('map2d-logbook').waitFor();
    assert.equal((await read()).expedition,undefined);
  } else {
    await go('screen=map');
    await test('map2d-voyage').waitFor();
    await snap('map');
    await test('map2d-voyage').click();
    await test('voyage').waitFor();
    await snap('start');
    assert.equal(await test('goal-EXP_I09_MASTERY').getAttribute('data-earned'),'true');
    const frontier = await test('goal-BOSS_I54_CLEARED').innerText();
    assert.match(frontier, /Sıradaki ada/);
    console.log('Frontier:',frontier);
    await test('voyage-start').click();
    await test('voyage-play-i03').waitFor();
    const before=await read();
    await enter('i03');
    await end('lost',0);
    assert.equal((await last()).stars.length,0);
    await back();
    const pending=await last();
    await enter('i03');
    assert.deepEqual(await last(),pending);
    await end('won',1);
    await snap('win');
    // Verify the actual centre button on the victory board takes us to the fork.
    await page.mouse.click(640,470);
    await test('voyage').waitFor();
    await test('voyage-play-i05').waitFor();
    await snap('fork');
    await page.setViewportSize({width: 1024,height:576});
    await go('screen=logbook&tab=voyage&lang=en');
    await test('voyage-play-i05').waitFor();
    await snap('fork-en');
    await page.setViewportSize({width:1280,height:720});
    await enter('i05');
    const locked=await last();
    await back();
    assert.equal(await test('voyage-play-i12').count(),0);
    assert.deepEqual(await last(),locked);
    await enter('i05');
    await end('won',2);
    await back();
    await snap('bonus');
    for(const [i,id] of ['i15','i26','i31','i36'].entries()){
      await enter(id);
      const state=await page.evaluate(()=>window.__p0.state());
      console.log('stop',id,'gold',state.gold,'items',state.itemBelt);
      if(i===0)assert.equal(state.gold,485);
      await end('won',i+3);
      await back();
    }
    await snap('complete');
    const after=await read();
    const campaign=p=>Object.fromEntries(Object.entries(p).filter(([name])=>name!=='expedition'));
    assert.deepEqual(campaign(after),campaign(before));
    assert.equal(Object.keys(after.expedition.records).length,1);
    assert.equal(await test('goal-EXP_FIRST_CLEAR').getAttribute('data-earned'),'true');
    assert.equal(await test('goal-EXP_TWO_ROUTES').getAttribute('data-earned'),'false');
    console.log('Full voyage, loss, quit, resume and unchanged campaign', JSON.stringify(after.expedition));
    await test('voyage-start').click();
    await test('voyage-play-i06').waitFor();
    await test('voyage-abandon').click();
    await test('voyage-cancel').click();
    await test('voyage-abandon').click();
    await test('voyage-confirm').click();
    await test('voyage-start').waitFor();
    assert.equal((await last()).abandoned,true);
    assert.deepEqual((await read()).expedition.records,after.expedition.records);
    console.log('Rotation, abandon and records OK');

    // Keep the abandon dialog open while another session wins the same committed stop.
    await test('voyage-start').click();
    await test('voyage-play-i02').waitFor();
    await enter('i02');
    await back();
    await test('voyage-abandon').click();
    await test('voyage-confirm').waitFor();
    await page.evaluate(k => {
      const slot = JSON.parse(localStorage.getItem(k));
      slot.progress.expedition.last.stars = [2];
      localStorage.setItem(k, JSON.stringify(slot));
    }, key);
    await test('voyage-confirm').click();
    const fresh = await last();
    assert.deepEqual(fresh.stars, [2]);
    assert.equal(fresh.abandoned, false);
    await open();
    await test('voyage-play-i17').waitFor();
    console.log('A stale confirmation cannot abandon the stop won in another session');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS');
} catch(error) {
  console.log('FAILED', page.url(), errors, await last().catch(()=>null));
  await snap('failed').catch(()=>{});
  throw error;
} finally { await browser.close(); }
