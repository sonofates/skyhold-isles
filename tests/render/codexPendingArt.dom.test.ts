/**
 * Codex portraits of foes whose painting is still pending (the chapter-six foes): when this run did not
 * load the foe, `codexEnemyUrl` points at its own (missing) file, so the codex falls back image by image
 * along the manifest chain to the stand-in's sprite instead of drawing a broken image.
 *
 * The DOM half uses happy-dom when it is installed (dev-only) and skips otherwise.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { codexEnemyFallbackUrls, codexEnemyUrl } from '../../src/render2d/codex2d.ts';
import { parseManifest } from '../../src/render2d/manifest.ts';

const manifest = parseManifest(JSON.parse(readFileSync(join(__dirname, '../../public/art2d/manifest.json'), 'utf8')));
const art = (enemies: Record<string, unknown> = {}, present: string[] = []): never =>
  ({ manifest, baseUrl: '/art2d/', present: new Set(present), enemies }) as never;

describe('codex fallback portraits', () => {
  it('follow the manifest chain of a pending-art foe the run did not load', () => {
    const a = art();
    expect(codexEnemyUrl(a, 'mirage')).toBe('/art2d/' + manifest.enemies.mirage.file);
    const mirage = codexEnemyFallbackUrls(a, 'mirage');
    expect(mirage[0]).toBe('/art2d/' + manifest.enemies.veilcaster.file);
    expect(codexEnemyFallbackUrls(a, 'glasswing')[0]).toBe('/art2d/' + manifest.enemies.kite.file);
    expect(codexEnemyFallbackUrls(a, 'dune_wyrm')[0]).toBe('/art2d/' + manifest.enemies.kilnback.file);
  });

  it('use the loaded stand-in front file when the run has it', () => {
    const a = art({ veilcaster: { mode: 'static', frontFile: 'enemy-veilcaster-front.webp' } }, ['enemy-veilcaster-front.webp']);
    expect(codexEnemyFallbackUrls(a, 'mirage')[0]).toBe('/art2d/enemy-veilcaster-front.webp');
  });

  it('are empty for a painted foe without a fallback and for unknown ids', () => {
    expect(codexEnemyFallbackUrls(art(), 'kilnback' as never)).toEqual([]);
    expect(codexEnemyFallbackUrls(art(), 'archer')).toEqual([]);
  });

  it('never loop on a cyclic chain', () => {
    const cyc = parseManifest(JSON.parse(readFileSync(join(__dirname, '../../public/art2d/manifest.json'), 'utf8')));
    (cyc.enemies.kite as { fallback?: unknown }).fallback = { art: 'glasswing' };
    const urls = codexEnemyFallbackUrls({ manifest: cyc, baseUrl: '/', present: new Set(), enemies: {} } as never, 'glasswing');
    expect(urls.length).toBeLessThanOrEqual(2);
  });
});

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom';
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

describe.skipIf(!WindowCtor)('codex sheet image fallback', () => {
  beforeAll(() => {
    const win = new WindowCtor!() as unknown as Window & typeof globalThis;
    const g = globalThis as unknown as Record<string, unknown>;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'localStorage', 'Event']) {
      g[k] = k === 'window' ? win : (win as unknown as Record<string, unknown>)[k];
    }
    g.requestAnimationFrame = (f: () => void) => setTimeout(f, 0);
  });

  it('swaps a failed enemy portrait to each stand-in in turn, then stops', async () => {
    const { openCodex2D } = await import('../../src/render2d/ui/codexSheet.ts');
    try {
      openCodex2D(
        {
          enemyUrl: (id) => `/own/${id}.webp`,
          enemyFallbackUrls: (id) => (id === 'mirage' ? ['/a.webp', '/b.webp'] : []),
          towerUrl: () => null,
          onClose: () => undefined,
        },
        'enemies',
      );
      const im = document.querySelector<HTMLImageElement>('[data-testid="codex-tile-mirage"] img');
      expect(im, 'mirage tile image').not.toBeNull();
      expect(im!.getAttribute('src')).toBe('/own/mirage.webp');
      // happy-dom may itself fail the stand-in's load at once (no network), so only the order is checked.
      const seen: string[] = [];
      new MutationObserver((recs) => {
        for (const r of recs) if (r.attributeName === 'src') seen.push(r.oldValue ?? '');
      }).observe(im!, { attributes: true, attributeOldValue: true });
      im!.dispatchEvent(new Event('error'));
      im!.dispatchEvent(new Event('error'));
      im!.dispatchEvent(new Event('error'));
      await new Promise((r) => setTimeout(r, 0));
      expect(im!.getAttribute('src')).toBe('/b.webp');
      // Old values of each src change: the own file, then the first stand-in; nothing after the last.
      expect(seen).toEqual(['/own/mirage.webp', '/a.webp']);
      // A painted foe has no fallback list and keeps its own image.
      const grunt = document.querySelector<HTMLImageElement>('[data-testid="codex-tile-grunt"] img');
      grunt!.dispatchEvent(new Event('error'));
      expect(grunt!.getAttribute('src')).toBe('/own/grunt.webp');
    } finally {
      document.body.innerHTML = '';
    }
  });
});
