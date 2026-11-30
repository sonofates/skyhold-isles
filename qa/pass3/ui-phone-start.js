await S.open({w:667,h:375,dpr:2,touch:true,lang:'tr',save:S.uiSeed(1.3),url:'?level=i02&lang=tr'});await S.battle();
await S.page.evaluate(()=>window.__p0.setGold(2000));
return {ring:(await S.state()).ring,buttons:(await S.state()).buttons,hero:await S.page.evaluate(()=>window.__p0.hero.state()),abilities:await S.page.evaluate(()=>window.__p0.abilities()),items:await S.page.evaluate(()=>window.__p0.items())};
