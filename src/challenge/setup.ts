import { withCampaignTuning, withDifficulty } from '../data/difficulty.ts';
import { NEUTRAL_RUN_MODIFIERS } from '../data/runModifiers.ts';
import type { DemoIsland } from './ids.ts';

export const REVISION = 'skyhold-demo-1';
export function setupFor(id: DemoIsland, seed: number) {
  return {
    seed,
    heroId: 'wren' as const,
    heroLevel: 1,
    heroSkills: [],
    itemBelt: {},
    modifiers: withCampaignTuning(withDifficulty(NEUTRAL_RUN_MODIFIERS, 'normal'), id),
  };
}
