// Run with node --import tsx scripts/determinism/drift.mjs [old source folder] [saved recordings]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { build } from 'esbuild';
import { beforeBalancePass, beforeChapterFourTuning, generate } from './engine.mjs';

const logs = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : beforeChapterFourTuning(beforeBalancePass(generate())).map(x => x.log);
assert.equal(logs.length, 120);
assert.equal(createHash('sha256').update(JSON.stringify(logs.map(l=>[l.cfg,l.ui.commands]))).digest('hex'),
  '1c84948377241b14398126ddef7aca45560749f22863962cd0e6c1d55c7e5a1e');
const stats = {};
function measure(kind, args, computed) {
  const s = stats[kind] ??= {calls:0, min:[...args], max:[...args], maxAbs:0, maxRadians:0};
  s.calls++;
  const native = Math[kind](...args);
  const error = Math.abs(native - computed);
  assert.ok(Number.isFinite(error));
  args.forEach((v,i)=>{s.min[i]=Math.min(v,s.min[i]);s.max[i]=Math.max(v,s.max[i]);});
  s.maxAbs=Math.max(s.maxAbs,error);
  // Compare the direction of the unit vector when only this component changes.
  const angle = kind==='atan2' ? error : Math.abs(kind==='sin'
    ? Math.atan2((computed-native)*Math.cos(args[0]),1+native*(computed-native))
    : Math.atan2((native-computed)*Math.sin(args[0]),1+native*(computed-native)));
  if(angle>s.maxRadians){s.maxRadians=angle;s.at=args;}
  return computed;
}

async function run(dir, instrument) {
  const { outputFiles }=await build({
    stdin:{resolveDir:resolve(dir),contents:`
      import {SimWorld} from './src/sim/world.ts';
      import {EventBus} from './src/core/eventBus.ts';
      import {getLevelById} from './src/data/levels2d/index.ts';
      import {ALL_TOWER_TYPES} from './src/data/towers.ts';
      import {BALANCE} from './src/data/balance.ts';
      export function play({cfg,sim}){
        const events = new EventBus();
        const w=new SimWorld(getLevelById(cfg.id),events,{...cfg.options,recordCommands:true});
        const towers=new Set();
        const damage=Object.fromEntries(ALL_TOWER_TYPES.map(type=>[type,0]));
        const shots={};
        let n=0;
        while(w.outcome==='ongoing' && w.tick<90000){
          while(sim.commands[n]?.tick===w.tick){
            const entry=sim.commands[n++];
            if(!w.applyCommand(entry.command))throw Error(cfg.name+' '+entry.tick+' rejected');
            // Keep the original objects, including towers sold before the battle ends.
            if(entry.command.kind.startsWith('placeTower'))for(const t of w.towers)towers.add(t);
          }
          w.fixedTick(BALANCE.fixedDt);
        }
        if(w.outcome==='ongoing'||n!==sim.commands.length)throw Error('Incomplete '+cfg.name);
        for(const tower of towers){
          damage[tower.type]+=tower.totalDamageDealt;
          shots[tower.type]=(shots[tower.type]??0)+tower.shotCount;
        }
        const {outcome,stars,gold,lives,totalTicks}=w.exportReplay().summary;
        w.dispose();
        return {outcome,stars,gold,lives,totalTicks,damage,shots};
      }`},
    platform:'node', format:'cjs', bundle:true,write:false,target:'es2022',define:{__STORY_FULL__:'false'},
    plugins: instrument ? [{name:'observe-trig',setup(b){
      b.onLoad({filter:/\/sim\/dmath\.ts$/},({path})=>{
        let src=readFileSync(path,'utf8');
        for(const name of ['sin','cos','atan2']){
          src=src.replace('export function '+name+'(', 'function original_'+name+'(');
          src+='\nexport function '+name+'(...args){return measure("'+name+'",args,original_'+name+'(...args))}\n';
        }
        return {contents:src,loader:'ts'};
      });
    }}] : [],
  });
  const mod = {exports:{}};
  // Only the two trusted, locally bundled revisions run here.
  new Function('module','measure',outputFiles[0].text)(mod,measure);
  return logs.map(log=>mod.exports.play(log));
}
const old=await run(process.argv[2]??'baseline',false);
const current=await run('.',true);
const types=Object.keys(old[0].damage);
const rows=logs.map(({cfg},i)=>{
  const before=old[i],after=current[i],flags=[];
  if(before.outcome!==after.outcome) flags.push('outcome');
  if(before.stars!==after.stars) flags.push('stars');
  for(const metric of ['gold','lives','totalTicks',...types]){
    const a=before[metric]??before.damage[metric],b=after[metric]??after.damage[metric];
    assert.ok(Number.isFinite(a)&&Number.isFinite(b));
    if(Math.abs(a-b)>0.01*Math.abs(a))flags.push(metric);
  }
  return {island:cfg.id,scenario:cfg.name,seed:cfg.options.seed,before,after,flags};
});
const fields=['outcome','stars','gold','lives','totalTicks',...types];
const csv=[['island','scenario','seed',...fields.flatMap(f=>[f+'_old',f+'_new']),'flags']];
for(const r of rows)csv.push([r.island,r.scenario,r.seed,...fields.flatMap(f=>[r.before[f]??r.before.damage[f],
  r.after[f]??r.after.damage[f]]),r.flags.join('|')||'OK']);
mkdirSync('qa-out',{recursive:true});
writeFileSync('qa-out/drift.csv',csv.map(row=>row.join(',')).join('\n')+'\n');
writeFileSync('qa-out/drift.json',JSON.stringify({node:process.version,stats,rows},null,2));
console.log('flagged',rows.filter(r=>r.flags.length).map(r=>r.scenario),'exact',rows.filter(r=>JSON.stringify(r.before)===JSON.stringify(r.after)).length,stats);
