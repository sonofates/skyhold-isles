import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storyPressureCount } from '../../src/data/levels/types.ts';
import { I01 } from '../../src/data/levels2d/i01.ts';
import { LEVEL_L1C, LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { featStatuses } from '../../src/game/feats.ts';
import type { RunConfig } from '../../src/game/runConfig.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { earnedSteamAchievementIds } from '../../src/platform/achievements.ts';
import type { PlatformAdapter } from '../../src/platform/platform.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';
import { campaignSummary } from '../../src/render2d/ui/ending2d.ts';
import { endlessRecordText, endNoteFor } from '../../src/render2d/ui/modeBits.ts';
import {
  applyRunResult2D, CLOUD_PROGRESS_2D_SLOT, decodeSaveCode2D, encodeSaveCode2D,
  hydrateProgress2DFromCloud, importSaveCode2D, islandStates, loadProgress2D,
  PROGRESS_2D_KEY, recordEndless2D, saveLocalProgress2D,
} from '../../src/render2d/ui/progress2d.ts';

const index = LEVELS_2D.findIndex(level => level.id === 'i01');
const level = LEVELS_2D[index];
const endless: RunConfig = { endless: true, challenges: [], daily: null };
const outcome = (waveReached: number) => ({
  levelId: level.id, won: false, stars: 0, livesRemaining: 0, waveReached, runConfig: endless,
});
const historicalProgress = () => {
  const progress = createDefaultProgress(LEVELS_2D.length);
  progress.bestEndlessWaves[index] = 14;
  return progress;
};

beforeEach(() => {
  const values = new Map<string, string>();
  const storage: Storage = {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: key => values.get(key) ?? null,
    key: i => [...values.keys()][i] ?? null,
    removeItem: key => { values.delete(key); },
    setItem: (key, value) => { values.set(key, String(value)); },
  };
  vi.stubGlobal('localStorage', storage);
  setLocale('en');
});
afterEach(() => vi.unstubAllGlobals());

describe('Endless records across campaign rhythm expansion', () => {
  it('keeps the live story boundary and the metadata-free record baseline', () => {
    expect(I01.waves).toHaveLength(10);
    expect(level.waves).toHaveLength(12);
    expect(storyPressureCount(level)).toBe(10);
    expect(storyPressureCount(I01)).toBe(10);
    expect(storyPressureCount(LEVEL_L1C)).toBe(LEVEL_L1C.waves.length);

    const progress = createDefaultProgress(LEVELS_2D.length);
    for (const wave of [1, 10, 11, 12]) {
      expect(applyRunResult2D(progress, outcome(wave)).endless).toMatchObject({ best: 0, reachedEndless: false });
      expect(recordEndless2D(level.id, wave)).toMatchObject({ best: 0, reachedEndless: false });
    }
    expect(applyRunResult2D(progress, outcome(13)).endless).toMatchObject({ best: 11, reachedEndless: true });

    const legacy = createDefaultProgress(1);
    const legacyResult = applyRunResult2D(legacy, outcome(14), [I01]);
    expect(legacyResult.endless).toMatchObject({ best: 14, reachedEndless: true });
    const plain = createDefaultProgress(LEVELS_2D.length);
    expect(applyRunResult2D(plain, { ...outcome(16), runConfig: { ...endless, endless: false } }).endless).toBeNull();
    expect(plain.bestEndlessWaves[index]).toBe(0);
  });

  it('compares new standalone records against historic I01 wave 14 without rewriting it', () => {
    saveLocalProgress2D(historicalProgress());
    for (const wave of [15, 16]) {
      expect(recordEndless2D(level.id, wave)).toEqual({ best: 14, previousBest: 14, isNewBest: false, reachedEndless: true });
      expect(loadProgress2D().bestEndlessWaves[index]).toBe(14);
    }
    expect(recordEndless2D(level.id, 17)).toEqual({ best: 15, previousBest: 14, isNewBest: true, reachedEndless: true });
    expect(loadProgress2D().bestEndlessWaves[index]).toBe(15);
    expect(loadProgress2D().bestEndlessWaves[index]).toBe(15);
  });

  it('records outcomes canonically and shows the matching live wave with its preserved medal', () => {
    const progress = historicalProgress();
    const result = applyRunResult2D(progress, outcome(16));
    expect(result.endless).toEqual({ best: 14, previousBest: 14, isNewBest: false, reachedEndless: true });
    expect(endNoteFor({
      won: false, runConfig: endless, result, wave: 16, storyWaves: 12, recordStoryWaves: 10,
    })).toMatchObject({ line1: 'Wave 16', caption: 'Best: wave 16 · Bronze medal', reward: false });
    expect(endlessRecordText(14, 12, 10)).toMatchObject({ best: 'Wave 16', tier: 1, next: 'Silver: clear wave 18 (3 more)' });
    expect(endlessRecordText(11, 12, 10).best).toBe('Wave 13');
    expect(endlessRecordText(0, 12, 10).best).toBe('No record yet');
    expect(campaignSummary(islandStates(progress)).bestEndless).toBe(16);

    const early = applyRunResult2D(progress, outcome(12));
    expect(endNoteFor({
      won: false, runConfig: endless, result: early, wave: 12, storyWaves: 12, recordStoryWaves: 10,
    })).toMatchObject({ line1: 'Wave 12/12', caption: 'Records start past wave 12' });
    expect(applyRunResult2D(progress, outcome(17)).endless).toMatchObject({ best: 15, previousBest: 14, isNewBest: true });
  });

  it('retains feat progress and Steam medal qualifications from canonical records', () => {
    const progress = historicalProgress();
    expect(featStatuses(progress, LEVELS_2D).find(feat => feat.def.id === 'stormChaser')?.current).toBe(3);
    expect(earnedSteamAchievementIds(progress, LEVELS_2D)).toContain('ENDLESS_BRONZE_MEDAL');
    expect(earnedSteamAchievementIds(progress, LEVELS_2D)).not.toContain('ENDLESS_SILVER_MEDAL');
    progress.bestEndlessWaves[index] = 21;
    expect(featStatuses(progress, LEVELS_2D).find(feat => feat.def.id === 'stormChaser')?.earned).toBe(true);
    for (const [i, island] of LEVELS_2D.slice(1, 6).entries()) {
      progress.bestEndlessWaves[i + 1] = storyPressureCount(island) + 11;
    }
    expect(earnedSteamAchievementIds(progress, LEVELS_2D)).toContain('ENDLESS_FIVE_GOLDS');
  });

  it('loads and imports old records unchanged, including repeated save-code round trips', () => {
    localStorage.setItem(PROGRESS_2D_KEY, JSON.stringify({ ids: LEVELS_2D.map(l => l.id), progress: historicalProgress() }));
    expect(loadProgress2D().bestEndlessWaves[index]).toBe(14);
    const code = encodeSaveCode2D(loadProgress2D());
    const decoded = decodeSaveCode2D(code);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) throw new Error(decoded.error);
    expect(decoded.progress.bestEndlessWaves[index]).toBe(14);
    expect(importSaveCode2D(encodeSaveCode2D(decoded.progress)).ok).toBe(true);
    expect(loadProgress2D().bestEndlessWaves[index]).toBe(14);
    recordEndless2D(level.id, 17);
    expect(importSaveCode2D(code).ok).toBe(true);
    expect(loadProgress2D().bestEndlessWaves[index]).toBe(15);
  });

  it('merges historic cloud records with new normalized results without conversion on hydration', async () => {
    const cloud = new Map([[CLOUD_PROGRESS_2D_SLOT, JSON.stringify({ ids: LEVELS_2D.map(l => l.id), progress: historicalProgress() })]]);
    const adapter: PlatformAdapter = {
      isSteam: true, isMobile: false, mobilePlatform: 'web', overlayActive: false,
      triggerHaptic: async () => false,
      onPause: () => () => {}, onResume: () => () => {}, onOverlayChange: () => () => {},
      achievements: { unlock: async () => true },
      cloudSave: {
        read: async slot => cloud.get(slot) ?? null,
        write: async (slot, json) => { cloud.set(slot, json); return true; },
      },
    };
    const first = await hydrateProgress2DFromCloud(createDefaultProgress(LEVELS_2D.length), LEVELS_2D, adapter);
    expect(first.merged.bestEndlessWaves[index]).toBe(14);
    applyRunResult2D(first.merged, outcome(17));
    saveLocalProgress2D(first.merged);
    for (let i = 0; i < 2; i++) {
      const next = await hydrateProgress2DFromCloud(loadProgress2D(), LEVELS_2D, adapter);
      expect(next.merged.bestEndlessWaves[index]).toBe(15);
      expect(JSON.parse(cloud.get(CLOUD_PROGRESS_2D_SLOT)!).progress.bestEndlessWaves[index]).toBe(15);
    }
  });
});
