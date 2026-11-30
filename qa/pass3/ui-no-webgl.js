const out=[];
for(const lang of ['en','tr']){
  await S.open({w:844,h:390,dpr:2,touch:true,lang,url:null});
  await S.page.addInitScript(()=>{
    const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type==='webgl'||type==='webgl2'||type==='experimental-webgl')return null;
      return context.call(this,type,...args);
    };
  });
  await S.page.goto(S.BASE+'/2d.html?level=i02&lang='+lang);
  await S.page.waitForFunction(()=>document.getElementById('boot')?.textContent.includes('WebGL'));
  await S.sleep(400);
  const state=await S.page.evaluate(()=>({text:document.getElementById('boot').textContent,canvas:document.querySelectorAll('#stage canvas').length,battle:!!window.__p0}));
  if(state.canvas||state.battle)throw Error('Unsupported graphics must not start a broken battle');
  if(!state.text.includes(lang==='tr'?'grafik hızlandırmayı':'graphics acceleration'))throw Error('Localized recovery guidance is missing');
  if(S.logs.length)throw Error('Unsupported graphics errors: '+S.logs.join('\n'));
  out.push({lang,...state});
  if(lang==='tr')await S.shot('webgl-unavailable-phone-tr');
}
return out;
