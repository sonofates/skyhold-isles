import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/render2d/ui/worldMap.ts', () => ({ mountWorldMap: async () => undefined }));

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom'; // Optional, matching the existing DOM regression harnesses.
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

class StubImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_value: string) {
    setTimeout(() => this.onerror?.(), 0);
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe.skipIf(!WindowCtor)('progress reset failure feedback (DOM)', () => {
  let win: Window & typeof globalThis;
  let stored: Map<string, string>;
  let rejectBackup: boolean;

  beforeEach(async () => {
    vi.resetModules();
    win = new WindowCtor!() as Window & typeof globalThis;
    for (const key of ['window', 'document', 'location', 'navigator', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'sessionStorage', 'Node', 'SVGElement', 'ResizeObserver']) {
      vi.stubGlobal(key, key === 'window' ? win : (win as unknown as Record<string, unknown>)[key]);
    }
    vi.stubGlobal('requestAnimationFrame', win.requestAnimationFrame.bind(win));
    vi.stubGlobal('cancelAnimationFrame', win.cancelAnimationFrame.bind(win));
    vi.stubGlobal('Image', StubImage);
    vi.stubGlobal('fetch', async () => ({ ok: false, json: async () => null }));
    stored = new Map();
    rejectBackup = true;
    const storage: Storage = {
      get length() { return stored.size; },
      clear: () => stored.clear(),
      key: (index) => [...stored.keys()][index] ?? null,
      getItem: (key) => stored.get(key) ?? null,
      removeItem: (key) => { stored.delete(key); },
      setItem: (key, value) => {
        if (rejectBackup && key === 'skyhold_isles_progress2d_reset_backup') {
          throw new Error('QuotaExceededError');
        }
        stored.set(key, value);
      },
    };
    vi.stubGlobal('localStorage', storage);
    const { createPlatformAdapter, setPlatformAdapter } = await import('../../src/platform/platform.ts');
    setPlatformAdapter(createPlatformAdapter({ bridge: null, mobile: null, storage }));
  });

  afterEach(async () => {
    const { setPlatformAdapter } = await import('../../src/platform/platform.ts');
    setPlatformAdapter(null);
    win.close();
    vi.unstubAllGlobals();
  });

  async function seedProgress(): Promise<string> {
    const { createDefaultProgress } = await import('../../src/platform/storage.ts');
    const { LEVELS_2D } = await import('../../src/data/levels2d/index.ts');
    const { PROGRESS_2D_KEY } = await import('../../src/render2d/ui/progress2d.ts');
    const progress = createDefaultProgress(LEVELS_2D.length);
    progress.bestStars[0] = 3;
    progress.clears[0] = 1;
    progress.unlockedLevelIndex = 1;
    const raw = JSON.stringify({ ids: LEVELS_2D.map((level) => level.id), progress });
    stored.set(PROGRESS_2D_KEY, raw);
    return raw;
  }

  it.each(['en', 'tr'] as const)('Settings reports a failed reset in %s and lets the player retry', async (locale) => {
    const { setLocale, t } = await import('../../src/i18n/index.ts');
    setLocale(locale);
    const raw = await seedProgress();
    const { LEVELS_2D } = await import('../../src/data/levels2d/index.ts');
    const { openSettings } = await import('../../src/render2d/ui/metaScreens.ts');
    const { loadProgress2D, PROGRESS_2D_KEY } = await import('../../src/render2d/ui/progress2d.ts');
    const onChange = vi.fn();
    const sheet = openSettings({ levels: LEVELS_2D, onChange });
    try {
      const reset = sheet.body.querySelector('[data-testid="set2d-reset"]') as HTMLButtonElement;
      reset.click();
      reset.click();
      expect(sheet.body.querySelector('[role="alert"]')?.textContent).toBe(t('set.resetFailed'));
      expect(reset.disabled).toBe(false);
      expect(reset.textContent).toContain(t('set.reset'));
      expect(onChange).not.toHaveBeenCalled();
      expect(stored.get(PROGRESS_2D_KEY)).toBe(raw);

      rejectBackup = false;
      reset.click();
      reset.click();
      expect(reset.disabled).toBe(true);
      expect(reset.textContent).toContain(t('set.resetDone'));
      expect(onChange).toHaveBeenCalledOnce();
      expect(loadProgress2D().clears.every((count) => count === 0)).toBe(true);
    } finally {
      sheet.close();
    }
  });

  it.each(['en', 'tr'] as const)('New game stays on the title after a failed reset in %s, then retries', async (locale) => {
    const { setLocale, t } = await import('../../src/i18n/index.ts');
    setLocale(locale);
    const raw = await seedProgress();
    const { runTitle } = await import('../../src/render2d/ui/titleScreen.ts');
    const { loadProgress2D, PROGRESS_2D_KEY } = await import('../../src/render2d/ui/progress2d.ts');
    const openMap = vi.fn(async () => undefined);
    const confirmNewGame = vi.fn(async () => true);
    const { screen, done } = runTitle(new URLSearchParams('titlemenu=1'), {
      openMap,
      confirmNewGame,
      openSettings: () => undefined,
      openCredits: () => undefined,
    });
    for (let i = 0; i < 60 && screen.state().phase !== 'menu'; i++) await wait(50);
    expect(screen.state().phase).toBe('menu');
    await wait(400); // Past the title's guard against the tap that opened the menu.
    const fresh = screen.el.querySelector('[data-testid="title2d-new"]') as HTMLButtonElement;
    fresh.click();
    await wait(0);
    expect(confirmNewGame).toHaveBeenCalledOnce();
    expect(openMap).not.toHaveBeenCalled();
    expect(screen.state().phase).toBe('menu');
    expect(screen.el.querySelector('[role="alert"]')?.textContent).toBe(t('set.resetFailed'));
    expect(stored.get(PROGRESS_2D_KEY)).toBe(raw);

    rejectBackup = false;
    fresh.click();
    await wait(0);
    expect(confirmNewGame).toHaveBeenCalledTimes(2);
    expect(openMap).toHaveBeenCalledOnce();
    expect(screen.state().phase).toBe('leaving');
    expect(loadProgress2D().clears.every((count) => count === 0)).toBe(true);
    screen.el.dispatchEvent(new win.Event('transitionend'));
    await done;
  });

  it.each(['en', 'tr'] as const)('the legacy reset row reports failure in %s and keeps confirmation available for retry', async (locale) => {
    const { setLocale, t } = await import('../../src/i18n/index.ts');
    setLocale(locale);
    const { ResetProgressRow } = await import('../../src/ui/resetProgress.ts');
    let succeeds = false;
    const onConfirm = vi.fn(() => succeeds);
    const row = new ResetProgressRow(onConfirm);
    document.body.append(row.el);
    const open = row.el.querySelector('[data-testid="btn-reset-progress"]') as HTMLButtonElement;
    const confirm = row.el.querySelector('[data-testid="btn-reset-confirm"]') as HTMLButtonElement;
    open.click();
    confirm.click();
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(row.el.querySelector('[role="alert"]')?.textContent).toBe(t('set.resetFailed'));
    expect(row.el.querySelector('.reset-confirm')?.classList.contains('hidden')).toBe(false);
    expect(confirm.disabled).toBe(false);

    succeeds = true;
    confirm.click();
    expect(onConfirm).toHaveBeenCalledTimes(2);
    expect(row.el.querySelector('.reset-confirm')?.classList.contains('hidden')).toBe(true);
    expect(open.classList.contains('hidden')).toBe(false);
  });

  it('keeps legacy void reset callbacks compatible', async () => {
    const { ResetProgressRow } = await import('../../src/ui/resetProgress.ts');
    const onConfirm = vi.fn(() => undefined);
    const row = new ResetProgressRow(onConfirm);
    (row.el.querySelector('[data-testid="btn-reset-progress"]') as HTMLButtonElement).click();
    (row.el.querySelector('[data-testid="btn-reset-confirm"]') as HTMLButtonElement).click();
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(row.el.querySelector('.reset-confirm')?.classList.contains('hidden')).toBe(true);
  });
});
