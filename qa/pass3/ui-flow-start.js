await S.open({w:1280,h:800,lang:'en',save:S.uiSeed(1),url:'?level=i02&lang=en'});await S.battle();
await S.page.evaluate(()=>window.__p0.setGold(2000));
const pl=await S.page.evaluate(()=>window.__p0.plotScreen(2)); await S.tap(pl.x,pl.y);await S.sleep(400);
return {ring:(await S.state()).ring,buttons:(await S.state()).buttons,hero:await S.page.evaluate(()=>window.__p0.hero.state()),abilities:await S.page.evaluate(()=>window.__p0.abilities()),items:await S.page.evaluate(()=>window.__p0.items())};
