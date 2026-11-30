const out={};const check=(ok,msg)=>{if(!ok)throw Error(msg)};
await S.page.keyboard.press('Space');await S.sleep(200);await S.page.locator('[data-testid="pause2d-settings"]').click();await S.sleep(300);
const controls=S.page.locator('[data-testid="set2d-tab-controls"]');await controls.click();await S.sleep(200);
await S.page.locator('[data-testid="set2d-key-meteor"]').click();await S.page.keyboard.press('w');out.meteorKey=await S.page.locator('[data-testid="set2d-key-meteor"]').innerText();check(out.meteorKey==='W','W rebind');
await S.page.locator('[data-testid="set2d-key-pause"]').click();await S.page.keyboard.press('p');
await S.page.locator('[data-testid="settings2d-close"]').focus();await S.page.keyboard.press('Tab');out.tab=await S.page.evaluate(()=>({scope:document.activeElement.closest('.pu-overlay')?.dataset.testid,focus:document.activeElement.dataset.testid}));check(out.tab.scope==='settings2d','tab containment');
await S.page.keyboard.press('Escape');await S.sleep(300);await S.page.keyboard.press('p');await S.sleep(250);check(!(await S.state()).paused,'P resume');
await S.page.evaluate(()=>{window.__uiPad=-1;window.__uiPadSamples=0;Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{window.__uiPadSamples++;return[{connected:true,axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:i===window.__uiPad,value:i===window.__uiPad?1:0}))}];}});window.dispatchEvent(new Event('gamepadconnected'));});
S.padPress=async(i)=>{const down=await S.page.evaluate(i=>{window.__uiPad=i;return window.__uiPadSamples;},i);await S.page.waitForFunction(n=>window.__uiPadSamples>n+1,down);const up=await S.page.evaluate(()=>{window.__uiPad=-1;return window.__uiPadSamples;});await S.page.waitForFunction(n=>window.__uiPadSamples>n+1,up);};
await S.page.evaluate(()=>{window.__padSyntheticClicks=0;document.querySelector('#stage canvas').addEventListener('pointerdown',e=>{if(!e.isTrusted)window.__padSyntheticClicks++;});});
const padSnapshot=()=>S.page.evaluate(()=>({clicks:window.__padSyntheticClicks,pad:document.documentElement.classList.contains('pu-pad'),kbd:document.documentElement.classList.contains('pu-kbd'),cursor:window.__p0.pad(),paused:window.__p0.state().paused,ring:window.__p0.state().ring.open,focus:document.activeElement?.getAttribute('data-testid')}));
out.padBefore=await padSnapshot();
// The first A reveals/snaps a hidden reticle; only a following A activates its target.
if(!out.padBefore.cursor.shown)await S.padPress(0);
out.padAwake=await padSnapshot();
check(out.padAwake.cursor.shown,'controller A wakes its cursor: '+JSON.stringify({before:out.padBefore,awake:out.padAwake}));
await S.padPress(0);out.padPointer=await padSnapshot();
check(out.padPointer.clicks>out.padAwake.clicks&&out.padPointer.pad&&out.padPointer.kbd,'controller A keeps pad mode through its virtual canvas click: '+JSON.stringify({before:out.padBefore,awake:out.padAwake,after:out.padPointer}));
await S.padPress(1);check(!(await S.state()).paused,'B closes the canvas selection without pausing');
await S.padPress(9);check((await S.state()).paused,'Start pause');await S.padPress(1);check(!(await S.state()).paused,'B resume');await S.padPress(9);await S.padPress(9);check(!(await S.state()).paused,'Start resume');out.padResume=true;
// A distinct final world catches the old replay-exit bug even after the preceding Restart check.
// Advance before building so an early replay exit also tests restoration of the final tower.
await S.page.evaluate(()=>{window.__p0.replay.step(100);window.__p0.setGold(1000);if(!window.__p0.state().towers.length)window.__p0.replay.cmd({k:'build',plot:2,type:'archer'});window.__p0.setGold(827);window.__p0.setLives(7);window.__p0.skipToWave(3);window.__p0.forceEnd('won');});
await S.sleep(500);await S.page.evaluate(()=>window.__p0.replay.step(60));out.end=(await S.state()).end;await S.shot('battle-win-desktop');
const resultState=()=>S.page.evaluate(()=>{const s=window.__p0.state();return {gold:s.gold,lives:s.lives,wave:s.wave,waveState:s.waveState,hudWave:window.__p0.hudWave(),towers:s.towers.map(({type,tier,plot,targeting})=>({type,tier,plot,targeting})).sort((a,b)=>a.plot-b.plot)};});
out.replayFinal=await resultState();check(out.replayFinal.towers.length>0,'Replay fixture has a final tower');
const replay=out.end.buttons.find(b=>b.action==='replay');check(!!replay,'Watch button');await S.tap(replay.x,replay.y);await S.sleep(400);
await S.page.waitForFunction(()=>window.__p0.state().replay.playing&&!window.__p0.state().end);
const replayStart=await resultState();check(replayStart.gold!==out.replayFinal.gold&&replayStart.lives!==out.replayFinal.lives&&replayStart.wave!==out.replayFinal.wave,'Replay begins with a different world from the result');
await S.padPress(9);out.replayPaused=(await S.state()).paused;check(out.replayPaused,'pad pause replay');await S.padPress(9);check(!(await S.state()).paused,'pad resume replay');await S.padPress(1);await S.sleep(350);check(!!(await S.state()).end,'pad leave replay');out.replayExit=true;
const restored=await resultState();for(const key of Object.keys(out.replayFinal))check(JSON.stringify(restored[key])===JSON.stringify(out.replayFinal[key]),`Replay exit restores ${key}`);out.replayRestored=true;
const retry=(await S.state()).end.buttons.find(b=>b.action==='retry');await S.tap(retry.x,retry.y);await S.sleep(500);await S.page.evaluate(()=>window.__p0.forceEnd('lost'));await S.sleep(1000);out.loss=(await S.state()).end;await S.shot('battle-loss-desktop');
return out;
