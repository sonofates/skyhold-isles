import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { NEUTRAL_RUN_MODIFIERS } from '../../src/data/runModifiers.ts';
import type { Game2D } from '../../src/render2d/game2d.ts';
import { SimWorld } from '../../src/sim/world.ts';

vi.mock('../../src/render2d/itemFx.ts', () => ({
  ItemFx: class {
    hideAim = vi.fn();
    frame = vi.fn();
  },
}));
vi.mock('../../src/render2d/ui/market2d.ts', () => ({
  readMarket2D: () => ({ inventory: { emberPot: 3, frostLantern: 3, skyPurse: 3 }, loadout: ['emberPot', 'frostLantern', 'skyPurse'] }),
}));

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom';
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

describe.skipIf(!WindowCtor)('HUD adjuncts follow dock changes (DOM)', () => {
  let anchor: { x: number; y: number; w: number; h: number };
  let reads: number;

  beforeEach(() => {
    vi.resetModules();
    const win = new WindowCtor!() as Window & typeof globalThis;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'Event', 'getComputedStyle', 'localStorage', 'location', 'navigator']) {
      vi.stubGlobal(k, k === 'window' ? win : (win as unknown as Record<string, unknown>)[k]);
    }
    vi.spyOn(win, 'innerWidth', 'get').mockReturnValue(1920);
    vi.spyOn(win, 'innerHeight', 'get').mockReturnValue(1080);
    anchor = { x: 800, y: 950, w: 220, h: 60 };
    reads = 0;
    vi.spyOn(win.HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => {
      reads++;
      return { x: anchor.x, y: anchor.y, left: anchor.x, top: anchor.y, right: anchor.x + anchor.w, bottom: anchor.y + anchor.h, width: anchor.w, height: anchor.h, toJSON: () => ({}) };
    });
    vi.spyOn(win.HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.testid === 'item2d-pop' ? 148 : 300;
    });
    vi.spyOn(win.HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(60);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const canvas = (): HTMLCanvasElement => {
    const node = document.createElement('canvas');
    document.body.append(node);
    return node;
  };
  const resize = (): void => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(667);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(375);
  };

  it('keeps the selected hero hint onscreen after resizing, without measuring it on unchanged frames', async () => {
    const { createHeroHud2D } = await import('../../src/render2d/ui/heroHud2d.ts');
    const world = new SimWorld(LEVEL_L1C, new EventBus(), NEUTRAL_RUN_MODIFIERS, { heroId: 'bran', heroLevel: 1, heroSkills: [] });
    const game = {
      world,
      app: { canvas: canvas() },
      stepper: { paused: false },
      end: { visible: false },
      dock: { tray: { ...anchor }, d: 60 },
      heroSelected: true,
      getHeroState: () => world.heroSystem.getRuntimeState(),
    } as unknown as Game2D;
    const hud = createHeroHud2D(game, { desktop: true, files: Promise.resolve({}), onAimStart: () => undefined })!;
    document.body.append(hud.el);
    game.onHeroSelect?.(true);
    hud.frame(0);
    const hint = document.querySelector<HTMLElement>('[data-testid="hero2d-hint"]')!;
    expect(hint.hidden).toBe(false);
    expect(parseFloat(hint.style.top)).toBeGreaterThan(375);

    resize();
    anchor = { x: 15, y: 257, w: 220, h: 60 };
    Object.assign(game.dock.tray, anchor);
    hud.frame(0);
    expect(game.heroSelected).toBe(true);
    expect(parseFloat(hint.style.left)).toBe(6);
    expect(parseFloat(hint.style.top)).toBe(187);
    reads = 0;
    hud.frame(0);
    expect(reads).toBe(0);
  });

  it('moves an open pouch with its tray even when its mode and button size do not change', async () => {
    const { mountItemBelt2D } = await import('../../src/render2d/ui/itemBelt2d.ts');
    const items = { emberPot: 1, frostLantern: 1, skyPurse: 1 };
    const game = {
      app: { canvas: canvas(), screen: { width: 844, height: 390 } },
      events: new EventBus(),
      world: {
        itemSystem: { initial: items, belt: () => items, livesUntilNextUse: () => 0 },
        mods: { marketDifficulty: 'normal', itemsDisabled: false, abilitiesDisabled: false },
        waveSystem: { state: 'preFirstWave', isEndless: false },
        outcome: 'ongoing', lives: 20, startingLives: 20,
        enemyPool: { getActiveCount: () => 0 },
      },
      stepper: { paused: false },
      end: { visible: false },
      dock: { tray: { x: 240, y: 318, w: 400, h: 65 }, items: { mode: 'pouch', d: 44, gap: 8 } },
      itemSlots: 3,
      replaying: false,
    } as unknown as Game2D;
    anchor = { x: 551, y: 325, w: 44, h: 44 };
    const belt = mountItemBelt2D(game, { desktop: false });
    document.body.append(belt.el);
    const pouch = belt.el.querySelector<HTMLButtonElement>('[data-testid="item2d-pouch"]')!;
    const pop = document.querySelector<HTMLElement>('[data-testid="item2d-pop"]')!;
    pouch.click();
    belt.frame(0);
    expect(pop.hidden).toBe(false);
    const before = pop.style.left;

    resize();
    anchor = { x: 318, y: 264, w: 44, h: 44 };
    Object.assign(game.dock.tray, { x: 15, y: 257 });
    belt.frame(0);
    expect(pop.hidden).toBe(false);
    expect(pouch.getAttribute('aria-expanded')).toBe('true');
    expect(pop.style.left).not.toBe(before);
    expect(parseFloat(pop.style.left)).toBe(266);
    expect(parseFloat(pop.style.top)).toBe(189);
    reads = 0;
    belt.frame(0);
    expect(reads).toBe(0);
  });
});
