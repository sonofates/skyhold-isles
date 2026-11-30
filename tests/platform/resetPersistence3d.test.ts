import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../../src/data/levels/index.ts';
import { GameSession } from '../../src/platform/gameSession.ts';
import { marketWriter } from '../../src/platform/marketWriter.ts';
import { createPlatformAdapter, setPlatformAdapter } from '../../src/platform/platform.ts';
import {
  createDefaultProgress,
  getProgressResetGen,
  loadProgress,
  PROGRESS_RESET_BACKUP_KEY,
  resetProgressSave,
} from '../../src/platform/storage.ts';

const PRIMARY = 'skyhold_isles_progress_v1';
const MIRROR = 'skyhold_isles_cloud_progress';

describe('legacy 3D reset persistence', () => {
  let disk: Map<string, string>;
  let blockedWrite: string | null;
  let refuseMirrorRemoval: boolean;
  let refuseRead: boolean;
  let storage: Storage;

  beforeEach(() => {
    disk = new Map();
    blockedWrite = null;
    refuseMirrorRemoval = false;
    refuseRead = false;
    storage = {
      get length() { return disk.size; },
      clear: () => disk.clear(),
      key: (index) => [...disk.keys()][index] ?? null,
      getItem: (key) => {
        if (refuseRead && key === PRIMARY) throw new Error('SecurityError');
        return disk.get(key) ?? null;
      },
      setItem: (key, value) => {
        if (key === blockedWrite) throw new Error('QuotaExceededError');
        disk.set(key, value);
      },
      removeItem: (key) => {
        if (refuseMirrorRemoval && key === MIRROR) throw new Error('SecurityError');
        disk.delete(key);
      },
    };
    vi.stubGlobal('localStorage', storage);
    setPlatformAdapter(createPlatformAdapter({ bridge: null, mobile: null, storage }));
  });

  afterEach(() => {
    setPlatformAdapter(null);
    vi.unstubAllGlobals();
  });

  function seedProgress(): string {
    const progress = createDefaultProgress(LEVELS.length);
    progress.bestStars[0] = 3;
    progress.market!.purchaseLedger.receipt = 100;
    const raw = JSON.stringify(progress);
    disk.set(PRIMARY, raw);
    disk.set(MIRROR, raw);
    disk.set('skyhold_isles_settings_v1', '{"muted":true}');
    return raw;
  }

  it.each(['backup', 'write', 'mirror', 'read', 'unavailable'] as const)(
    'fails closed on a %s error without resetting the writer or publishing to Steam, then retries', (failure) => {
      const raw = seedProgress();
      const writer = marketWriter();
      const cloudWrite = vi.fn(async () => true);
      setPlatformAdapter(createPlatformAdapter({
        storage,
        mobile: null,
        bridge: { isSteam: true, cloudRead: async () => null, cloudWrite, unlockAchievement: async () => true },
      }));
      const generation = getProgressResetGen();
      if (failure === 'backup') blockedWrite = PROGRESS_RESET_BACKUP_KEY;
      if (failure === 'write') blockedWrite = PRIMARY;
      if (failure === 'mirror') refuseMirrorRemoval = true;
      if (failure === 'read') refuseRead = true;
      if (failure === 'unavailable') vi.stubGlobal('localStorage', undefined);

      expect(resetProgressSave(LEVELS.length)).toBeNull();
      expect(disk.get(PRIMARY)).toBe(raw);
      expect(disk.get('skyhold_isles_market_writer')).toBe(writer);
      expect(getProgressResetGen()).toBe(generation);
      expect(cloudWrite).not.toHaveBeenCalled();

      blockedWrite = null;
      refuseMirrorRemoval = false;
      refuseRead = false;
      vi.stubGlobal('localStorage', storage);
      const fresh = resetProgressSave(LEVELS.length);
      expect(fresh).not.toBeNull();
      expect(fresh?.bestStars.every((stars) => stars === 0)).toBe(true);
      expect(fresh?.market?.purchaseLedger).toEqual({ receipt: 0 });
      expect(loadProgress(LEVELS.length).market?.purchaseLedger).toEqual({ receipt: 0 });
      expect(getProgressResetGen()).toBe(generation + 1);
      expect(marketWriter()).not.toBe(writer);
      expect(cloudWrite).toHaveBeenCalledOnce();
      expect(disk.get(PROGRESS_RESET_BACKUP_KEY)).toBe(raw);
      expect(disk.get('skyhold_isles_settings_v1')).toBe('{"muted":true}');
      // Receipt-only reset records are empty progress and must not replace the real backup.
      expect(resetProgressSave(LEVELS.length)).not.toBeNull();
      expect(disk.get(PROGRESS_RESET_BACKUP_KEY)).toBe(raw);
    },
  );

  it('retains mirror-recovered progress and receipts if writing the replacement fails', () => {
    seedProgress();
    disk.set(PRIMARY, '{corrupt');
    blockedWrite = PRIMARY;
    expect(resetProgressSave(LEVELS.length)).toBeNull();
    expect(loadProgress(LEVELS.length).bestStars[0]).toBe(3);
    expect(loadProgress(LEVELS.length).market?.purchaseLedger).toEqual({ receipt: 100 });
  });

  it('keeps the live session, content and success UI unchanged after failure, then retries', () => {
    const raw = seedProgress();
    const resetContent = vi.fn();
    const redraw = vi.fn();
    const toast = vi.fn();
    const back = vi.fn();
    const session = new GameSession(
      { setQuality: () => {} } as never,
      { playUiBack: back } as never,
    );
    session.attachRuntime({
      content: { onProgressReset: resetContent },
      overlays: {
        mainMenu: { setOpen: redraw },
        levelSelect: { setOpen: redraw },
        workshop: { setOpen: redraw },
        toast: { show: toast },
      },
    } as never);
    const before = JSON.stringify(session.progress);
    const levelBefore = session.currentLevelIndex;
    blockedWrite = PROGRESS_RESET_BACKUP_KEY;
    try {
      expect(session.resetProgress()).toBe(false);
      expect(JSON.stringify(session.progress)).toBe(before);
      expect(session.currentLevelIndex).toBe(levelBefore);
      expect(resetContent).not.toHaveBeenCalled();
      expect(redraw).not.toHaveBeenCalled();
      expect(toast).not.toHaveBeenCalled();
      expect(disk.get(PRIMARY)).toBe(raw);

      blockedWrite = null;
      expect(session.resetProgress()).toBe(true);
      expect(session.currentLevelIndex).toBe(0);
      expect(session.progress.bestStars.every((stars) => stars === 0)).toBe(true);
      expect(session.progress.market?.purchaseLedger).toEqual({ receipt: 0 });
      expect(resetContent).toHaveBeenCalledOnce();
      expect(redraw).toHaveBeenCalledTimes(3);
      expect(toast).toHaveBeenCalledOnce();
    } finally {
      session.dispose();
    }
  });
});
