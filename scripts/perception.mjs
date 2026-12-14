// node --import tsx scripts/perception.mjs [demo|full|both] [results.json]
// Five fixed spending preferences from the perception audit. Never read briefing
// text or pre-scripted tower orders. The reference run earns the next island's kit.
import {argv, stdout} from 'node:process'
import assert from 'node:assert/strict'
import {LEVELS_2D as levels} from '../src/data/levels2d/index.ts'
import {EventBus} from '../src/core/eventBus.ts'
import {SimWorld} from '../src/sim/world.ts'
import {findMergePoint} from '../src/sim/groundGraph.ts'
import {campaignLevel,withCampaignTuning} from '../src/data/difficulty.ts'
import {TOWER_DEFS as D} from '../src/data/towers.ts'
import {setupFor} from '../src/challenge/setup.ts'
import {campaignKit,driveGlobalAbilities} from './lib/campaignKit.ts'
import {driveScriptedHero} from './heroBalance.ts'
import {runLevelBalanceSim} from './balanceSim.ts'
import {balanceBuildOrder} from './lib/specializationBuilds.ts'
import {writeFileSync} from 'node:fs'
function greedy(level,setup,j,passive=false){
 const w=new SimWorld(level,new EventBus(),setup)
 const paths=[w.groundPath,...w.extraGroundPaths],post=findMergePoint(paths)
 const plots=level.layout2d.plots
 const pts=paths.flatMap(p=>Array.from({length:120},(_,i)=>{
   const v={};p.sample(p.totalLength*i/120,v)
   return {...v,weight:1+(j-2)*.18*(i/60-1)}
 }))
 const styles=[{archer:1.6},{cannon:1.7},{tesla:1.6},{mortar:1.5},{ballista:1.6}]
 const rates={archer:1,cannon:2.05,tesla:2.38,mortar:1.48,ballista:1.44,frost:1.4}
 const plan=plots.map(p=>Object.keys(rates).flatMap(type=>{
  if(w.isTowerLocked(type))return []
  let prev=0
  return D[type].tiers.map(s=>{
   const coverage=pts.reduce((acc,q)=>{
    const r=Math.hypot(p.x-q.x,p.z-q.z)
    return acc+(r<=s.range&&r>=s.minRange?q.weight:0)
   },0)
   const power=Math.sqrt(coverage)*s.fireRate*s.damage*rates[type]*(styles[j][type]||1)
   const value=(power-prev)/s.upgradeCost
   prev=power
   return {type,tier:s.tier,cost:s.upgradeCost,value}
  })
 }))
 let moves=[]
 function spend(){
  let best=null
  for(const [i,list] of plan.entries()){
   const t=w.getTowerById(w.grid.getTowerIdAt(i,0))
   for(const a of list){
    if(t?(a.type!==t.type||a.tier!==t.tier+1):a.tier!==1)continue
    if(a.cost>w.gold)continue
    const amount=w.towers.filter(e=>e.type===a.type).length
    const diversity=t?1:1/(1+amount*.23)
    const factor=a.type==='frost'&&!amount&&w.towers.length>=3?3.6:1
    const score=a.value*diversity*factor*(t?1.15:1)
    if(!best||score>best.score)best={i,t,a,score}
   }
  }
  if(!best)return false
  const {i,t,a}=best
  if(!(t?w.upgradeTower(t.id):w.placeTowerOnPlot(i,a.type)))return false
  moves.push([w.tick,i,a.type,a.tier]);return true
 }
 while(spend()){ /* Exhaust the opening budget. */ }
 w.commandHeroMove(post.x,post.z)
 w.startNextWave()
 for(let k=0;w.outcome==='ongoing'&&k<156000;k++){
  if(k%90===0)spend()
  if(!passive&&k%30===0){
   driveScriptedHero(w,post.x,post.z)
   driveGlobalAbilities(w,{meteor:true,overcharge:true})
  }
  w.fixedTick(1/60)
 }
 if(w.outcome==='ongoing')throw Error('timeout')
 const result={win:w.outcome==='won',l:w.lives,start:w.startingLives,wave:w.waveSystem.currentWaveOneBased,gold:w.gold,moves}
 w.dispose();return result
}

const mode=argv[2]??'both', rows=[]
assert.ok(['demo','full','both'].includes(mode))
let xp=0,stars=0
for (const [i,source] of levels.entries()) {
  const level=campaignLevel(source,'normal')
  const id=level.id,seed=(0xa5b30001+65537*i)>>>0
  const row={id,xp,stars}
  if(mode!=='full' && i<10)row.demo=[0,1,2,3,4].map(j=>greedy(source,setupFor(id,seed),j))
  if(mode!=='demo'){
    const kit=campaignKit(xp,stars)
    const options={...kit,modifiers:withCampaignTuning(kit.modifiers,id)}
    const ref=runLevelBalanceSim(level,'greedy',balanceBuildOrder(level,'greedy'),options)
    xp+=ref.heroXp
    if(ref.outcome==='won')stars+=ref.stars
    row.full=[0,1,2,3,4].map(j=>greedy(level,{...options,seed},j))
  }
  rows.push(row)
  stdout.write([id,...['demo','full'].map(k=>row[k]?.map(r=>r.l).join(',')??'-')].join(' ')+'\n')
  if(mode==='demo'&&i===9)break
}
if(argv[3])writeFileSync(argv[3],JSON.stringify(rows))
// Winning spending styles in the signed-off demo (4557dc5c runs.csv).
// Bits follow the same Archer, Cannon, Tesla, Mortar, Ballista order as greedy.
const priorDemo={l1c:31,i01:31,i02:31,i03:21,i04:31,i05:14,i06:29,i07:15,i08:30,i09:11}
for(const row of rows)if(row.demo){
  assert.ok(Object.hasOwn(priorDemo,row.id))
  row.demo.forEach((r,j)=>assert.ok(!(priorDemo[row.id]&(1<<j))||r.win,
    row.id+' lost a prior demo victory for policy '+j))
  assert.ok(row.demo.filter(r=>r.win).length>=3,row.id)
  if(row.full)row.demo.forEach((r,j)=>{
    assert.ok(!r.win||row.full[j].win, row.id+' failed campaign parity for policy '+j)
  })
}

if(mode!=='demo'){
  const policies=['archer','cannon','tesla','mortar','ballista']
  const wins=policies.map((_,j)=>rows.filter(r=>r.full[j].win).length)
  stdout.write(policies.map((name,j)=>name+' '+wins[j]+'/'+rows.length).join(', ')+'\n')
  assert.equal(rows.length,55)
  const cliffs=['i10','i11','i12','i13','i14','i15','i16','i17','i18','i20','i23','i25','i26','i28','i29','i31','i32','i33','i37','i43']
  for(const id of cliffs){
    const row=rows.find(r=>r.id===id)
    assert.ok(row && row.full.filter(r=>r.win).length>=2,id+' below two winning policies')
  }
  for(const row of rows)assert.ok(row.full.some(r=>r.win), row.id+' lost every policy')
  for(const [j,n] of wins.entries())assert.ok(n>=20&&n<=35,policies[j]+' outside 20–35 wins')
}
