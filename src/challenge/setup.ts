import { combineRunModifiers, NEUTRAL_RUN_MODIFIERS } from '../data/runModifiers.ts';
import type { DemoIsland } from './ids.ts';

export const REVISION = 'skyhold-demo-4';

// One-based, ordinary formations only. Both verifier and client use this table.
// Keep campaign progression and future campaign balance changes out of shared runs.
const pressure: Partial<Record<DemoIsland, { fromWave: number; mul: number }>> = {
  i02: { fromWave: 6, mul: 0.94 },
  i03: { fromWave: 5, mul: 0.72 },
  i05: { fromWave: 3, mul: 0.64 },
  i06: { fromWave: 6, mul: 0.72 },
  i07: { fromWave: 5, mul: 0.64 },
  i08: { fromWave: 4, mul: 0.68 },
  i09: { fromWave: 6, mul: 0.62 },
};
export function setupFor(id: DemoIsland, seed: number) {
  return {
    seed,
    heroId: 'wren' as const,
    heroLevel: 1,
    heroSkills: [],
    itemBelt: {},
    modifiers: combineRunModifiers(NEUTRAL_RUN_MODIFIERS, { formationHp: pressure[id] }),
  };
}
