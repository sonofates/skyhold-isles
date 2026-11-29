/**
 * Audit repro (it.fails = the bug is present; the test flips red once it is fixed).
 *
 * Run gold modifiers (`killGoldMul`: Hard ×1.3, Bounty Charter +2/4 %, Thin Purse ×0.85, endless
 * Lean Pickings / endless reward decay) are applied only in SimWorld.onWaveSpawnFn, i.e. to units
 * the wave queue spawns. Units spawned mid-wave by EnemySystem (splitter hatchlings, Cloud Hauler
 * raiders, Dreadnought escorts, Tempest mites, Glacier/Sovereign summons) keep a hard-coded reward.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import type { LevelDef } from '../../src/data/levels/index.ts';
import { combineRunModifiers } from '../../src/data/runModifiers.ts';
import { SimWorld } from '../../src/sim/world.ts';
import type { EnemyEntity } from '../../src/sim/entities.ts';
import type { EnemyType } from '../../src/core/types.ts';

function oneUnitLevel(type: EnemyType): LevelDef {
  return {
    ...LEVELS[0],
    waves: [{ groups: [{ enemyType: type, count: 1, spawnInterval: 1, startDelay: 0 }], clearBonus: 0 }],
  };
}

function active(world: SimWorld): EnemyEntity[] {
  const out: EnemyEntity[] = [];
  for (let i = 0; i < world.enemyPool.getActiveCount(); i++) {
    const e = world.enemyPool.items[world.enemyPool.getActiveIndex(i)];
    if (e.active) out.push(e);
  }
  return out;
}

/** Spawns the single unit, kills it, returns the units it left behind. */
function killAndCollectChildren(type: EnemyType, killGoldMul: number): { parent: number; children: number[] } {
  const world = new SimWorld(oneUnitLevel(type), new EventBus(), combineRunModifiers({ killGoldMul }));
  world.startNextWave();
  for (let i = 0; i < 5 && active(world).length === 0; i++) world.fixedTick(1 / 60);
  const [unit] = active(world);
  const parent = unit.reward;
  unit.hp = 0;
  world.fixedTick(1 / 60);
  return { parent, children: active(world).map((e) => e.reward) };
}

describe('audit: kill-gold modifiers on mid-wave spawns', () => {
  it('sanity: the wave-spawned parent itself is scaled by killGoldMul', () => {
    const base = killAndCollectChildren('splitter', 1);
    const doubled = killAndCollectChildren('splitter', 2);
    expect(doubled.parent).toBe(base.parent * 2);
  });

  it.fails('splitter hatchlings pay killGoldMul× their base reward (Hard / Bounty / Thin Purse)', () => {
    const base = killAndCollectChildren('splitter', 1);
    const doubled = killAndCollectChildren('splitter', 2);
    expect(base.children.length).toBe(2);
    expect(doubled.children).toEqual(base.children.map((r) => r * 2));
  });

  it.fails('Cloud Hauler raiders pay killGoldMul× their base reward', () => {
    const base = killAndCollectChildren('carrier', 1);
    const doubled = killAndCollectChildren('carrier', 2);
    expect(base.children.length).toBeGreaterThan(0);
    expect(doubled.children).toEqual(base.children.map((r) => r * 2));
  });
});
