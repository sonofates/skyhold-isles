import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { HERO_DEFS } from '../../src/data/heroes.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';
import { sanitizeMarket } from '../../src/game/market.ts';
import type { MetaContext } from '../../src/render2d/ui/metaScreens.ts';

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom';
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

describe.skipIf(!WindowCtor)('menu focus survives redraws (DOM)', () => {
  const close: (() => void)[] = [];
  beforeAll(async () => {
    const win = new WindowCtor!() as unknown as Window & typeof globalThis;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'localStorage', 'sessionStorage', 'location']) {
      vi.stubGlobal(k, k === 'window' ? win : (win as unknown as Record<string, unknown>)[k]);
    }
    vi.stubGlobal('requestAnimationFrame', () => 0);
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    document.documentElement.classList.add('pu-reduce-motion');
    const { setLocale } = await import('../../src/i18n/index.ts');
    setLocale('en');
  });
  afterEach(() => {
    for (const dispose of close.splice(0).reverse()) dispose();
    document.body.replaceChildren();
    localStorage.clear();
  });
  afterAll(() => vi.unstubAllGlobals());

  const button = (id: string) => document.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)!;
  const focused = () => (document.activeElement as HTMLElement).dataset.testid;
  const press = (id: string): void => {
    button(id).focus();
    button(id).click();
  };
  const context = (): MetaContext => {
    const progress = createDefaultProgress(LEVELS_2D.length);
    progress.bestStars.fill(3);
    progress.clears.fill(1);
    progress.unlockedLevelIndex = LEVELS_2D.length - 1;
    progress.heroes = { selectedHero: 'bran', roster: { bran: { xp: 9000, skills: [] } } };
    return { progress, levels: LEVELS_2D, thumb: () => null, onChange: () => undefined };
  };

  it('repeated Workshop purchases stay on Buy instead of jumping to Refund all', async () => {
    const { openWorkshop } = await import('../../src/render2d/ui/metaScreens.ts');
    const ctx = context();
    close.push(openWorkshop(ctx).close);
    press('ws2d-buy-treasury');
    expect(ctx.progress.workshop.treasury).toBe(1);
    expect(focused()).toBe('ws2d-buy-treasury');
    (document.activeElement as HTMLButtonElement).click();
    expect(ctx.progress.workshop.treasury).toBe(2);
    // A maxed rank cannot keep focus, so continue to the next upgrade, not the refund button.
    expect(focused()).toMatch(/^ws2d-buy-/);
    expect(focused()).not.toBe('ws2d-buy-treasury');
  });

  it('Market purchase and equip retain the operated control', async () => {
    const { saveProgress2D } = await import('../../src/render2d/ui/progress2d.ts');
    const { readMarket2D } = await import('../../src/render2d/ui/market2d.ts');
    const { openMarket } = await import('../../src/render2d/ui/marketScreen.ts');
    const ctx = context();
    ctx.progress.market = sanitizeMarket({ counters: { test: { earned: 500 } }, loadout: [] });
    saveProgress2D(ctx.progress);
    const stock = readMarket2D().inventory.emberPot;
    close.push(openMarket().close);
    press('market2d-buy-emberPot');
    expect(focused()).toBe('market2d-buy-emberPot');
    (document.activeElement as HTMLButtonElement).click();
    expect(readMarket2D().inventory.emberPot).toBe(stock + 2);
    press('market2d-equip-emberPot');
    expect(focused()).toBe('market2d-equip-emberPot');
    expect(button('market2d-equip-emberPot').getAttribute('aria-checked')).toBe('true');
  });

  it('hero roster tabs keep focus on the hero just inspected', async () => {
    const { openHeroSelect } = await import('../../src/render2d/ui/heroScreens.ts');
    close.push(openHeroSelect(context(), {}).close);
    press('hero2d-tab-wren');
    expect(focused()).toBe('hero2d-tab-wren');
    expect(button('hero2d-tab-wren').getAttribute('aria-selected')).toBe('true');
  });

  it('skill selection keeps the node focused and learning returns to that node', async () => {
    const { openSkillTree } = await import('../../src/render2d/ui/heroScreens.ts');
    const ctx = context();
    const node = HERO_DEFS.bran.skillTree.find((n) => n.tier === 1)!;
    close.push(openSkillTree(ctx, {}, 'bran').close);
    press(`tree2d-node-${node.id}`);
    expect(focused()).toBe(`tree2d-node-${node.id}`);
    press('tree2d-learn');
    expect(ctx.progress.heroes!.roster.bran!.skills).toContain(node.id);
    expect(focused()).toBe(`tree2d-node-${node.id}`);
  });

  it('Logbook tabs and Codex foe tiles retain their place', async () => {
    const { openLogbook } = await import('../../src/render2d/ui/metaScreens.ts');
    const { openCodex2D } = await import('../../src/render2d/ui/codexSheet.ts');
    close.push(openLogbook(context(), 'islands').close);
    press('lb2d-tab-feats');
    expect(focused()).toBe('lb2d-tab-feats');
    close.push(openCodex2D({ enemyUrl: () => null, towerUrl: () => null, onClose: () => undefined }).close);
    press('codex-tile-blinker');
    expect(focused()).toBe('codex-tile-blinker');
  });

  it('the belt picker keeps focus after toggling an item', async () => {
    const { beltChip } = await import('../../src/render2d/ui/marketBelt.ts');
    const { closeTopSheet } = await import('../../src/render2d/ui/dom.ts');
    const chip = beltChip();
    document.body.append(chip.el);
    press('brief2d-belt-slot-0');
    close.push(() => { closeTopSheet(); });
    press('beltpick2d-emberPot');
    expect(focused()).toBe('beltpick2d-emberPot');
    expect(button('beltpick2d-emberPot').getAttribute('aria-checked')).toBe('false');
  });
});
