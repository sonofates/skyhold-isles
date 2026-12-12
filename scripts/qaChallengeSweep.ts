// node --import tsx scripts/qaChallengeSweep.ts
// Post-campaign inventory, Normal, one rule at a time, no belt. The same greedy orders,
// hero skills and Workshop budget as the campaign harness. No edits to waves or cash.
import { challengesForLevel, runModifiersFor } from '../src/data/challenges.ts';
import { LEVELS_2D } from '../src/data/levels2d/index.ts';
import { HERO_LEVEL_XP } from '../src/data/heroes.ts';
import { runLevelBalanceSim } from './balanceSim.ts';
import { balanceBuildOrder } from './lib/specializationBuilds.ts';
import { campaignKit } from './lib/campaignKit.ts';

let wins = 0, runs = 0;
const minLives: Readonly<Record<string, number>> = { i44: 2, i48: 2, i53: 2 };
for (const level of LEVELS_2D) {
  const order = balanceBuildOrder(level, 'greedy');
  for (const rule of challengesForLevel(level)) {
    const hero = level.id === 'i03' && rule === 'thaw' ? 'wren' : 'bran';
    const kit = campaignKit(HERO_LEVEL_XP[HERO_LEVEL_XP.length - 1], 165, hero);
    const run = runLevelBalanceSim(level, 'greedy', order, {
      ...kit, modifiers: runModifiersFor(kit.modifiers, [rule]),
    });
    runs++;
    if (run.outcome === 'won') wins++;
    if (run.finalLives < (minLives[level.id] ?? 1)) {
      console.error('Insufficient margin', level.id, rule, run.finalLives);
      process.exitCode = 1;
    }
    console.log([level.id, rule, hero, run.outcome, run.finalLives, run.startingLives].join(','));
  }
}
console.log(wins + '/' + runs);
if (runs !== 2 * LEVELS_2D.length || wins !== runs) process.exitCode = 1;
