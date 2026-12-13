import { EventBus } from '../core/eventBus.ts';
import type { LevelDef } from '../data/levels/types.ts';
import { battleHash, battleState, hydrateBattle } from './battleState.ts';
import { SimWorld, type SimWorldOptions } from './world.ts';

export interface RescueSnapshot {
  readonly revision: string;
  readonly levelId: string;
  readonly tick: number;
  readonly state: string;
  readonly stateHash: string;
}

/** Capture after a completed fixed step, before accepting commands for the next one. */
export function captureRescue(world: SimWorld, revision: string): RescueSnapshot {
  if (!revision || world.outcome !== 'ongoing') throw new Error('Invalid rescue boundary');
  const state = battleState(world);
  return { revision, levelId: world.level.id, tick: world.tick, state, stateHash: battleHash(state) };
}

/**
 * Use a server-issued snapshot addressed by an opaque challenge ID. A digest
 * detects corruption but cannot authenticate an upload. Never accept a player
 * snapshot as a leaderboard starting point. No local inventory or event hooks.
 */
export function restoreRescue(
  level: LevelDef,
  setup: Omit<SimWorldOptions, 'recordCommands' | 'spendItem'>,
  revision: string,
  snapshot: RescueSnapshot,
  events = new EventBus(),
): SimWorld {
  if (!revision || snapshot.revision !== revision || snapshot.levelId !== level.id ||
      !Number.isSafeInteger(snapshot.tick) || snapshot.tick < 0 ||
      snapshot.stateHash !== battleHash(snapshot.state)) throw new Error('Invalid rescue snapshot');
  const w = new SimWorld(level, events, { ...setup, spendItem: undefined, recordCommands: true });
  const seed = w.seed;
  hydrateBattle(w, snapshot.state);
  if (w.outcome !== 'ongoing' || w.tick !== snapshot.tick || w.seed !== seed ||
      battleState(w) !== snapshot.state) throw new Error('Rescue state mismatch');
  return w;
}
