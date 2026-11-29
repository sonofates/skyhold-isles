/**
 * Audit repro (it.fails = the bug is present; the test flips red once it is fixed).
 *
 * Fresh PC / reinstall with Steam Cloud progress: the title menu (render2d/ui/titleScreen.ts
 * buildMenu) is built from the first `loadProgress2D()` call, which only *starts* the Steam Cloud
 * hydration (progress2d.ts). Nothing rebuilds the menu when the hydration lands (only the Market
 * subscribes to `onProgress2DCloudHydrated`), so the player sees "Play" and no "Continue". Pressing
 * Play then re-checks the (now hydrated) save, asks "Start over? Your isles, stars, Workshop and
 * heroes start over." and on Yes runs resetProgress2D, which also overwrites the Steam Cloud slot.
 * The world map has the same stale-snapshot gap. Uses happy-dom (skips when it is not installed).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/render2d/ui/worldMap.ts', () => ({ mountWorldMap: async () => undefined }));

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

describe.skipIf(!WindowCtor)('title menu vs. Steam Cloud hydration (DOM)', () => {
  beforeAll(async () => {
    const win = new WindowCtor!() as unknown as Window & typeof globalThis;
    const g = globalThis as unknown as Record<string, unknown>;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'localStorage']) {
      g[k] = k === 'window' ? win : (win as unknown as Record<string, unknown>)[k];
    }
    g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
    g.Image = StubImage;
    vi.stubGlobal('fetch', async () => ({ ok: false }));
    const { setLocale } = await import('../../src/i18n/index.ts');
    setLocale('en');
  });
  afterAll(async () => {
    const { setPlatformAdapter } = await import('../../src/platform/platform.ts');
    setPlatformAdapter(null);
    vi.unstubAllGlobals();
  });

  it.fails('offers Continue once the cloud save has been pulled in', async () => {
    const { createPlatformAdapter, setPlatformAdapter } = await import('../../src/platform/platform.ts');
    const { createDefaultProgress } = await import('../../src/platform/storage.ts');
    const { LEVELS_2D } = await import('../../src/data/levels2d/index.ts');
    const { runTitle } = await import('../../src/render2d/ui/titleScreen.ts');

    // The Steam Cloud copy from the player's other PC: two islands won.
    const remote = createDefaultProgress(LEVELS_2D.length);
    remote.bestStars[0] = 3;
    remote.bestStars[1] = 2;
    remote.clears[0] = 1;
    remote.clears[1] = 1;
    remote.unlockedLevelIndex = 2;
    const cloudJson = JSON.stringify({ ids: LEVELS_2D.map((l) => l.id), progress: remote });
    let releaseCloud: () => void = () => undefined;
    const cloudGate = new Promise<void>((r) => {
      releaseCloud = r;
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
            await cloudGate; // Steam IPC answers a moment after the menu is up
            return cloudJson;
          },
          cloudWrite: async () => true,
        },
      }),
    );

    const { screen } = runTitle(new URLSearchParams('titlemenu=1'), {
      openMap: async () => undefined,
      openSettings: () => undefined,
      openCredits: () => undefined,
      confirmNewGame: async () => false,
    });
    for (let i = 0; i < 100 && screen.state().phase !== 'menu'; i++) await new Promise((r) => setTimeout(r, 50));
    expect(screen.state().phase).toBe('menu');
    expect(screen.state().buttons).toContain('title2d-new');

    releaseCloud();
    for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 10));
    // The hydration landed: the local save now holds the cloud progress ...
    const { loadProgress2D } = await import('../../src/render2d/ui/progress2d.ts');
    expect(loadProgress2D().clears[0]).toBe(1);
    // ... so the menu should offer Continue (today it still shows only Play -> "Start over?").
    expect(screen.state().buttons).toContain('title2d-continue');
  });
});
