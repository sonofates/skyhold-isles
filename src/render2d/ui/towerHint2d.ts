/**
 * One-time tip on the island that introduces a new tower (towerUnlock.ts; the Sun Lens on i46):
 * "New tower: Sun Lens — build it on an empty plot". The coach's parchment card in the spec tip's
 * spot (coach2d.css). Gone for good once the player builds that tower or presses "Got it" (its own
 * UI key); hidden while a board, the ring, the end panel, a replay or another tip is up.
 *
 * `towerHintShouldShow` is pure (unit-tested); the DOM part only shows it.
 */
import './coach2d.css';
import type { TowerType } from '../../core/types.ts';
import { t, type MsgKey } from '../../i18n/index.ts';
import { addHudKeepOut } from '../uiKit.ts';
import { el } from './dom.ts';

export const TOWER_HINT_KEY = 'skyhold2d_towerhint_v1';

/** Card text per introduced tower. */
const HINT_TEXT: Partial<Record<TowerType, { title: MsgKey; text: MsgKey; textMouse: MsgKey; ok: MsgKey }>> = {
  sunlens: { title: 'lenshint.title', text: 'lenshint.text', textMouse: 'lenshint.textMouse', ok: 'lenshint.ok' },
};

/** Towers whose tip the player already closed (or whose tower they built). */
export function towerHintsDone(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(TOWER_HINT_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function markDone(type: TowerType): void {
  try {
    const done = towerHintsDone();
    if (!done.includes(type)) localStorage.setItem(TOWER_HINT_KEY, JSON.stringify([...done, type]));
  } catch {
    // private mode: the tip may come back next run
  }
}

/** The tower to introduce on this island (first one with a card the player has not closed), or null. */
export function towerToIntroduce(introduced: readonly TowerType[], done: readonly string[]): TowerType | null {
  for (const type of introduced) if (HINT_TEXT[type] && !done.includes(type)) return type;
  return null;
}

/** Visible when no tower of that type stands yet and nothing else owns the screen. */
export function towerHintShouldShow(type: TowerType, towers: readonly { readonly type: TowerType }[], hidden: boolean): boolean {
  return !hidden && !towers.some((tw) => tw.type === type);
}

export interface TowerHint2D {
  update(towers: readonly { readonly type: TowerType }[], hidden: boolean): void;
  readonly done: boolean;
  debug(): { type: TowerType; done: boolean; shown: boolean };
}

export function mountTowerHint(type: TowerType, touch: boolean): TowerHint2D {
  const keys = HINT_TEXT[type]!;
  let done = false;
  const card = el('div', 'pu pu-coach pu-spechint', { role: 'status', 'aria-live': 'polite', 'data-testid': 'towerhint2d-card' });
  const title = el('div', 'pu-coach-title pu-ink', {}, t(keys.title));
  const ok = el('button', 'pu-coach-skip pu-ink-soft', { type: 'button', 'data-testid': 'towerhint2d-ok' }, t(keys.ok));
  card.append(el('div', 'pu-coach-head', {}, title, ok), el('div', 'pu-coach-text pu-ink-soft', {}, t(touch ? keys.text : keys.textMouse)));
  card.style.display = 'none';
  document.body.append(card);
  let shown = false;
  const dropKeepOut = addHudKeepOut(() => {
    if (!shown) return null;
    const b = card.getBoundingClientRect();
    return { x: b.left - 6, y: b.top - 6, w: b.width + 12, h: b.height + 12 };
  });
  const finish = (): void => {
    if (done) return;
    done = true;
    shown = false;
    markDone(type);
    dropKeepOut();
    card.remove();
  };
  ok.addEventListener('click', finish);
  return {
    get done() {
      return done;
    },
    update(towers, hidden) {
      if (done) return;
      if (towers.some((tw) => tw.type === type)) {
        finish();
        return;
      }
      const show = towerHintShouldShow(type, towers, hidden);
      if (show && !shown) {
        card.classList.remove('pop');
        void card.offsetWidth;
        card.classList.add('pop');
      }
      shown = show;
      card.style.display = show ? '' : 'none';
    },
    debug: () => ({ type, done, shown }),
  };
}
