/**
 * U1 (docs/audit-logic.md): a stun stops a foe walking, jumping and diving, but heal / ward pulses and
 * the Dreadnought / Tempest tower jams keep their clocks. The painted codex states that rule on exactly
 * those foes' cards ("Watch out"), in English and Turkish.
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

describe.skipIf(!WindowCtor)('codex states the stun rule', () => {
  beforeAll(() => {
    const win = new WindowCtor!() as unknown as Window & typeof globalThis;
    const g = globalThis as unknown as Record<string, unknown>;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'localStorage']) {
      g[k] = k === 'window' ? win : (win as unknown as Record<string, unknown>)[k];
    }
    g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
  });

  async function warnNote(locale: 'en' | 'tr', foe: string): Promise<string | null> {
    const { setLocale } = await import('../../src/i18n/index.ts');
    const { openCodex2D } = await import('../../src/render2d/ui/codexSheet.ts');
    setLocale(locale);
    try {
      openCodex2D({ enemyUrl: () => null, towerUrl: () => null, onClose: () => undefined }, 'enemies');
      document.querySelector<HTMLButtonElement>(`[data-testid="codex-tile-${foe}"]`)!.click();
      const notes = [...document.querySelectorAll('[data-testid="codex-detail"] .pu-cx-note.warn small')];
      return notes.length > 0 ? notes[0].textContent : null;
    } finally {
      setLocale('en');
      document.body.innerHTML = '';
    }
  }

  it('healer, warden, Dreadnought and Tempest cards carry the rule (EN + TR)', async () => {
    const { t, setLocale } = await import('../../src/i18n/index.ts');
    const en = t('codex.stunKeeps');
    setLocale('tr');
    const tr = t('codex.stunKeeps');
    setLocale('en');
    expect(tr).not.toBe(en);
    for (const foe of ['healer', 'warden', 'boss', 'tempest']) {
      expect(await warnNote('en', foe)).toBe(en);
      expect(await warnNote('tr', foe)).toBe(tr);
    }
  });

  it('other foes (including the Blinker, whose jump waits) do not', async () => {
    for (const foe of ['grunt', 'blinker', 'burrower', 'hexer']) {
      expect(await warnNote('en', foe)).toBeNull();
    }
  });
});
