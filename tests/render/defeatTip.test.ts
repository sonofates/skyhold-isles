import { expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { defeatTip, LeakLog } from '../../src/render2d/defeatTip.ts';

it('counts actual leaks by cost and recommends only an available counter', () => {
  const bus = new EventBus();
  const log = new LeakLog();
  bus.on('enemyLeaked', e => log.record(e));
  for (const enemyType of ['grunt', 'flyer', 'grunt', 'grunt', 'flyer'] as const) {
    bus.emit('enemyLeaked', { enemyType, livesLost: enemyType === 'grunt' ? 1 : 2, x: 0, y: 0, z: 0 });
  }
  expect(defeatTip(log, () => true)).toMatchObject({ enemy: 'flyer', count: 2, lives: 4, type: 'archer' });
  expect(defeatTip(log, t => t !== 'archer')?.type).toBe('ballista');
  expect(defeatTip(log, t => t === 'cannon')).toBeUndefined();
  const retry = new LeakLog();
  retry.record({ enemyType: 'flyer', livesLost: 0 });
  expect(retry.lostTo('flyer')).toBe(0);
  expect(defeatTip(retry, () => true)).toBeUndefined();
});

it('picks piercing attacks for a boss and area attacks for a group', () => {
  const log = new LeakLog();
  log.record({ enemyType: 'grunt', livesLost: 1 });
  expect(defeatTip(log, () => true)?.type).toBe('cannon');
  log.record({ enemyType: 'boss', livesLost: 5 });
  expect(defeatTip(log, () => true)?.type).toBe('ballista');
});
