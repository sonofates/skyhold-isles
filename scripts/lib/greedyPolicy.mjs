import {EventBus} from '../../src/core/eventBus.ts'
import {SimWorld} from '../../src/sim/world.ts'
import {findMergePoint} from '../../src/sim/groundGraph.ts'
import {TOWER_DEFS as D} from '../../src/data/towers.ts'
import {driveGlobalAbilities} from './campaignKit.ts'
import {driveScriptedHero} from '../heroBalance.ts'

export function greedy(level,setup,j,passive=false){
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
