import { describe, expect, it } from 'vitest';
import { InvariantMonitor } from '../../qa/bot/invariants.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { SimWorld } from '../../src/sim/world.ts';

const DT = BALANCE.fixedDt;

function heldSovereign() {
  const events = new EventBus();
  const world = new SimWorld({
    ...LEVEL_L1C,
    waves: [{
      clearBonus: 0,
      groups: [{ enemyType: 'eclipse_sovereign', count: 1, spawnInterval: 1, startDelay: 0 }],
    }],
  }, events, { heroId: 'bran', heroLevel: 10 });
  world.gold = 2000;
  const tower = world.placeTowerOnPlot(2, 'barracks')!;
  const squad = world.soldierSystem.getBarracks(tower.id)!;
  // Start Bran at the squad's road post: this fixture exercises holds and transformation,
  // independently of the long approach from the castle on this island.
  const hero = world.hero!;
  hero.x = hero.prevX = hero.postX = squad.rallyX;
  hero.z = hero.prevZ = hero.postZ = squad.rallyZ;

  world.startNextWave();
  world.fixedTick(DT);
  const boss = world.enemyPool.items[world.enemyPool.getActiveIndex(0)];
  const parentUid = boss.uid;
  boss.dist = world.groundPath.nearestDist(squad.rallyX, squad.rallyZ);
  world.groundPath.sample(boss.dist, boss);
  const monitor = new InvariantMonitor(world, events);
  const blocked: number[] = [];
  const split: number[] = [];
  const killed: number[] = [];
  events.on('enemyBlocked', e => blocked.push(e.enemyId));
  events.on('sovereignSplit', e => split.push(e.parentUid));
  events.on('enemyKilled', e => killed.push(e.enemyId));
  const step = () => {
    monitor.beginTick(world.tick + 1);
    world.fixedTick(DT);
    monitor.endTick(world.tick, DT);
  };
  for (let i = 0; i < 240 && !(boss.blockers > 0 && boss.heroBlockers > 0); i++) step();
  expect(blocked).toContain(parentUid);
  expect(boss.blockers).toBeGreaterThan(0);
  expect(boss.heroBlockers).toBeGreaterThan(0);

  boss.hp = Math.floor(boss.maxHp * 0.35);
  step();
  expect(split).toEqual([parentUid]);
  expect(killed).not.toContain(parentUid);
  const active = world.enemyPool.items.filter(e => e.active);
  expect(active.some(e => e.uid === parentUid)).toBe(false);
  expect(active.filter(e => e.type === 'eclipse_shade')).toHaveLength(2);
  expect(world.hero!.targetUid).not.toBe(parentUid);
  for (const soldier of world.soldierSystem.soldiers) {
    expect(soldier.targetUid).not.toBe(parentUid);
    expect(soldier.extraHoldUids).not.toContain(parentUid);
  }
  expect(monitor.violations).toEqual([]);
  return { world, events, monitor, step };
}

describe('QA bot Sovereign transformation bookkeeping', () => {
  it.each(['won', 'lost'] as const)('retires the held parent UID before a %s ending', outcome => {
    const { world, monitor, step } = heldSovereign();
    if (outcome === 'won') {
      for (const e of world.enemyPool.items) if (e.active) e.hp = 0;
      step();
    } else {
      world.debugForceLose();
    }
    expect(world.outcome).toBe(outcome);
    monitor.checkRunEnd(world.tick, true);
    expect(monitor.violations).toEqual([]);
  });

  it('still reports an unrelated unmatched hold after a Sovereign split', () => {
    const { world, events, monitor } = heldSovereign();
    events.emit('enemyBlocked', { enemyId: 999_999, enemyType: 'grunt', x: 0, y: 0, z: 0 });
    world.debugForceLose();
    monitor.checkRunEnd(world.tick, true);
    const unmatched = monitor.violations.filter(v => v.message.includes('without matching enemyKilled'));
    expect(unmatched).toHaveLength(1);
    expect(unmatched[0].message).toContain('left 1 enemyBlocked uid(s)');
  });
});
