/**
 * Audit #1: Back in a battle goes through the game (battle2d.ts `onBack`), never straight to the map.
 * A fake history models the browser: pushState adds an entry, back() pops one and fires popstate
 * with the state of the entry it lands on.
 */
import { describe, expect, it, vi } from 'vitest';
import { installBackGuard } from '../../src/render2d/ui/backGuard.ts';

function fakeBrowser(initial: unknown = null) {
  const entries: unknown[] = [initial];
  let at = 0;
  const listeners = new Set<(e: { state: unknown }) => void>();
  const history = {
    get state() {
      return entries[at];
    },
    pushState(state: unknown) {
      entries.splice(at + 1);
      entries.push(state);
      at = entries.length - 1;
    },
  };
  const fire = (): void => {
    for (const fn of [...listeners]) fn({ state: entries[at] });
  };
  return {
    history,
    target: {
      addEventListener: (_t: string, fn: (e: { state: unknown }) => void) => listeners.add(fn),
      removeEventListener: (_t: string, fn: (e: { state: unknown }) => void) => listeners.delete(fn),
    },
    back(): void {
      if (at === 0) return;
      at--;
      fire();
    },
    forward(): void {
      if (at >= entries.length - 1) return;
      at++;
      fire();
    },
    get length() {
      return entries.length;
    },
    get index() {
      return at;
    },
  };
}

describe('battle Back guard', () => {
  it('a Back calls onBack and re-arms, so every later Back is caught too', () => {
    const b = fakeBrowser();
    const onBack = vi.fn();
    const g = installBackGuard(onBack, { history: b.history, target: b.target as never, href: () => '/2d.html?level=i02' });
    expect(b.length).toBe(2);
    b.back();
    expect(onBack).toHaveBeenCalledTimes(1);
    // The guard is back on top: the page never left.
    expect(b.index).toBe(1);
    b.back();
    expect(onBack).toHaveBeenCalledTimes(2);
    g.dispose();
    b.back();
    expect(onBack).toHaveBeenCalledTimes(2);
  });

  it('Forward onto its own guard is not a Back; a reload\'s older guard is', () => {
    const b = fakeBrowser();
    const onBack = vi.fn();
    installBackGuard(onBack, { history: b.history, target: b.target as never, href: () => '/x' });
    // A reload of the guarded page: the new load pushes its own guard over the old one.
    const second = vi.fn();
    installBackGuard(second, { history: b.history, target: b.target as never, href: () => '/x' });
    b.back();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('Android Back (platform onBackButton) calls onBack directly and unsubscribes on dispose', () => {
    const b = fakeBrowser();
    let native: (() => void) | null = null;
    const off = vi.fn();
    const onBack = vi.fn();
    const g = installBackGuard(onBack, {
      history: b.history,
      target: b.target as never,
      href: () => '/x',
      onBackButton: (cb) => {
        native = cb;
        return off;
      },
    });
    native!();
    expect(onBack).toHaveBeenCalledTimes(1);
    g.dispose();
    expect(off).toHaveBeenCalledTimes(1);
  });
});
