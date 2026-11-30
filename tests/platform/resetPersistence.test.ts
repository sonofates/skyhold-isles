import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { marketWriter } from '../../src/platform/marketWriter.ts';
import { createPlatformAdapter, setPlatformAdapter } from '../../src/platform/platform.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';
import {
  loadProgress2D,
  PROGRESS_2D_KEY,
  PROGRESS_2D_RESET_BACKUP_KEY,
  resetProgress2D,
} from '../../src/render2d/ui/progress2d.ts';

describe('2D reset persistence', () => {
  let disk: Map<string, string>;
  let blockedKey: string | null;
  let refuseRemoval: boolean;
  let refuseRead: boolean;
  let storage: Storage;

  beforeEach(() => {
    disk = new Map();
    blockedKey = null;
    refuseRemoval = false;
    refuseRead = false;
    storage = {
      get length() { return disk.size; },
      key: (index) => [...disk.keys()][index] ?? null,
      clear: () => disk.clear(),
      getItem: (key) => {
        if (refuseRead && key === PROGRESS_2D_KEY) throw new Error('SecurityError');
        return disk.get(key) ?? null;
      },
      setItem: (key, value) => {
        if (key === blockedKey) throw new Error('QuotaExceededError');
        disk.set(key, value);
      },
      removeItem: (key) => {
        if (refuseRemoval) throw new Error('SecurityError');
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

  it.each(['backup', 'remove', 'receipts', 'unavailable', 'read'] as const)(
    'reports a failed %s reset, preserves progress and writer, and permits a retry', (failure) => {
      const progress = createDefaultProgress(LEVELS_2D.length);
      progress.bestStars[0] = 3;
      if (failure === 'receipts') progress.market!.purchaseLedger.receipt = 100;
      const raw = JSON.stringify({ ids: LEVELS_2D.map(level => level.id), progress });
      disk.set(PROGRESS_2D_KEY, raw);
      const writer = marketWriter();
      if (failure === 'backup') blockedKey = PROGRESS_2D_RESET_BACKUP_KEY;
      if (failure === 'remove') refuseRemoval = true;
      if (failure === 'read') refuseRead = true;
      if (failure === 'receipts') blockedKey = PROGRESS_2D_KEY;
      if (failure === 'unavailable') vi.stubGlobal('localStorage', undefined);

      expect(resetProgress2D()).toBe(false);
      expect(disk.get(PROGRESS_2D_KEY)).toBe(raw);
      expect(disk.get('skyhold_isles_market_writer')).toBe(writer);

      blockedKey = null;
      refuseRemoval = false;
      refuseRead = false;
      vi.stubGlobal('localStorage', storage);
      expect(resetProgress2D()).toBe(true);
      expect(loadProgress2D().bestStars.every(stars => stars === 0)).toBe(true);
      expect(marketWriter()).not.toBe(writer);
      expect(disk.get(PROGRESS_2D_RESET_BACKUP_KEY)).toBe(raw);
      if (failure === 'receipts') {
        expect(loadProgress2D().market!.purchaseLedger).toEqual({ receipt: 0 });
      }
    },
  );

  it('keeps mirror-recovered progress and receipts if the replacement save cannot be written', () => {
    const progress = createDefaultProgress(LEVELS_2D.length);
    progress.bestStars[0] = 3;
    progress.market!.purchaseLedger.receipt = 100;
    const mirror = JSON.stringify({ ids: LEVELS_2D.map(level => level.id), progress });
    disk.set(PROGRESS_2D_KEY, '{corrupt');
    disk.set('skyhold_isles_cloud_progress2d', mirror);
    expect(loadProgress2D().bestStars[0]).toBe(3);
    blockedKey = PROGRESS_2D_KEY;
    expect(resetProgress2D()).toBe(false);
    expect(loadProgress2D().bestStars[0]).toBe(3);
    expect(loadProgress2D().market!.purchaseLedger).toEqual({ receipt: 100 });
  });
});
