/**
 * Back during a battle (audit #1): the browser's Back button, a swipe-back gesture and Android's
 * Back must not drop the run silently. A battle page pushes one same-URL history entry (the
 * guard); a Back pops it, the guard goes back on top and `onBack` runs (battle2d.ts shows the same
 * "Leave the battle?" board as the in-game World Map plank, or closes the board that is open).
 *
 * In the native Android app Capacitor's `backButton` (platform layer, `onBackButton`) calls
 * `onBack` directly — with a listener registered Capacitor no longer goes back in history itself.
 *
 * The guard entry carries this page load's token, so a Forward onto our own guard is ignored, while
 * a Back onto a guard left by an earlier load of the same page (a reload) still counts as Back.
 */

const KEY = 'skyholdBackGuard';

export interface BackGuardDeps {
  readonly history?: Pick<History, 'pushState' | 'state'>;
  readonly target?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
  readonly href?: () => string;
  /** Native Back (Android); returns an unsubscribe function. */
  readonly onBackButton?: (listener: () => void) => () => void;
}

export interface BackGuard {
  dispose(): void;
}

function tokenOf(state: unknown): string | null {
  if (!state || typeof state !== 'object') return null;
  const v = (state as Record<string, unknown>)[KEY];
  return typeof v === 'string' ? v : null;
}

export function installBackGuard(onBack: () => void, deps: BackGuardDeps = {}): BackGuard {
  const hist = deps.history ?? history;
  const target = deps.target ?? window;
  const href = deps.href ?? (() => location.href);
  const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const arm = (): void => {
    try {
      hist.pushState({ [KEY]: token }, '', href());
    } catch {
      // history unavailable (sandboxed frame): Back simply leaves, as before
    }
  };
  arm();
  const onPop = (e: PopStateEvent): void => {
    // Forward onto this page's own guard: nothing was left.
    if (tokenOf(e.state) === token) return;
    arm();
    onBack();
  };
  target.addEventListener('popstate', onPop as EventListener);
  const offNative = deps.onBackButton?.(onBack) ?? ((): void => undefined);
  return {
    dispose() {
      target.removeEventListener('popstate', onPop as EventListener);
      offNative();
    },
  };
}
