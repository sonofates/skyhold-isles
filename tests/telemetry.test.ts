import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/core/eventBus.ts';
import { LEVEL_L1C } from '../src/data/levels2d/l1c.ts';
import { SimWorld } from '../src/sim/world.ts';
import { observeBattle, type BattleSample } from '../src/telemetry/battle.ts';
import { validEvent } from '../src/server/telemetry.ts';
import { REVISION } from '../src/challenge/setup.ts';

describe('web battle reporting', () => {
  it('captures purchases once per build, preserves sold builds and distinguishes first leak from frequency', async () => {
    const bus = new EventBus();
    const world = new SimWorld(LEVEL_L1C, bus);
    const samples: BattleSample[] = [];
    const frame = observeBattle(world, bus, s => samples.push(s));
    const first = world.placeTowerOnPlot(0, 'archer')!;
    expect(world.upgradeTower(first.id)).toBe(true);
    world.sellTower(first.id);
    expect(world.placeTowerOnPlot(0, 'cannon')).toBeTruthy();
    world.startNextWave();
    for (const enemyType of ['grunt','flyer','flyer'] as const)
      bus.emit('enemyLeaked', {enemyType,livesLost:1,x:1,y:0,z:1});
    frame(15);
    frame(0);
    world.debugForceLose();
    frame(1);
    frame(10);
    expect(samples).toEqual([]);
    await Promise.resolve();
    expect(samples).toEqual([{
      island:'l1c', outcome:'lost', wave:1, lives:0, seconds:16,
      firstLeak:'grunt', leaks:{grunt:1,flyer:2},
      towers:[{type:'archer',tier:2,plot:0},{type:'cannon',tier:1,plot:0}],
    }]);
    world.dispose();
  });

  it('ignores inherited rescue defenses and does not send a run that never ends', async () => {
    const bus = new EventBus();
    const world = new SimWorld(LEVEL_L1C,bus);
    world.placeTowerOnPlot(0,'archer');
    const samples: BattleSample[] = [];
    const frame = observeBattle(world,bus,s => samples.push(s));
    world.startNextWave();
    frame(4);
    await Promise.resolve();
    expect(samples).toHaveLength(0);
    world.debugForceWin();
    frame(0);
    await Promise.resolve();
    expect(samples[0]).toMatchObject({seconds:4,firstLeak:null,leaks:{},towers:[],outcome:'won'});
    world.dispose();
  });

  it('accepts only the documented anonymous fields, enums and plot bounds', () => {
    const event = {
      id:'f9e0fb15-55fa-4513-aadb-5986cbfcbbe5', session:'e4c8fd17-7183-4888-9b46-871c3dabcc19',
      island:'l1c', edition:'demo',mode:'rescue',revision:REVISION,device:'mobile',
      firstLeak:null, leaks:{}, towers:[{plot:1,type:'archer',tier:4}], seconds:9, outcome:'won', wave:10,lives:1,
    };
    expect(validEvent(event)).toBe(true);
    for (const mode of ['normal','hard','easy','daily','challenge','endless','voyage'])
      expect(validEvent({...event,edition:'full',island:'i54',mode})).toBe(true);
    for (const patch of [
      {nickname:'reject'}, {ip:'reject'}, {towers:[{...event.towers[0],plot:1024}]},
      {towers:[{...event.towers[0],player:'reject'}]}, {island:'i10'}, {device:'tablet'},
      {session:'not-a-uuid'}, {leaks:{unknown:1}}, {revision:'custom'}, {mode:'daily'},
    ]) expect(validEvent({...event,...patch})).toBe(false);
  });
});
