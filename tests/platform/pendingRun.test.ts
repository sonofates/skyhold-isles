import { afterEach, expect, it, vi } from 'vitest';
import { marketWallet, sanitizeMarket } from '../../src/game/market.ts';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('recovers a refused win across reloads without repeating its grants', async () => {
  let blocked = true;
  const store = (local: boolean) => {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem(key: string, value: string) {
        if (local && blocked) throw new Error('QuotaExceededError');
        data.set(key, value);
      },
      removeItem: (key: string) => data.delete(key),
    };
  };
  vi.stubGlobal('localStorage', store(true));
  vi.stubGlobal('sessionStorage', store(false));
  const first = await import('../../src/render2d/ui/progress2d.ts');
  const result = first.recordRunResult2D({ levelId: 'l1c', won: true, stars: 3, livesRemaining: 20,
    waveReached: 10, heroId: 'bran', heroXpEarned: 100 });
  expect(first.retryPendingRun2D()).toBe(false);
  expect(localStorage.getItem(first.PROGRESS_2D_KEY)).toBeNull();
  expect(first.loadProgress2D().bestStars[0]).toBe(3);
  vi.resetModules();
  const retry = await import('../../src/render2d/ui/progress2d.ts');
  blocked = false;
  expect(retry.retryPendingRun2D()).toBe(true);
  const raw = localStorage.getItem(first.PROGRESS_2D_KEY);
  expect(raw).toBeTruthy();
  expect(retry.retryPendingRun2D()).toBe(true);
  expect(localStorage.getItem(first.PROGRESS_2D_KEY)).toBe(raw);
  vi.resetModules();
  const p = (await import('../../src/render2d/ui/progress2d.ts')).loadProgress2D();
  expect(p.bestStars[0]).toBe(3);
  expect(p.unlockedLevelIndex).toBe(1);
  expect(p.heroes?.roster.bran?.xp).toBe(100);
  expect(result.crystalsEarned).toBeGreaterThan(0);
  expect(marketWallet(p.market!).crystals).toBe(marketWallet(sanitizeMarket()).crystals + result.crystalsEarned!);
});
