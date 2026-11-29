/**
 * Audit probe: rewards of units spawned mid-wave under a ×2 kill-gold modifier.
 * Run: node --import tsx scripts/audit/probeMidwaveGold.ts  (exit 1 = modifier ignored)
 */
import { EventBus } from '../../src/core/eventBus.ts';
import type { EnemyType } from '../../src/core/types.ts';
import { LEVELS, type LevelDef } from '../../src/data/levels/index.ts';
import { combineRunModifiers } from '../../src/data/runModifiers.ts';
import { SimWorld } from '../../src/sim/world.ts';

function level(type: EnemyType): LevelDef {
  return { ...LEVELS[0], waves: [{ groups: [{ enemyType: type, count: 1, spawnInterval: 1, startDelay: 0 }], clearBonus: 0 }] };
}

function run(type: EnemyType, mul: number): { parent: number; children: string[] } {
  const w = new SimWorld(level(type), new EventBus(), combineRunModifiers({ killGoldMul: mul }));
  w.startNextWave();
  for (let i = 0; i < 5 && w.enemyPool.getActiveCount() === 0; i++) w.fixedTick(1 / 60);
  const u = w.enemyPool.items[w.enemyPool.getActiveIndex(0)];
  const parent = u.reward;
  u.hp = 0;
  w.fixedTick(1 / 60);
  const children: string[] = [];
  for (let i = 0; i < w.enemyPool.getActiveCount(); i++) {
    const e = w.enemyPool.items[w.enemyPool.getActiveIndex(i)];
    children.push(`${e.type}:${e.reward}`);
  }
  return { parent, children };
}

let bad = 0;
for (const type of ['splitter', 'carrier'] as EnemyType[]) {
  const a = run(type, 1);
  const b = run(type, 2);
  process.stdout.write(`${type}: ×1 parent ${a.parent} children [${a.children.join(', ')}] | ×2 parent ${b.parent} children [${b.children.join(', ')}]\n`);
  if (a.children.join() === b.children.join()) bad++;
}
process.exit(bad > 0 ? 1 : 0);
