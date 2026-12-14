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
import { auditBalance, POLICIES } from './lib/policyBalance.ts'
import { greedy } from './lib/greedyPolicy.mjs'

const mode=argv[2]??'both', rows=[]
assert.ok(['demo','full','both'].includes(mode))
let xp=0,stars=0
for (const [i,source] of levels.entries()) {
  const level=campaignLevel(source,'normal')
  const id=level.id,seed=(0xa5b30001+65537*i)>>>0
  const row={id,xp,stars}
  if(mode!=='full' && i<10)row.demo=POLICIES.map((_,j)=>greedy(source,setupFor(id,seed),j))
  if(mode!=='demo'){
    const kit=campaignKit(xp,stars)
    const options={...kit,modifiers:withCampaignTuning(kit.modifiers,id)}
    const ref=runLevelBalanceSim(level,'greedy',balanceBuildOrder(level,'greedy'),options)
    xp+=ref.heroXp
    if(ref.outcome==='won')stars+=ref.stars
    row.full=POLICIES.map((_,j)=>greedy(level,{...options,seed},j))
  }
  rows.push(row)
  stdout.write([id,...['demo','full'].map(k=>row[k]?.map(r=>r.l).join(',')??'-')].join(' ')+'\n')
  if(mode==='demo'&&i===9)break
}
if(argv[3])writeFileSync(argv[3],JSON.stringify(rows))
for (const line of auditBalance(rows, mode)) stdout.write(line + '\n')
