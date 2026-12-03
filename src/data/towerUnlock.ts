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
import { CAMPAIGN_ORDER, CHAPTERS } from './chapters.ts';

/** Tower → the island that introduces it. */
export const TOWER_UNLOCK_ISLAND: Readonly<Partial<Record<TowerType, string>>> = {
  sunlens: 'i46',
};

/**
 * True when `type` may be built on island `levelId`. While the unlock island is not in the campaign
 * order yet (chapter six not merged), the tower stays locked on every campaign island.
 */
export function towerUnlockedOn(type: TowerType, levelId: string, order: readonly string[] = CAMPAIGN_ORDER): boolean {
  const unlock = TOWER_UNLOCK_ISLAND[type];
  if (!unlock) return true;
  const at = order.indexOf(levelId);
  const from = order.indexOf(unlock);
  if (at >= 0) return from >= 0 && at >= from;
  // Not in the order: an island slot from a chapter that is not registered yet (every new island id
  // is numbered after the old ones) compares by number; debug / test levels allow every tower.
  const n = islandNumber(levelId);
  const u = islandNumber(unlock);
  return n === null || u === null || n >= u;
}

function islandNumber(id: string): number | null {
  const m = /^i(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

/** True when `levelId` is the island that introduces `type` (coach hint, "New" badge). */
export function towerIntroducedOn(type: TowerType, levelId: string): boolean {
  return TOWER_UNLOCK_ISLAND[type] === levelId;
}

/**
 * The chapter number whose islands bring `type` (null = there from the start). A chapter that is not
 * registered yet (chapter six before its entry lands) counts as the next one.
 */
export function towerUnlockChapter(type: TowerType): number | null {
  const unlock = TOWER_UNLOCK_ISLAND[type];
  if (!unlock) return null;
  const ch = CHAPTERS.find((c) => c.islands.includes(unlock));
  return ch ? ch.n : Math.max(0, ...CHAPTERS.map((c) => c.n)) + 1;
}

/** Towers that `levelId` introduces. */
export function towersIntroducedOn(levelId: string): TowerType[] {
  return (Object.keys(TOWER_UNLOCK_ISLAND) as TowerType[]).filter((t) => TOWER_UNLOCK_ISLAND[t] === levelId);
}
