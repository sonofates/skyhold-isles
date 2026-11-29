/**
 * Audit repro (i18n): the painted codex's "Empowered Elites" card shows its stat values as the
 * shared 3D codex data wrote them (`×1.75`, `×1.6`: English decimal point) instead of formatting
 * them in the player's language like every other number in the 2D UI (`num()`: TR `×1,75`).
 * src/render2d/ui/codexSheet.ts enemyStats() passes `hp.value` / `bounty.value` straight through.
 *
 * `it.fails`: the body asserts the correct behaviour, so this passes while the bug is present.
 * Uses happy-dom when it is installed (dev-only) and skips otherwise.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { ELITE_MODIFIERS } from '../../src/data/enemies.ts';

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom';
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

describe.skipIf(!WindowCtor)('audit: codex elite stats in Turkish', () => {
  beforeAll(() => {
    const win = new WindowCtor!() as unknown as Window & typeof globalThis;
    const g = globalThis as unknown as Record<string, unknown>;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'localStorage']) {
      g[k] = k === 'window' ? win : (win as unknown as Record<string, unknown>)[k];
    }
    g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
  });

  it.fails('the elite card writes its multipliers with the Turkish decimal comma', async () => {
    const { setLocale, num } = await import('../../src/i18n/index.ts');
    const { openCodex2D } = await import('../../src/render2d/ui/codexSheet.ts');
    setLocale('tr');
    try {
      openCodex2D({ enemyUrl: () => null, towerUrl: () => null, onClose: () => undefined }, 'enemies');
      document.querySelector<HTMLButtonElement>('[data-testid="codex-tile-elite"]')!.click();
      const values = [...document.querySelectorAll('[data-testid="codex-detail"] .pu-cx-stat strong')].map((n) => n.textContent);
      // Sanity: the card is the elite one and shows its three stats.
      expect(values).toHaveLength(3);
      expect(values).toContain(`×${num(ELITE_MODIFIERS.hpMul)}`); // "×1,75" (today: "×1.75")
      expect(values).toContain(`×${num(ELITE_MODIFIERS.rewardMul)}`); // "×1,6" (today: "×1.6")
    } finally {
      setLocale('en');
      document.body.innerHTML = '';
    }
  });
});
