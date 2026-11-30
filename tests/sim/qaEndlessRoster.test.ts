import { describe, expect, it } from 'vitest';
import { expectsChapterTwoEndless } from '../../qa/bot/runner.ts';
import { CHAPTER_ENEMY_TYPES } from '../../src/data/enemies.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { buildEndlessWaveDef, hasChapterTwoEnemies } from '../../src/sim/waveSystem.ts';

describe('QA endless roster expectation', () => {
  it.each([
    ['i17', true],
    ['i32', false],
    ['i40', false],
    ['i42', false],
    ['i44', false],
  ] as const)('%s only requires Chapter 2 foes when that spotlight rotation is selected', (id, expected) => {
    const level = getLevelById(id)!;
    // All five story rosters contain older foes, but later chapters use a different rotation.
    expect(hasChapterTwoEnemies(level)).toBe(true);
    expect(expectsChapterTwoEndless(level)).toBe(expected);
    // A run can end after just two endless waves: older cameos need not have appeared yet.
    const earlyTypes = [0, 1].flatMap(offset =>
      buildEndlessWaveDef(level.waves.length + offset, level).groups.map(group => group.enemyType));
    const hasChapterTwo = earlyTypes.some(type => (CHAPTER_ENEMY_TYPES as readonly string[]).includes(type));
    expect(hasChapterTwo).toBe(expected);
  });
});
