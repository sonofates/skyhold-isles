/**
 * Difficulty in the painted UI: the player's remembered choice (last one played, default Normal),
 * the one-line rule text built from the data patch (so it follows any retune of
 * src/data/difficulty.ts), and the emblems (sprout / sword / skull) used by the briefing selector,
 * the HUD badge, the end panel, the world-map Hard ribbon and the Logbook.
 */
import { islandEnemyHp, DEFAULT_DIFFICULTY, DIFFICULTIES, parseDifficulty, type DifficultyId } from '../../data/difficulty.ts';
import { t, type MsgKey } from '../../i18n/index.ts';
import { DIFFICULTY_EMBLEMS } from './difficultyEmblems.ts';
import './difficulty2d.css';
import { windowGrowth } from '../uiGrowth.ts';

export { DIFFICULTY_EMBLEMS };

export const DIFFICULTY_PREF_KEY = 'skyhold_isles_difficulty2d_v1';

const NAME_KEY: Readonly<Record<DifficultyId, MsgKey>> = { easy: 'diff.easy', normal: 'diff.normal', hard: 'diff.hard' };

export function difficultyLabel(id: DifficultyId): string {
  return t(NAME_KEY[id] ?? 'diff.normal');
}

/** The last difficulty the player picked (Normal when none / unreadable). */
export function loadDifficultyPref(): DifficultyId {
  try {
    return parseDifficulty(typeof localStorage === 'undefined' ? null : localStorage.getItem(DIFFICULTY_PREF_KEY)) ?? DEFAULT_DIFFICULTY;
  } catch {
    return DEFAULT_DIFFICULTY;
  }
}

export function saveDifficultyPref(id: DifficultyId): void {
  try {
    if (typeof localStorage !== 'undefined' && DIFFICULTIES[id]) localStorage.setItem(DIFFICULTY_PREF_KEY, id);
  } catch {
    // private mode / quota: the choice just is not remembered
  }
}

const pct = (mul: number): number => Math.round(Math.abs(1 - mul) * 100);

/**
 * One line for the selector: the patch's rules and the reward, e.g. "Foes −25% health · −8% speed ·
 * +25% gold · +5 lives · max 1★". Normal: "The isle as it was built · up to 3★".
 */
export function difficultyRuleText(id: DifficultyId, hardHp?: number): string {
  if (id === 'normal') return t('diff.normalDesc');
  const p = DIFFICULTIES[id].patch;
  const parts: string[] = [];
  const hp = islandEnemyHp(id, p.enemyHpMul ?? 1, hardHp);
  if (pct(hp) > 0) parts.push(t(hp > 1 ? 'diff.hpUp' : 'diff.hpDown', { n: pct(hp) }));
  if (p.enemySpeedMul !== undefined && pct(p.enemySpeedMul) > 0) parts.push(t(p.enemySpeedMul > 1 ? 'diff.speedUp' : 'diff.speedDown', { n: pct(p.enemySpeedMul) }));
  // Starting gold: the percentage and Hard's flat cut together ("starting gold −13% −250").
  const flat = Math.round(p.startGoldBonus ?? 0);
  if (p.startGoldMul !== undefined && pct(p.startGoldMul) > 0) {
    if (flat < 0 && p.startGoldMul < 1) parts.push(t('diff.startGoldDown', { n: pct(p.startGoldMul), g: -flat }));
    else parts.push(t(p.startGoldMul > 1 ? 'diff.goldUp' : 'diff.goldDown', { n: pct(p.startGoldMul) }));
  }
  if (p.killGoldMul !== undefined && p.killGoldMul > 1 && pct(p.killGoldMul) > 0) parts.push(t('diff.killGoldUp', { n: pct(p.killGoldMul) }));
  if (p.abilityCooldownMul !== undefined && p.abilityCooldownMul > 1 && pct(p.abilityCooldownMul) > 0) parts.push(t('diff.cooldownSlow', { n: pct(p.abilityCooldownMul) }));
  if (p.maxLives !== undefined && p.maxLives !== null) parts.push(t('diff.livesCap', { n: p.maxLives }));
  else if (p.bonusLives) parts.push(t('diff.livesPlus', { n: p.bonusLives }));
  if (p.heroRespawnMul !== undefined && p.heroRespawnMul > 1 && pct(p.heroRespawnMul) > 0) parts.push(t('diff.respawnSlow', { n: pct(p.heroRespawnMul) }));
  parts.push(t(id === 'easy' ? 'diff.easyReward' : 'diff.hardReward'));
  const line = parts.join(t('common.sep'));
  return line.charAt(0).toLocaleUpperCase() + line.slice(1);
}

/** A small round wax-seal badge with the difficulty's emblem (class `pu-dseal <id>`). */
export function difficultySeal(id: DifficultyId, cls = ''): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = `pu-dseal ${id}${cls ? ` ${cls}` : ''}`;
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = DIFFICULTY_EMBLEMS[id];
  return s;
}

export interface DifficultyBadge2D {
  /**
   * Pins the badge over the wave banner (`banner` = its screen rect; null or `shown` false hides it).
   * `lettering` (read only when the banner moves): the "Wave n/N" box on the cloth — the pill keeps
   * above it, shrinking when the rope band is too short (phones at a large interface size).
   */
  update(banner: { x: number; y: number; w: number; h: number } | null, shown: boolean, lettering?: () => { y: number } | null): void;
  debug(): { text: string; shown: boolean; x: number; y: number; w: number; h: number };
}

/**
 * Where the in-run difficulty pill sits on the wave banner's rope (pure, tested): horizontally
 * centred on the banner, tucked on its top third so it stays inside the banner's dock slot without
 * overlapping the "Wave n/N" lettering on the cloth below.
 */
export function difficultyBadgeSpot(banner: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }): {
  readonly left: number;
  readonly top: number;
  readonly fontSize: number;
} {
  // 16 px at 1080p; bigger screens grow it with the banner (uiGrowth.ts).
  const fontSize = Math.round(Math.max(10.5, Math.min(16 * windowGrowth(), banner.h * 0.18)));
  return {
    left: banner.x + banner.w / 2,
    top: banner.y + Math.max(banner.h * 0.15, fontSize * 0.78 + 1),
    fontSize,
  };
}

/**
 * Keeps the pill (height `h`, centred at the spot) clear of the "Wave n/N" lettering whose top is at
 * `letterTop`: null when it already is; else the centre that puts its bottom 1 px over the lettering,
 * shrunk (`scale` < 1) when the band between the banner's top and the lettering is shorter than the
 * pill (it never rises above the banner's rope, its HUD dock slot). Pure, tested.
 */
export function difficultyBadgeFit(
  banner: { readonly x: number; readonly y: number; readonly w: number; readonly h: number },
  letterTop: number,
  h: number,
): { readonly top: number; readonly scale: number } | null {
  const spot = difficultyBadgeSpot(banner);
  const bottom = letterTop - 1;
  if (spot.top + h / 2 <= bottom || h <= 0) return null;
  const room = Math.max(1, bottom - banner.y);
  const scale = Math.min(1, room / h);
  const ph = h * scale;
  return { top: Math.max(banner.y + ph / 2, bottom - ph / 2), scale };
}

/**
 * In-run badge: the difficulty seal and name on a small parchment pill hung on the wave banner's rope
 * (bottom-right HUD corner, inside the banner's dock slot so it never covers the playfield).
 * Pointer-transparent; only touches the DOM when its spot moves.
 */
export function mountDifficultyBadge(id: DifficultyId): DifficultyBadge2D {
  const root = document.createElement('div');
  root.className = `pu pu-diff-badge ${id}`;
  root.dataset.testid = 'hud2d-diff';
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', t('diff.badgeAria', { d: difficultyLabel(id) }));
  const name = document.createElement('span');
  name.textContent = difficultyLabel(id);
  root.append(difficultySeal(id), name);
  root.style.display = 'none';
  document.body.append(root);
  let lastShown = false;
  let lastX = NaN;
  let lastY = NaN;
  let lastW = NaN;
  let lastH = NaN;
  return {
    update(banner, shown, lettering) {
      const show = Boolean(shown && banner);
      if (!show) {
        if (lastShown) {
          lastShown = false;
          root.style.display = 'none';
        }
        return;
      }
      const rx = Math.round(banner!.x);
      const ry = Math.round(banner!.y);
      const rw = Math.round(banner!.w);
      const rh = Math.round(banner!.h);
      if (lastShown && rx === lastX && ry === lastY && rw === lastW && rh === lastH) return;
      lastShown = true;
      lastX = rx;
      lastY = ry;
      lastW = rw;
      lastH = rh;
      const spot = difficultyBadgeSpot(banner!);
      root.style.display = '';
      root.style.left = `${spot.left}px`;
      root.style.top = `${spot.top}px`;
      root.style.fontSize = '';
      root.style.setProperty('--fs', `${spot.fontSize}px`);
      // The pill's real size (the phone kit's caption font can be bigger than the spot's).
      const text = lettering?.();
      if (!text) return;
      const h = root.getBoundingClientRect().height;
      const fit = difficultyBadgeFit(banner!, text.y, h);
      if (!fit) return;
      root.style.top = `${fit.top}px`;
      if (fit.scale < 1) root.style.fontSize = `${(parseFloat(getComputedStyle(root).fontSize) * fit.scale).toFixed(2)}px`;
    },
    debug() {
      const r = root.getBoundingClientRect();
      return { text: name.textContent ?? '', shown: root.style.display !== 'none', x: r.x, y: r.y, w: r.width, h: r.height };
    },
  };
}
