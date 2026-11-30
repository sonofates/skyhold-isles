/** Returning from Settings reopened by a language reload must reflect a reset save. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/render2d/ui/worldMap.ts', () => ({ mountWorldMap: async () => undefined }));

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom';
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

class StubImage {
  onerror: (() => void) | null = null;
  set src(_value: string) { setTimeout(() => this.onerror?.(), 0); }
}

describe.skipIf(!WindowCtor)('title return from language-switch Settings (DOM)', () => {
  beforeEach(async () => {
    vi.resetModules();
    const win = new WindowCtor!() as Window & typeof globalThis;
    for (const key of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'localStorage']) {
      vi.stubGlobal(key, key === 'window' ? win : (win as unknown as Record<string, unknown>)[key]);
    }
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 0));
    vi.stubGlobal('Image', StubImage);
    vi.stubGlobal('fetch', async () => ({ ok: false }));
    const { setLocale } = await import('../../src/i18n/index.ts');
    setLocale('en');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('replaces Continue and the old tally with Play after progress is reset', async () => {
    const { createDefaultProgress } = await import('../../src/platform/storage.ts');
    const { LEVELS_2D } = await import('../../src/data/levels2d/index.ts');
    const { saveProgress2D, resetProgress2D } = await import('../../src/render2d/ui/progress2d.ts');
    const { runTitle } = await import('../../src/render2d/ui/titleScreen.ts');
    const progress = createDefaultProgress(LEVELS_2D.length);
    progress.clears[0] = 1;
    progress.bestStars[0] = 3;
    progress.unlockedLevelIndex = 1;
    saveProgress2D(progress);
    let returnFromSettings: (() => void) | undefined;
    const { screen } = runTitle(new URLSearchParams('titleopen=settings'), {
      openMap: async () => undefined,
      openSettings: (onClose) => { returnFromSettings = onClose; },
      openCredits: () => undefined,
      confirmNewGame: async () => false,
    });
    await vi.waitFor(() => expect(returnFromSettings).toBeTypeOf('function'), { timeout: 5000 });
    expect(screen.state().buttons).toContain('title2d-continue');
    expect(screen.el.querySelector('.pu-title-note')).not.toBeNull();
    resetProgress2D();
    returnFromSettings!();
    expect(screen.state().buttons).not.toContain('title2d-continue');
    expect(screen.state().buttons).toContain('title2d-new');
    expect(screen.el.querySelector('.pu-title-note')).toBeNull();
    expect((document.activeElement as HTMLElement).dataset.testid).toBe('title2d-settings');
  });
});
