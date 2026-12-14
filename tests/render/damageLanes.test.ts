import { describe, expect, it } from 'vitest';
import { collisionPairs, damageLabel, placeDamageLabels } from '../../src/render2d/damageLanes.ts';
import { createDamagePopupPool2D, spawnDamageNumber2D } from '../../src/render2d/settings2d.ts';

describe('damage lanes', () => {
  it('keeps the boss and resisted hits closest, then fills two rows without dropping digits', () => {
    const labels = Array.from({ length: 28 }, (_, i) => ({
      ...damageLabel(i), w: 30 + i % 4, h: 25, seq: i, priority: i === 27 ? 2 : i === 15 ? 1 : 0,
    }));
    placeDamageLabels(labels, labels.length);
    expect(labels[0]).toMatchObject({ index: 27, x: 0, y: 0 });
    expect(labels[1]).toMatchObject({ index: 15, x: 0, y: -30 });
    expect(new Set(labels.map(b => b.y)).size).toBe(2);
    expect(new Set(labels.map(b => b.index)).size).toBe(28);
    expect(collisionPairs(labels, 28)).toEqual({ before: 378, after: 0 });
  });

  it('leaves isolated hits alone and merges rapid hits only on the same foe', () => {
    const pool = createDamagePopupPool2D();
    for (const enemyId of [1, 1, 1, 1, 2]) {
      spawnDamageNumber2D(pool, { enemyId, x: 2, y: 0, z: 5, damage: 17 }, 1, { damageNumbers: true });
    }
    expect(pool.slots.filter(s => s.active).map(s => s.amount)).toEqual([68, 17]);
    const box = { ...damageLabel(0), anchorX: 33, anchorY: 67 };
    placeDamageLabels([box], 1);
    expect(box).toMatchObject({ x: 33, y: 67 });
  });
});
it('merges repeated light damage in real time but never combines armour chips with ordinary hits', () => {
  for (const speed of [1, 3]) {
    const pool = createDamagePopupPool2D();
    const hit = { enemyId: 10, x: 1, y: 0, z: 2, damage: 12 };
    const prefs = { damageNumbers: true };
    spawnDamageNumber2D(pool, hit, 0, prefs, false, speed);
    spawnDamageNumber2D(pool, { ...hit, damage: 1 }, 0.1 * speed, prefs, true, speed);
    spawnDamageNumber2D(pool, hit, 0.29 * speed, prefs, false, speed);
    expect(pool.slots.filter(s => s.active).map(s => [s.amount, s.resisted])).toEqual([[24, false], [1, true]]);
  }
});
