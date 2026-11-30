/** Shared chapter-card marks for the map and the Prologue's direct Next Isle route. */
import { parseCardsSeen, type CardsSeen } from './chapterState.ts';

const CARDS_KEY = 'skyhold2d_chapter_cards_v1';

export function readCardsSeen(): CardsSeen {
  try {
    return parseCardsSeen(localStorage.getItem(CARDS_KEY)) ?? { title: [], done: [] };
  } catch {
    return { title: [], done: [] };
  }
}

export function writeCardsSeen(seen: CardsSeen): void {
  try {
    localStorage.setItem(CARDS_KEY, JSON.stringify(seen));
  } catch {
    /* private mode: the cards may show again next visit */
  }
}
