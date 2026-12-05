import type { LevelDef } from '../levels/types.ts';
import { arrangeWaveRhythm, type RhythmPlan } from './waveRhythm.ts';
import { RHYTHM_ANCHORS, RHYTHM_HP } from './campaignRhythmTuning.ts';

const BC = ['breather', 'captain'] as const;
const CB = ['captain', 'breather'] as const;
const BCR = ['breather', 'captain', 'rush'] as const;
const BCA = ['breather', 'captain', 'air'] as const;
const RBCA = ['rush', 'breather', 'captain', 'air'] as const;

/** Campaign order is deliberately explicit: i25/i26 belong to ch2, i27 to ch3. */
const PROFILES: Readonly<Record<string, RhythmPlan>> = {
  i01: { count: 12, featured: 'brute', beats: BC },
  i02: { count: 12, featured: 'boss', beats: CB },
  i03: { count: 12, featured: 'splitter', beats: BC },
  i04: { count: 12, featured: 'brute', beats: CB },
  i05: { count: 13, featured: 'flyer', beats: BCA },
  i06: { count: 13, featured: 'boss', beats: BC },
  i07: { count: 13, featured: 'runner', beats: CB },
  i08: { count: 14, featured: 'flyer', beats: BCA },
  i09: { count: 14, featured: 'boss', beats: BCA },
  i10: { count: 13, featured: 'mite', beats: BC },
  i11: { count: 13, featured: 'golem', beats: CB },
  i12: { count: 14, featured: 'hexer', beats: BC },
  i13: { count: 14, featured: 'bellrunner', beats: CB },
  i14: { count: 14, featured: 'reedpiper', beats: BC },
  i15: { count: 14, featured: 'draftwing', beats: CB },
  i25: { count: 14, featured: 'golem', beats: BC },
  i26: { count: 15, featured: 'carrier', beats: CB },
  i16: { count: 15, featured: 'kilnback', beats: BC },
  i17: { count: 14, featured: 'bellrunner', beats: BC },
  i18: { count: 14, featured: 'kilnback', beats: CB },
  i19: { count: 14, featured: 'draftwing', beats: BC },
  i20: { count: 15, featured: 'splitter', beats: BCR },
  i21: { count: 15, featured: 'golem', beats: BCA },
  i22: { count: 15, featured: 'reedpiper', beats: CB },
  i23: { count: 15, featured: 'kilnback', beats: BC },
  i27: { count: 16, featured: 'draftwing', beats: BCA },
  i24: { count: 16, featured: 'tempest', beats: BC },
  i28: { count: 15, featured: 'kilnback', beats: BC },
  i29: { count: 15, featured: 'rimebeetle', beats: CB },
  i30: { count: 15, featured: 'rimebeetle', beats: BC },
  i31: { count: 16, featured: 'sledguard', beats: CB },
  i32: { count: 16, featured: 'sledguard', beats: BC },
  i33: { count: 16, featured: 'rimebeetle', beats: CB },
  i34: { count: 17, featured: 'sledguard', beats: BCA },
  i35: { count: 17, featured: 'rimebeetle', beats: BC },
  i36: { count: 18, featured: 'glacier_warden', beats: BCR },
  i37: { count: 16, featured: 'sledguard', beats: BC },
  i38: { count: 16, featured: 'duskhound', beats: CB },
  i39: { count: 17, featured: 'duskhound', beats: BCA },
  i40: { count: 17, featured: 'veilcaster', beats: BC },
  i41: { count: 18, featured: 'veilcaster', beats: BCR },
  i42: { count: 18, featured: 'duskhound', beats: BCA },
  i43: { count: 19, featured: 'veilcaster', beats: RBCA },
  i44: { count: 19, featured: 'duskhound', beats: BCR },
  i45: { count: 20, featured: 'eclipse_sovereign', beats: RBCA },
};

export const CAMPAIGN_RHYTHMS: Readonly<Record<string, RhythmPlan>> = Object.fromEntries(
  Object.entries(PROFILES).map(([id, plan]) => [id,
    RHYTHM_ANCHORS[id] ? { ...plan, anchors: RHYTHM_ANCHORS[id] } : plan,
  ]),
);

/** Applied once at the playable registry boundary; raw authored encounters remain reusable. */
export function withCampaignRhythm(level: LevelDef): LevelDef {
  const plan = CAMPAIGN_RHYTHMS[level.id];
  if (!plan || level.waves.some(w => w.rhythm)) return level;
  return { ...level, enemyHpScale: RHYTHM_HP[level.id] ?? level.enemyHpScale, waves: arrangeWaveRhythm(level.waves, plan) };
}
