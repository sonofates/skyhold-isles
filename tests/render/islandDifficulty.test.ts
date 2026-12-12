import { expect, it } from 'vitest';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { withDifficulty } from '../../src/data/difficulty.ts';
import { NEUTRAL_RUN_MODIFIERS } from '../../src/data/runModifiers.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { t } from '../../src/i18n/index.ts';
import { difficultyRuleText } from '../../src/render2d/ui/difficulty2d.ts';
import { SimWorld } from '../../src/sim/world.ts';

it('shows the simulated Hard HP increase on every island', () => {
  for (const level of LEVELS_2D) {
    const world = new SimWorld(level, new EventBus(), withDifficulty(NEUTRAL_RUN_MODIFIERS, 'hard'));
    expect(world.enemyHpMul, level.id).toBeCloseTo(level.id === 'i23' ? 1.1881 : 1.09, 10);
    const n = Math.round((world.enemyHpMul - 1) * 100);
    expect(difficultyRuleText('hard', level.hardEnemyHpMul).toLowerCase(), level.id).toContain(t('diff.hpUp', { n }).toLowerCase());
  }
});
