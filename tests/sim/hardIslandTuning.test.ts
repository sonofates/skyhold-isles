import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { DIFFICULTIES, withDifficulty, type DifficultyId } from '../../src/data/difficulty.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import type { LevelDef } from '../../src/data/levels/index.ts';
import { NEUTRAL_RUN_MODIFIERS } from '../../src/data/runModifiers.ts';
import { SimWorld } from '../../src/sim/world.ts';

/** Max HP of the first foe of wave 1 on `level` at `difficulty`. */
function firstFoeHp(level: LevelDef, difficulty: DifficultyId): number {
  const w = new SimWorld(level, new EventBus(), withDifficulty(NEUTRAL_RUN_MODIFIERS, difficulty));
  w.startNextWave();
  for (let i = 0; i < 60 * 30 && w.enemyPool.getActiveCount() === 0; i++) w.fixedTick(BALANCE.fixedDt);
  expect(w.enemyPool.getActiveCount()).toBeGreaterThan(0);
  return w.enemyPool.items[w.enemyPool.getActiveIndex(0)].maxHp;
}

describe('island Hard-only enemy HP (hardEnemyHpMul)', () => {
  const i23 = LEVELS_2D.find(l => l.id === 'i23')!;
  const hardPatch = DIFFICULTIES.hard.patch.enemyHpMul!;

  it('i23 carries its Hard tuning (docs/sky6/polish-bal.md)', () => {
    expect(i23.hardEnemyHpMul).toBe(1.09);
  });

  it('applies on Hard only, on top of the Hard patch', () => {
    const normal = firstFoeHp(i23, 'normal');
    expect(firstFoeHp({ ...i23, hardEnemyHpMul: undefined }, 'normal')).toBe(normal);
    expect(firstFoeHp(i23, 'hard') / normal).toBeCloseTo(hardPatch * 1.09, 2);
    expect(firstFoeHp({ ...i23, hardEnemyHpMul: undefined }, 'hard') / normal).toBeCloseTo(hardPatch, 2);
    expect(firstFoeHp(i23, 'easy')).toBe(firstFoeHp({ ...i23, hardEnemyHpMul: undefined }, 'easy'));
  });

  it('ignores a malformed value', () => {
    const plain = firstFoeHp({ ...i23, hardEnemyHpMul: undefined }, 'hard');
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(firstFoeHp({ ...i23, hardEnemyHpMul: bad }, 'hard')).toBe(plain);
    }
  });

  it('is used sparingly: only i23 has one, and it only ever adds HP', () => {
    const tuned = LEVELS_2D.filter(l => l.hardEnemyHpMul !== undefined);
    expect(tuned.map(l => l.id)).toEqual(['i23']);
    for (const l of tuned) expect(l.hardEnemyHpMul).toBeGreaterThan(1);
  });
});
