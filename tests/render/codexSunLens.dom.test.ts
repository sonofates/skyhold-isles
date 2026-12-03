/**
 * The painted codex page of the Sun Lens: the "New in Chapter 6" note and the line saying it is built on
 * Strongest targeting, in English and Turkish; older towers carry neither.
 *
 * Uses happy-dom when it is installed (dev-only) and skips otherwise.
 */
import { beforeAll, describe, expect, it } from 'vitest';

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom';
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

describe.skipIf(!WindowCtor)('codex page of the Sun Lens', () => {
  beforeAll(() => {
    const win = new WindowCtor!() as unknown as Window & typeof globalThis;
    const g = globalThis as unknown as Record<string, unknown>;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'localStorage']) {
      g[k] = k === 'window' ? win : (win as unknown as Record<string, unknown>)[k];
    }
    g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
  });

  async function pageText(locale: 'en' | 'tr', tower: string): Promise<string> {
    const { setLocale } = await import('../../src/i18n/index.ts');
    const { openCodex2D } = await import('../../src/render2d/ui/codexSheet.ts');
    setLocale(locale);
    try {
      openCodex2D({ enemyUrl: () => null, towerUrl: () => null, onClose: () => undefined }, 'towers');
      const tile = document.querySelector<HTMLButtonElement>(`[data-testid="codex-tile-${tower}"]`);
      expect(tile, `tile ${tower}`).not.toBeNull();
      tile!.click();
      return document.querySelector('[data-testid="codex-detail"]')?.textContent ?? '';
    } finally {
      setLocale('en');
      document.body.innerHTML = '';
    }
  }

  it('says when it joins and that it aims at the strongest foe (EN + TR)', async () => {
    const { t, setLocale } = await import('../../src/i18n/index.ts');
    for (const locale of ['en', 'tr'] as const) {
      setLocale(locale);
      const joins = t('codex.towerJoins', { n: 6 });
      const aims = t('codex.aimsStrongest');
      setLocale('en');
      const text = await pageText(locale, 'sunlens');
      expect(text).toContain(joins);
      expect(text).toContain(aims);
    }
  });

  it('older towers say neither', async () => {
    const { t } = await import('../../src/i18n/index.ts');
    for (const tower of ['archer', 'ballista', 'tesla', 'beacon']) {
      const text = await pageText('en', tower);
      expect(text).not.toContain(t('codex.aimsStrongest'));
      expect(text).not.toContain('New in Chapter');
    }
  });
});
