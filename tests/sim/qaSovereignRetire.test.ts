import { describe, expect, it } from 'vitest';
import { InvariantMonitor } from '../../qa/bot/invariants.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/l1c.ts';
import { SimWorld } from '../../src/sim/world.ts';

describe('QA monitor Sovereign retirement (flow pass)', () => {
  it.each(['won', 'lost'] as const)('does not report a retired held parent as an entity leak after %s', (outcome) => {
    const events = new EventBus();
    const world = new SimWorld(LEVEL_L1C, events);
    const monitor = new InvariantMonitor(world, events);
    const blocked: number[] = [];
    const split: number[] = [];
    events.on('enemyBlocked', e => blocked.push(e.enemyId));
    events.on('sovereignSplit', e => split.push(e.parentUid));
    world.gold = 9000;
    const tower = world.placeTowerOnPlot(21, 'barracks')!;
    const barracks = world.soldierSystem.getBarracks(tower.id)!;
    const boss = world.enemySystem.spawnEnemy('eclipse_sovereign')!;
    const parentUid = boss.uid;
    boss.dist = world.groundPath.nearestDist(barracks.rallyX, barracks.rallyZ);
    boss.x = boss.prevX = barracks.rallyX;
    boss.z = boss.prevZ = barracks.rallyZ;
    for (const soldier of barracks.squad) {
      soldier.x = soldier.prevX = barracks.rallyX;
      soldier.z = soldier.prevZ = barracks.rallyZ;
    }
    world.spatialHash.clear();
    world.spatialHash.insert(boss.poolIndex, boss.x, boss.z);
    world.soldierSystem.update(BALANCE.fixedDt, world.towers, 1);
    expect(blocked).toContain(parentUid);

    boss.hp = 1;
    world.fixedTick(BALANCE.fixedDt);
    expect(split).toEqual([parentUid]);
    expect(world.enemyPool.items.some(e => e.active && e.uid === parentUid)).toBe(false);
    if (outcome === 'won') world.debugForceWin();
    else world.debugForceLose();
    monitor.checkRunEnd(2, true);
    expect(monitor.violations).toEqual([]);
  });

  it('retiring a parent does not hide a different missing unblock', () => {
    const events = new EventBus();
    const world = new SimWorld(LEVEL_L1C, events);
    const monitor = new InvariantMonitor(world, events);
    events.emit('enemyBlocked', { enemyId: 1, enemyType: 'eclipse_sovereign', x: 0, y: 0, z: 0 });
    events.emit('enemyBlocked', { enemyId: 2, enemyType: 'grunt', x: 0, y: 0, z: 0 });
    events.emit('sovereignSplit', { parentUid: 1, x: 0, y: 0, z: 0, count: 2, halfHp: 100 });
    world.debugForceLose();
    monitor.checkRunEnd(1, true);
    expect(monitor.violations).toHaveLength(1);
    expect(monitor.violations[0].message).toContain('left 1 enemyBlocked uid(s)');
  });
});
