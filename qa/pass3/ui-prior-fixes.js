// Recheck audit UI #3 (rotation) and #11/#12/#14 (first-play guidance).
const out = {};
const check = (ok, message) => { if (!ok) throw Error(message); };
const rotate = () => S.page.evaluate(() => {
  const root = document.querySelector('[data-testid="rotate2d"]');
  const card = root.querySelector('[role="dialog"]');
  const r = card.getBoundingClientRect();
  return {
    shown: root.getClientRects().length > 0 && getComputedStyle(root).display !== 'none',
    text: card.innerText,
    fits: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
  };
});

await S.open({w:390,h:844,dpr:3,touch:true,lang:'tr',save:S.uiSeed(1.3),url:'?lang=tr'});
await S.page.waitForSelector('[data-testid="worldmap2d"]');
await S.page.waitForSelector('[data-testid="rotate2d"]',{state:'visible'});
out.mapPortrait = await rotate();
check(out.mapPortrait.shown && out.mapPortrait.fits,'Portrait map has an on-screen rotate card');
check(out.mapPortrait.text.includes('Telefonunu çevir'),'Rotate card uses Turkish');
await S.shot('prior-rotate-map-390-tr');
await S.page.setViewportSize({width:844,height:390});
await S.page.waitForSelector('[data-testid="rotate2d"]',{state:'hidden'});
out.mapLandscape = await rotate();
check(!out.mapLandscape.shown,'Landscape map dismisses the rotate card');

await S.page.goto(S.BASE+'/2d.html?level=i02&lang=tr',{waitUntil:'domcontentloaded'});
await S.battle();
const horn = (await S.state()).horn;
await S.tap(horn.x,horn.y);
await S.page.waitForFunction(() => window.__p0.state().waveState !== 'preFirstWave');
check(!(await S.state()).paused,'Battle runs before rotation');
await S.page.setViewportSize({width:390,height:844});
await S.page.waitForSelector('[data-testid="rotate2d"]',{state:'visible'});
await S.page.waitForFunction(() => window.__p0.state().paused);
out.battlePortrait = {...await rotate(),paused:(await S.state()).paused};
check(out.battlePortrait.shown && out.battlePortrait.fits,'Portrait battle has an on-screen rotate card');
const pausedTicks = (await S.state()).ticks;
await S.sleep(350);
check((await S.state()).ticks === pausedTicks,'Battle does not advance under the rotate card');
await S.page.setViewportSize({width:844,height:390});
await S.page.waitForSelector('[data-testid="rotate2d"]',{state:'hidden'});
await S.page.waitForSelector('[data-testid="pause2d-resume"]',{state:'visible'});
out.battleLandscape = {...await rotate(),paused:(await S.state()).paused};
check(out.battleLandscape.paused,'Rotating back keeps the battle paused for explicit Resume');
await S.page.locator('[data-testid="pause2d-resume"]').tap();
await S.page.waitForFunction(ticks => !window.__p0.state().paused && window.__p0.state().ticks > ticks,pausedTicks);
out.resumed = true;

// No progress or coach-completed seed: follow the first island's real guidance.
await S.open({w:1280,h:800,lang:'tr',url:'?level=l1c&lang=tr'});
await S.battle();
const coach = () => S.page.evaluate(() => window.__p0.coach());
await S.page.waitForFunction(() => { const c=window.__p0.coach();return c?.step==='build' && c.shown && c.arrow; });
const first = await coach();
await S.tap(first.arrow.x,first.arrow.y+10);
await S.page.waitForFunction(() => { const c=window.__p0.coach(),r=window.__p0.state().ring;return c?.step==='pick' && c.arrow && r.open && r.layout.animT>=1; });
const pick = await coach();
const ring = (await S.state()).ring;
const archer = ring.tokens.reduce((best,token) => !best || Math.hypot(token.x-pick.arrow.x,token.y-pick.arrow.y) < Math.hypot(best.x-pick.arrow.x,best.y-pick.arrow.y) ? token : best,null);
check(archer?.enabled,'Coach arrow points to an available build token');
check(Math.abs(archer.x-pick.arrow.x)<1 && Math.abs(Math.abs(archer.y-pick.arrow.y)-ring.layout.tokenR)<1,'Coach arrow sits at the indicated token edge');
out.pickText = await S.page.locator('[data-testid="coach2d-card"]').innerText();
check(out.pickText.includes('Sarı ok Okçuyu'),'Pick guidance identifies the Archer');
await S.tap(archer.x,archer.y);
await S.page.waitForFunction(() => window.__p0.state().ring.layout.selected >= 0);
check((await S.state()).towers.length===0,'First Archer click previews without building');
await S.tap(archer.x,archer.y);
await S.page.waitForFunction(() => window.__p0.coach()?.step==='wave');
const towers = (await S.state()).towers;
check(towers.length===1 && towers[0].type==='archer','Following the arrow builds an Archer');
out.built = towers.map(({type,tier,plot}) => ({type,tier,plot}));
out.waveText = await S.page.locator('[data-testid="coach2d-card"]').innerText();
check(/Haritayı kaydırmak/.test(out.waveText) && /zemini sürükle/.test(out.waveText) && /Shift/.test(out.waveText),'Wave guidance explains mouse dragging and keyboard panning');

// Move past the upgrade/hero patience windows to isolate the meteor guidance regression.
check(await S.page.evaluate(() => window.__p0.skipToWave(7)),'Wave seven fixture is valid');
await S.page.waitForFunction(() => { const c=window.__p0.coach();return c?.step==='meteor' && c.shown && c.arrow; });
await S.page.keyboard.press('q');
await S.page.waitForFunction(() => window.__p0.abilities()?.aiming==='meteor' && window.__p0.coach()?.arrow===null);
out.meteor = await S.page.evaluate(() => ({
  coach:window.__p0.coach(),
  hint:window.__p0.abilities().hint,
  arrowDisplay:getComputedStyle(document.querySelector('[data-testid="coach2d-arrow"]')).display,
}));
check(out.meteor.coach.shown && out.meteor.hint && out.meteor.arrowDisplay==='none','Meteor aim keeps its hint readable and hides the coach arrow');
await S.shot('prior-coach-meteor-1280-tr');
return out;
