/**
 * Audit repro (it.fails = the bug is present; the test flips red once it is fixed).
 *
 * Market counters are "grow-only per installation" (src/game/market.ts) and every merge takes the
 * max per writer. Settings -> Reset progress (resetProgress2D) wipes the counters but keeps the
 * installation's writer id (`skyhold_isles_market_writer`, src/platform/marketWriter.ts), so the
 * same writer starts again from 0. Loading a pre-reset save code afterwards (the documented way to
 * restore a backup: "a load can never lose progress", src/platform/saveCode.ts) max-merges two
 * unrelated histories of one writer: crystals earned after the reset vanish.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buyItem, earnCrystals } from '../../src/game/market.ts';
import { marketWriter } from '../../src/platform/marketWriter.ts';
import { createPlatformAdapter, setPlatformAdapter } from '../../src/platform/platform.ts';
import { readMarket2D } from '../../src/render2d/ui/market2d.ts';
import {
  exportSaveCode2D,
  importSaveCode2D,
  loadProgress2D,
  resetProgress2D,
  saveProgress2D,
} from '../../src/render2d/ui/progress2d.ts';

const disk = new Map<string, string>();
const storage = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => disk.set(k, v),
  removeItem: (k: string) => disk.delete(k),
};

beforeEach(() => {
  disk.clear();
  vi.stubGlobal('localStorage', storage);
  setPlatformAdapter(createPlatformAdapter({ bridge: null, mobile: null, storage }));
});
afterEach(() => {
  setPlatformAdapter(null);
  vi.unstubAllGlobals();
});

describe('market writer survives Reset progress', () => {
  it('importing a pre-reset save code never lowers the crystal wallet', () => {
    const writer = marketWriter();
    // Before the reset: a long career, most crystals spent on Heartstones.
    const p = loadProgress2D();
    earnCrystals(p.market!, writer, 1000);
    for (let i = 0; i < 45; i++) expect(buyItem(p.market!, writer, 'heartstone')).toBe(true);
    expect(saveProgress2D(p)).toBe(true);
    const backupCode = exportSaveCode2D();
    const preResetCrystals = readMarket2D().crystals;

    resetProgress2D();
    const freshWriter = marketWriter();
    expect(freshWriter).not.toBe(writer); // the reset hands out a new writer id

    // After the reset: 300 fresh crystals, nothing spent.
    const q = loadProgress2D();
    earnCrystals(q.market!, freshWriter, 300);
    expect(saveProgress2D(q)).toBe(true);
    const beforeImport = readMarket2D().crystals;
    expect(beforeImport).toBeGreaterThan(preResetCrystals);

    const res = importSaveCode2D(backupCode);
    expect(res.ok).toBe(true);
    // Merge is documented as "best of both"; today it drops to the pre-reset wallet (38 < 328).
    expect(readMarket2D().crystals).toBeGreaterThanOrEqual(beforeImport);
  });
});
