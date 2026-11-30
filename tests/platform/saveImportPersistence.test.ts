import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../../src/data/levels/index.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { foldPendingCloudThreeWay } from '../../src/platform/cloudSync.ts';
import { GameSession } from '../../src/platform/gameSession.ts';
import { createPlatformAdapter, setPlatformAdapter } from '../../src/platform/platform.ts';
import { encodeSaveCode } from '../../src/platform/saveCode.ts';
import {
  createDefaultProgress,
  loadProgress,
  markCloudHydrated,
  markProgressPostHydrated,
  recordCloudHydrationSnapshot,
  saveProgress,
} from '../../src/platform/storage.ts';
import {
  encodeSaveCode2D,
  importSaveCode2D,
  loadProgress2D,
  PROGRESS_2D_KEY,
} from '../../src/render2d/ui/progress2d.ts';

describe('save-code import persistence', () => {
  let stored: Map<string, string>;
  let refuseWrites: boolean;

  beforeEach(() => {
    setLocale('en');
    stored = new Map();
    refuseWrites = false;
    const storage: Storage = {
      get length() { return stored.size; },
      clear: () => stored.clear(),
      key: (index) => [...stored.keys()][index] ?? null,
      getItem: (key) => stored.get(key) ?? null,
      removeItem: (key) => { stored.delete(key); },
      setItem: (key, value) => {
        if (refuseWrites) throw new Error('QuotaExceededError');
        stored.set(key, value);
      },
    };
    vi.stubGlobal('localStorage', storage);
    setPlatformAdapter(createPlatformAdapter({ bridge: null, mobile: null, storage }));
  });

  afterEach(() => {
    setLocale('en');
    setPlatformAdapter(null);
    vi.unstubAllGlobals();
  });

  it.each([
    ['en', 'could not be stored'],
    ['tr', 'saklanamadı'],
  ] as const)('reports a quota failure in %s without claiming the imported progress was saved, and can retry', (locale, errorText) => {
    setLocale(locale);
    const original = createDefaultProgress(LEVELS_2D.length);
    original.bestStars[0] = 1;
    const raw = JSON.stringify({ ids: LEVELS_2D.map(level => level.id), progress: original });
    stored.set(PROGRESS_2D_KEY, raw);

    const incoming = createDefaultProgress(LEVELS_2D.length);
    incoming.bestStars[0] = 3;
    incoming.bestStars[1] = 2;
    const code = encodeSaveCode2D(incoming);

    refuseWrites = true;
    const failed = importSaveCode2D(code);
    expect(failed.ok).toBe(false);
    if (!failed.ok) expect(failed.error).toContain(errorText);
    expect(stored.get(PROGRESS_2D_KEY)).toBe(raw);
    expect(loadProgress2D().bestStars.slice(0, 2)).toEqual([1, 0]);

    refuseWrites = false;
    expect(importSaveCode2D(code).ok).toBe(true);
    expect(loadProgress2D().bestStars.slice(0, 2)).toEqual([3, 2]);
  });

  it('reports failure when browser storage is unavailable', () => {
    const incoming = createDefaultProgress(LEVELS_2D.length);
    incoming.bestStars[0] = 3;
    const code = encodeSaveCode2D(incoming);
    vi.stubGlobal('localStorage', undefined);
    expect(importSaveCode2D(code).ok).toBe(false);
    expect(stored.has(PROGRESS_2D_KEY)).toBe(false);
  });

  it.each([
    ['en', 'could not be stored', false],
    ['tr', 'saklanamadı', false],
    ['en', 'could not be stored', true],
  ] as const)('keeps a 3D import transactional on storage failure (%s, "%s", unavailable=%s)', (locale, errorText, unavailable) => {
    setLocale(locale);
    const key = 'skyhold_isles_progress_v1';
    const original = createDefaultProgress(LEVELS.length);
    original.bestStars[0] = 1;
    const raw = JSON.stringify(original);
    stored.set(key, raw);
    const incoming = createDefaultProgress(LEVELS.length);
    incoming.bestStars[0] = 3;
    incoming.bestStars[1] = 2;
    const code = encodeSaveCode(incoming);
    const confirm = vi.fn();
    const back = vi.fn();
    const imported = vi.fn();
    const redraw = vi.fn();
    const session = new GameSession(
      { setQuality: () => {} } as never,
      { playUiConfirm: confirm, playUiBack: back } as never,
    );
    session.attachRuntime({
      content: { onProgressImported: imported },
      overlays: {
        mainMenu: { setOpen: redraw },
        levelSelect: { setOpen: redraw },
        workshop: { setOpen: redraw },
      },
    } as never);
    const before = JSON.stringify(session.progress);
    const storage = localStorage;
    try {
      refuseWrites = true;
      if (unavailable) vi.stubGlobal('localStorage', undefined);
      const failed = session.importSaveCode(code);
      expect(failed.ok).toBe(false);
      expect(failed.message).toContain(errorText);
      expect(JSON.stringify(session.progress)).toBe(before);
      expect(stored.get(key)).toBe(raw);
      expect(confirm).not.toHaveBeenCalled();
      expect(imported).not.toHaveBeenCalled();
      expect(redraw).not.toHaveBeenCalled();
      expect(back).toHaveBeenCalledOnce();

      refuseWrites = false;
      if (unavailable) vi.stubGlobal('localStorage', storage);
      expect(session.importSaveCode(code).ok).toBe(true);
      expect(session.progress.bestStars.slice(0, 2)).toEqual([3, 2]);
      expect(loadProgress(LEVELS.length).bestStars.slice(0, 2)).toEqual([3, 2]);
      expect(confirm).toHaveBeenCalledOnce();
      expect(imported).toHaveBeenCalledOnce();
      expect(redraw).toHaveBeenCalledTimes(3);
    } finally {
      session.dispose();
    }
  });

  it('does not publish a failed 3D write to Steam or promote it into the hydration snapshot', () => {
    const original = createDefaultProgress(LEVELS.length);
    original.bestStars[0] = 1;
    stored.set('skyhold_isles_progress_v1', JSON.stringify(original));
    const cloudWrite = vi.fn(async () => true);
    const adapter = createPlatformAdapter({
      bridge: {
        isSteam: true,
        unlockAchievement: async () => true,
        cloudRead: async () => null,
        cloudWrite,
      },
      mobile: null,
      storage: localStorage,
    });
    setPlatformAdapter(adapter);
    markCloudHydrated(adapter);
    recordCloudHydrationSnapshot(adapter, original, original, foldPendingCloudThreeWay);
    const candidate = createDefaultProgress(LEVELS.length);
    candidate.bestStars[0] = 3;
    markProgressPostHydrated(candidate);

    refuseWrites = true;
    expect(saveProgress(candidate)).toBe(false);
    expect(cloudWrite).not.toHaveBeenCalled();
    refuseWrites = false;
    const stale = createDefaultProgress(LEVELS.length);
    stale.bestStars[0] = 1;
    expect(saveProgress(stale)).toBe(true);
    expect(stale.bestStars[0]).toBe(1);
    expect(loadProgress(LEVELS.length).bestStars[0]).toBe(1);
    expect(cloudWrite).toHaveBeenCalledOnce();
  });
});
