/**
 * Towers that join the roster later in the campaign. A tower listed here can be built only on its
 * unlock island and every island after it in `CAMPAIGN_ORDER` — in every mode (story, Hard,
 * Endless, Daily, challenges), because each of those runs on a campaign island the player has
 * reached. The rule depends on the island alone (no save data), so it is deterministic and replays
 * stay valid. Levels outside the campaign order (debug scenes, tests) allow every tower.
 *
 * Pure data, no DOM.
 */
import type { TowerType } from '../core/types.ts';
import { CAMPAIGN_ORDER } from './chapters.ts';

/** Tower → the island that introduces it. */
export const TOWER_UNLOCK_ISLAND: Readonly<Partial<Record<TowerType, string>>> = {
  sunlens: 'i46',
};

/** True when `type` may be built on island `levelId`. */
export function towerUnlockedOn(type: TowerType, levelId: string): boolean {
  const unlock = TOWER_UNLOCK_ISLAND[type];
  if (!unlock) return true;
  const at = CAMPAIGN_ORDER.indexOf(levelId);
  if (at < 0) return true;
  const from = CAMPAIGN_ORDER.indexOf(unlock);
  return from >= 0 && at >= from;
}

/** True when `levelId` is the island that introduces `type` (coach hint, "New" badge). */
export function towerIntroducedOn(type: TowerType, levelId: string): boolean {
  return TOWER_UNLOCK_ISLAND[type] === levelId;
}

/** Towers that `levelId` introduces. */
export function towersIntroducedOn(levelId: string): TowerType[] {
  return (Object.keys(TOWER_UNLOCK_ISLAND) as TowerType[]).filter((t) => TOWER_UNLOCK_ISLAND[t] === levelId);
}
