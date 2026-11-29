/**
 * Steam Cloud hydration lands after the first loadProgress2D(): the title menu and the world map must
 * redraw from the pulled save, and a "Play" menu whose save turned out to have progress must never
 * ask "Start over?" (it continues that save). Uses happy-dom (skips when it is not installed).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom'; // variable specifier: not a declared dependency
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

class StubImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_v: string) {
    setTimeout(() => this.onerror?.(), 0);
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe.skipIf(!WindowCtor)('redraw on Steam Cloud hydration (DOM)', () => {
  beforeAll(async () => {
    const win = new WindowCtor!() as unknown as Window & typeof globalThis;
    const g = globalThis as unknown as Record<string, unknown>;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'localStorage', 'sessionStorage', 'Node', 'SVGElement', 'ResizeObserver']) {
      g[k] = k === 'window' ? win : (win as unknown as Record<string, unknown>)[k];
    }
    g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
    g.cancelAnimationFrame = (id: number) => clearTimeout(id);
    g.Image = StubImage;
    vi.stubGlobal('fetch', async () => ({ ok: false, json: async () => null }));
    const { setLocale } = await import('../../src/i18n/index.ts');
    setLocale('en');
  });
  afterAll(async () => {
    const { setPlatformAdapter } = await import('../../src/platform/platform.ts');
    setPlatformAdapter(null);
    vi.unstubAllGlobals();
  });

  async function steamWithCloud(): Promise<() => void> {
    const { createPlatformAdapter, setPlatformAdapter } = await import('../../src/platform/platform.ts');
    const { createDefaultProgress } = await import('../../src/platform/storage.ts');
    const { LEVELS_2D } = await import('../../src/data/levels2d/index.ts');
    const remote = createDefaultProgress(LEVELS_2D.length);
    remote.bestStars[0] = 3;
    remote.bestStars[1] = 2;
    remote.clears[0] = 1;
    remote.clears[1] = 1;
    remote.unlockedLevelIndex = 2;
    const cloudJson = JSON.stringify({ ids: LEVELS_2D.map((l) => l.id), progress: remote });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    localStorage.clear();
    setPlatformAdapter(
      createPlatformAdapter({
        mobile: null,
        storage: localStorage,
        bridge: {
          isSteam: true,
          unlockAchievement: async () => false,
          cloudRead: async (slot: string) => {
            if (slot !== 'progress2d') return null;
            await gate;
            return cloudJson;
          },
          cloudWrite: async () => true,
        },
      }),
    );
    return release;
  }

  it('the world map redraws its stars when the cloud save lands', async () => {
    vi.resetModules();
    const release = await steamWithCloud();
    document.body.replaceChildren();
    const { mountWorldMap } = await import('../../src/render2d/ui/worldMap.ts');
    await mountWorldMap(new URLSearchParams());
    const map = (window as unknown as { __map: { chapters(): { stars: number; cleared: number }[] } }).__map;
    const cleared = () => map.chapters().reduce((a, c) => a + c.cleared, 0);
    const stars = () => map.chapters().reduce((a, c) => a + c.stars, 0);
    expect(cleared()).toBe(0);
    expect(stars()).toBe(0);
    release();
    for (let i = 0; i < 20 && cleared() === 0; i++) await wait(10);
    // The map now matches a fresh read of the hydrated save.
    const { chapterStates } = await import('../../src/render2d/ui/chapterState.ts');
    const { islandStates, loadProgress2D } = await import('../../src/render2d/ui/progress2d.ts');
    const want = chapterStates(islandStates(loadProgress2D()));
    expect(cleared()).toBeGreaterThan(0);
    expect(stars()).toBeGreaterThan(0);
    expect(cleared()).toBe(want.reduce((a, c) => a + c.cleared, 0));
    expect(stars()).toBe(want.reduce((a, c) => a + c.stars, 0));
  });

  it('Play on a menu built before the save was known continues it (no "Start over?", no reset)', async () => {
    vi.resetModules();
    vi.doMock('../../src/render2d/ui/worldMap.ts', () => ({ mountWorldMap: async () => undefined }));
    const { createPlatformAdapter, setPlatformAdapter } = await import('../../src/platform/platform.ts');
    localStorage.clear();
    setPlatformAdapter(createPlatformAdapter({ bridge: null, mobile: null, storage: localStorage }));
    document.body.replaceChildren();
    const { runTitle } = await import('../../src/render2d/ui/titleScreen.ts');
    const { loadProgress2D, saveProgress2D } = await import('../../src/render2d/ui/progress2d.ts');
    let asked = 0;
    let opened = 0;
    const { screen } = runTitle(new URLSearchParams('titlemenu=1'), {
      openMap: async () => {
        opened++;
      },
      openSettings: () => undefined,
      openCredits: () => undefined,
      confirmNewGame: async () => {
        asked++;
        return true;
      },
    });
    for (let i = 0; i < 100 && screen.state().phase !== 'menu'; i++) await wait(50);
    expect(screen.state().buttons).toContain('title2d-new');
    expect(screen.state().buttons).not.toContain('title2d-continue');
    // Progress appears behind the menu without a hydration event (another tab, a late write).
    const p = loadProgress2D();
    p.clears[0] = 1;
    p.bestStars[0] = 3;
    p.unlockedLevelIndex = 1;
    expect(saveProgress2D(p)).toBe(true);
    await wait(400); // past the menu's tap guard
    (document.querySelector('[data-testid="title2d-new"]') as HTMLButtonElement).click();
    for (let i = 0; i < 20 && opened === 0; i++) await wait(10);
    expect(asked).toBe(0);
    expect(opened).toBe(1);
    expect(loadProgress2D().clears[0]).toBe(1);
    vi.doUnmock('../../src/render2d/ui/worldMap.ts');
  });
});
