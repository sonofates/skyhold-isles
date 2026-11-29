/**
 * "Turn your phone" card (audit #3). The game is laid out for landscape: the native apps lock it
 * (Android `sensorLandscape`, iOS Info.plist) and the web manifest asks for it, but a browser tab
 * on a phone held upright still opens in portrait, where the map's top bar, the hero tree and the
 * Workshop do not fit. There a painted parchment card covers the screen until the phone turns.
 *
 * Shown by CSS alone (`ROTATE_QUERY` on a phone-sized screen, `html.pu-phone` and not
 * `html.pu-native`), so it appears and goes with the rotation without a script tick. A battle under
 * it pauses (battle2d.ts `onRotateCard`) and stays paused until the player resumes.
 */
import { t } from '../../i18n/index.ts';
import { el, glyph } from './dom.ts';

/** Portrait on a phone-sized screen (tablets held upright, ≥ 600 px wide, keep their layout). */
export const ROTATE_QUERY = '(orientation: portrait) and (max-width: 599px)'; // i18n-ignore (media query)

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
}

/** In the native iOS / Android app (Capacitor's runtime global), which locks landscape itself. */
export function isNativeShell(w: { Capacitor?: CapacitorGlobal } = window as unknown as { Capacitor?: CapacitorGlobal }): boolean {
  try {
    return w.Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

let mounted: HTMLElement | null = null;

/** Mounts the card once (hidden by CSS unless the phone is upright). Returns its root. */
export function installRotateCard(): HTMLElement {
  if (mounted) return mounted;
  document.documentElement.classList.toggle('pu-native', isNativeShell());
  const turn = el('span', 'pu-round pu-rotate-turn', { 'aria-hidden': 'true' }, glyph('restart'));
  const card = el(
    'div',
    'pu-sheet pu-rotate-card',
    { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('rotate.title') },
    el('div', 'pu-sheet-title pu-letter', {}, t('rotate.title')),
    el('div', 'pu-sheet-body pu-rotate-body', {}, turn, el('p', 'pu-ink', {}, t('rotate.body'))),
  );
  const root = el('div', 'pu pu-rotate', { 'data-testid': 'rotate2d' }, card);
  document.body.append(root);
  mounted = root;
  return root;
}

/** Calls `cb(true)` when the card shows (phone turned upright) and `cb(false)` when it goes. */
export function onRotateCard(cb: (shown: boolean) => void): () => void {
  if (typeof matchMedia !== 'function' || isNativeShell()) return () => undefined;
  const mq = matchMedia(ROTATE_QUERY);
  const phone = (): boolean => document.documentElement.classList.contains('pu-phone');
  const fire = (): void => cb(mq.matches && phone());
  mq.addEventListener('change', fire);
  if (mq.matches && phone()) cb(true);
  return () => mq.removeEventListener('change', fire);
}
