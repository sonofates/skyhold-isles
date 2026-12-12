/** Run with node --import tsx scripts/expeditionSim.ts. Every fork, with and without carried gold. */
import { CHARTS, choose, destinations, finishStop, launch, STOPS, ticket, voyageModifiers, type Expedition } from '../src/data/expedition.ts';
import { LEVELS_2D } from '../src/data/levels2d/index.ts';
import { runLevelBalanceSim } from './balanceSim.ts';
import { balanceBuildOrder, mediumBuildOrder } from './lib/specializationBuilds.ts';
import { campaignKit } from './lib/campaignKit.ts';

const kit = { ...campaignKit(0, 0), heroId: null };
const tested = new Set<string>();
let previous: Expedition | undefined;
let losses = 0;
console.log('chart,stop,island,gold,plannedLives,mediumLives');
for (let index = 0; index < CHARTS.length; index++) {
  const start = launch(previous, 'sim-' + index, () => true)!;
  for (const path of [0, 1, 2, 3]) {
    let e = start;
    for (let i = 0; i < STOPS; i++) {
      const options = destinations(e.last);
      const id = options[i === 1 ? path & 1 : (path >> 1) & 1] ?? options[0];
      e = choose(e, id)!;
      const modifiers = voyageModifiers(e.last, id);
      const key = id + '/' + modifiers.startGoldBonus;
      if (!tested.has(key)) {
        tested.add(key);
        const level = LEVELS_2D.find(l => l.id === id)!;
        const loadout = { ...kit, modifiers };
        const a = runLevelBalanceSim(level, 'greedy', balanceBuildOrder(level, 'greedy'), loadout);
        const b = runLevelBalanceSim(level, 'medium', mediumBuildOrder(level, 0), loadout);
        console.log([index + 1, i + 1, id, a.startingGold, a.finalLives, b.finalLives].join(','));
        if (a.outcome !== 'won' || b.outcome !== 'won') losses++;
      }
      // Continue coverage of downstream stops even after a bot defeat.
      e = finishStop(e, ticket(e.last), id, 3)!;
    }
    previous = e;
  }
}
if (losses) process.exitCode = 1;
