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

function tabStore() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
}

it.each(['blank', 'saved', 'receipt', 'failed', 'remove', 'new-win'] as const)(
  'respects another tab’s New Game when retrying a pending win (%s)', async scenario => {
    const disk = tabStore(), tab = tabStore();
    vi.stubGlobal('localStorage', disk);
    vi.stubGlobal('sessionStorage', tab);
    const a = await import('../../src/render2d/ui/progress2d.ts');
    const win = { levelId: 'l1c', won: true, stars: 2, livesRemaining: 15, waveReached: 10,
      heroId: 'bran', heroXpEarned: 100 } as const;
    if (scenario !== 'blank') a.recordRunResult2D(win);
    if (scenario === 'receipt' || scenario === 'failed') {
      const p = a.loadProgress2D();
      p.market!.purchaseLedger.receipt = 100;
      expect(a.saveProgress2D(p)).toBe(true);
    }
    const write = disk.setItem;
    disk.setItem = (key, value) => {
      if (key === a.PROGRESS_2D_KEY) throw new Error('quota');
      write(key, value);
    };
    a.recordRunResult2D({ ...win, stars: 3, livesRemaining: 20 });
    expect(a.retryPendingRun2D()).toBe(false);
    vi.resetModules();
    vi.stubGlobal('sessionStorage', tabStore());
    const b = await import('../../src/render2d/ui/progress2d.ts');
    if (scenario !== 'failed') disk.setItem = write;
    const failed = scenario === 'failed' || scenario === 'remove';
    const remove = disk.removeItem;
    if (scenario === 'remove') disk.removeItem = () => { throw new Error('security'); };
    expect(b.resetProgress2D()).toBe(!failed);
    disk.removeItem = remove;
    disk.setItem = write;
    if (scenario === 'new-win') b.recordRunResult2D(win);
    vi.stubGlobal('sessionStorage', tab);
    // Cover both a still-open tab and retry after browser reload.
    vi.resetModules();
    const retry = scenario === 'saved' || scenario === 'new-win'
      ? await import('../../src/render2d/ui/progress2d.ts') : a;
    expect(retry.retryPendingRun2D()).toBe(true);
    expect(tab.getItem(a.PROGRESS_2D_KEY + '_run')).toBeNull();
    const after = b.loadProgress2D();
    expect(after.bestStars[0]).toBe(failed ? 3 : scenario === 'new-win' ? 2 : 0);
    expect(after.heroes?.roster.bran?.xp ?? 0).toBe(failed ? 200 : scenario === 'new-win' ? 100 : 0);
    if (scenario === 'receipt') expect(after.market!.purchaseLedger).toEqual({ receipt: 0 });
  },
);
