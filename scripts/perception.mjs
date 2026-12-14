// node --import tsx scripts/perception.mjs [demo|full|both] [results.json]
// Five fixed spending preferences from the perception audit. Never read briefing
// text or pre-scripted tower orders. The reference run earns the next island's kit.
import {argv, stdout} from 'node:process'
import assert from 'node:assert/strict'
import {LEVELS_2D as levels} from '../src/data/levels2d/index.ts'
import {campaignLevel,withCampaignTuning} from '../src/data/difficulty.ts'
import {setupFor} from '../src/challenge/setup.ts'
import {campaignKit} from './lib/campaignKit.ts'
import {runLevelBalanceSim} from './balanceSim.ts'
import {balanceBuildOrder} from './lib/specializationBuilds.ts'
import {writeFileSync} from 'node:fs'
import { greedy } from './lib/greedyPolicy.mjs'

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
