import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { createPlatformAdapter, setPlatformAdapter } from '../../src/platform/platform.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';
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
});
