import type { EnemyType, TowerType } from '../core/types.ts';

export type BattleMode = 'normal' | 'easy' | 'hard' | 'challenge' | 'daily' | 'endless' | 'voyage' | 'rescue';
export interface Build {
  type: TowerType;
  tier: number;
  plot: number;
}

export interface BattleEvent {
  id: string;
  session: string;
  edition: 'demo' | 'full';
  island: string;
  mode: BattleMode;
  revision: string;
  outcome: 'won' | 'lost';
  wave: number;
  lives: number;
  towers: Build[];
  firstLeak: EnemyType | null;
  leaks: Partial<Record<EnemyType, number>>;
  seconds: number;
  device: 'mobile' | 'desktop';
}

export const MAX_BATCH = 8;
export const MAX_BUILDS = 128;
