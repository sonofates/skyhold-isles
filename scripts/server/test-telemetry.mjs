import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { log } from 'node:console';
import { localPool, localAnalyst } from './local.mjs';
import { report } from './telemetry-report.mjs';
import { ingest } from '../../.challenge/telemetry.mjs';
import { REVISION } from '../../src/challenge/setup.ts';

const service = await localPool();
const reader = localAnalyst();
const url = 'https://localhost/api/telemetry';
const send = (events, origin = 'https://localhost', db = service) => ingest(new globalThis.Request(url, {
  method: 'POST', headers: {'content-type':'application/json', origin},
  body: JSON.stringify({ events }),
}), db).then(r => r.status);
const a = {
  id: randomUUID(), session: randomUUID(), edition:'demo', mode:'normal', island:'i05',
  revision:REVISION, outcome:'lost', wave:6, lives:0, device:'mobile', seconds:30,
  towers:[{type:'archer',plot:0,tier:2}], firstLeak:'grunt', leaks:{grunt:1,flyer:5},
};
const b = {...a,id:randomUUID(),outcome:'won',lives:1,device:'desktop',wave:13,firstLeak:null,leaks:{}};
const c = {...a,id:randomUUID(),edition:'full',island:'i43',mode:'hard',wave:12,leaks:{grunt:2,runner:2}};
try {
  for (const patch of [
    {ip:'never'}, {name:'no'}, {session:'player'}, {firstLeak:'boss'}, {leaks:{unknown:1}},
    {mode:'hard'}, {island:'i43'}, {device:'tablet'}, {seconds:-1}, {wave:1.2},
    {revision:'other'}, {towers:[{...a.towers[0],name:'never'}]},
    {towers:[{type:'archer',tier:1,plot:900}]},
  ]) assert.equal(await send([b,{...a,...patch}]),400);
  assert.equal(await send([a], 'https://elsewhere.invalid'),403);
  assert.equal(await send(Array(9).fill(b)),400);
  assert.equal(await send([{oversize:'x'.repeat(58000)}]),413);
  assert.equal(await send([a],undefined,{query:async()=>{throw new Error('offline');}}),503);
  assert.equal(await send([a],undefined,{query:async()=>({rows:[{hits:61,subject:a.session}]})}),429);
  await assert.rejects(service.query('select * from skyhold.battle_events'),{code:'42501'});
  await assert.rejects(reader.query('select session_id from skyhold.battle_events'),{code:'42501'});
  assert.equal((await report(reader)).islands.length,0);
  assert.deepEqual(await Promise.all([send([a,b,c]),send([c,b,a])]),[204,204]);
  assert.equal(await send([a]),204);
  const data = await report(reader,REVISION);
  assert.equal(data.islands.length,2);
  assert.equal(data.islands.find(e=>e.edition==='demo').loss_pct,50);
  assert.equal(data.lossWaves.find(e=>e.island==='i05').wave,6);
  assert.equal(data.mostCommonLeaks.find(e=>e.island==='i05').enemy,'flyer');
  assert.equal(data.mostCommonLeaks.filter(e=>e.island==='i43').length,2);
  assert.equal(data.byDevice.find(e=>e.device==='desktop').loss_pct,0);
  assert.equal(data.byDevice.find(e=>e.device==='mobile').loss_pct,100);
  assert.equal((await report(reader,'different')).islands.length,0);
  log('Telemetry validation, concurrent duplicate batches, read permissions, four aggregate queries and ties passed');
} finally { await Promise.all([service.end(),reader.end()]); }
