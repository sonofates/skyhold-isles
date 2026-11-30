import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import type { EnemyType } from '../../src/core/types.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { SimWorld } from '../../src/sim/world.ts';

const DT = BALANCE.fixedDt;
const CAPACITY = BALANCE.pools.maxEnemies;

describe('wave queue at enemy pool capacity', () => {
  it.each([false, true])('retains early-called foes until slots open (endless=%s)', endless => {
    const events = new EventBus();
    const world = new SimWorld({
      ...LEVEL_L1C,
      waves: [
        {
          clearBonus: 17,
          groups: [{ enemyType: 'grunt', count: CAPACITY, spawnInterval: 0, startDelay: 0 }],
        },
        {
          clearBonus: 23,
          groups: [
            { enemyType: 'runner', count: 1, spawnInterval: 0, startDelay: 0 },
            { enemyType: 'brute', count: 1, spawnInterval: 0, startDelay: 0 },
            { enemyType: 'grunt', count: 1, spawnInterval: 0, startDelay: 0 },
          ],
        },
      ],
    }, events);
    const spawned: EnemyType[] = [];
    const completed: { waveIndex: number; bonus: number }[] = [];
    let wins = 0;
    events.on('enemySpawned', e => spawned.push(e.enemyType));
    events.on('waveCompleted', e => completed.push(e));
    events.on('gameWon', () => { wins++; });

    if (endless) expect(world.startEndlessFromStart()).toBe(true);
    expect(world.startNextWave()).toBe(true);
    world.fixedTick(DT);
    expect(world.enemyPool.getActiveCount()).toBe(CAPACITY);
    expect(spawned).toHaveLength(CAPACITY);
    expect(world.waveSystem.state).toBe('clearing');

    // The first wave still occupies every slot when the player calls wave two.
    expect(world.startNextWave()).toBe(true);
    const goldAfterEarlyCall = world.gold;
    spawned.length = 0;
    for (let i = 0; i < 3; i++) world.fixedTick(DT);
    expect(world.waveSystem.state).toBe('spawning');
    expect(spawned).toEqual([]);
    expect(completed).toEqual([]);
    expect(wins).toBe(0);
    expect(world.outcome).toBe('ongoing');
    expect(world.gold).toBe(goldAfterEarlyCall);

    // Reap one foe at a time: each newly available slot must receive the next queued foe.
    const expectedOrder: EnemyType[] = ['runner', 'brute', 'grunt'];
    for (let i = 0; i < expectedOrder.length; i++) {
      const foe = world.enemyPool.items[world.enemyPool.getActiveIndex(0)];
      world.enemySystem.applyDamage(foe, foe.hp + foe.shield + 1, true);
      world.fixedTick(DT);
      expect(world.enemyPool.getActiveCount()).toBe(CAPACITY - 1);
      world.fixedTick(DT);
      expect(world.enemyPool.getActiveCount()).toBe(CAPACITY);
      expect(spawned).toEqual(expectedOrder.slice(0, i + 1));
      expect(completed).toEqual([]);
      expect(wins).toBe(0);
    }

    // Both waves' bonuses wait for the actual foes to die, including the deferred arrivals.
    expect(world.waveSystem.state).toBe('allSpawned');
    const goldBeforeClear = world.gold;
    let remainingBounties = 0;
    for (const foe of world.enemyPool.items) {
      if (!foe.active) continue;
      remainingBounties += foe.reward;
      world.enemySystem.applyDamage(foe, foe.hp + foe.shield + 1, true);
    }
    world.fixedTick(DT);
    expect(world.enemyPool.getActiveCount()).toBe(0);
    expect(spawned).toEqual(expectedOrder);
    expect(completed).toEqual([{ waveIndex: 1, bonus: 40 }]);
    expect(world.gold).toBe(goldBeforeClear + remainingBounties + 40);
    expect(world.outcome).toBe(endless ? 'ongoing' : 'won');
    expect(world.waveSystem.state).toBe(endless ? 'betweenWaves' : 'finished');
    expect(wins).toBe(endless ? 0 : 1);
    world.dispose();
  });
});
