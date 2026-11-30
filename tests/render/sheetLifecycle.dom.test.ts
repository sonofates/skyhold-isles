/** Closed campaign cards must release observers and queued frames, including normal UI exits. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import type { IslandState } from '../../src/render2d/ui/progress2d.ts';

vi.mock('../../src/render2d/ui/transition2d.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/render2d/ui/transition2d.ts')>(),
  navigateWithVeil: vi.fn(),
}));

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom';
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

class ObserverProbe {
  readonly targets = new Set<Element>();
  readonly disconnect = vi.fn(() => this.targets.clear());
  constructor(readonly callback: () => void) {}
  observe(target: Element): void { this.targets.add(target); }
}

describe.skipIf(!WindowCtor)('campaign card resource lifetime', () => {
  let probes: ObserverProbe[];
  let frames: Map<number, FrameRequestCallback>;

  beforeEach(() => {
    const win = new WindowCtor!() as unknown as Window & typeof globalThis;
    for (const key of ['window', 'document', 'HTMLElement', 'KeyboardEvent', 'localStorage']) {
      vi.stubGlobal(key, key === 'window' ? win : (win as unknown as Record<string, unknown>)[key]);
    }
    document.documentElement.classList.add('pu-reduce-motion');
    probes = [];
    const Probe = class extends ObserverProbe {
      constructor(callback: () => void) {
        super(callback);
        probes.push(this);
      }
    };
    vi.stubGlobal('ResizeObserver', Probe);
    vi.stubGlobal('MutationObserver', Probe);
    frames = new Map();
    let nextFrame = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++nextFrame, callback);
      return nextFrame;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  const button = (id: string): HTMLButtonElement => document.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)!;
  const expectReleased = (count: number): void => {
    expect(probes).toHaveLength(count);
    for (const probe of probes) {
      expect(probe.disconnect).toHaveBeenCalledOnce();
      expect(probe.targets.size).toBe(0);
    }
    expect(frames.size).toBe(0);
  };

  it.each(['button', 'escape', 'handle'] as const)('sheet releases scroll observers on %s close', async (exit) => {
    const { openSheet, anySheetOpen } = await import('../../src/render2d/ui/dom.ts');
    const onClose = vi.fn();
    const sheet = openSheet('Campaign card', { testid: 'test-sheet', onClose });
    expect(probes.flatMap((p) => [...p.targets])).toContain(sheet.body);
    if (exit === 'button') button('test-sheet-close').click();
    else if (exit === 'escape') window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    else sheet.close();
    sheet.close();
    expect(onClose).toHaveBeenCalledOnce();
    expect(anySheetOpen()).toBe(false);
    expectReleased(2);
    // A queued observer notification after close must not schedule another frame.
    for (const probe of probes) probe.callback();
    expect(frames.size).toBe(0);
  });

  it.each(['skip', 'next', 'handle'] as const)('story releases vignette observers on %s close', async (exit) => {
    const { showStory } = await import('../../src/render2d/ui/storyPanels.ts');
    const onDone = vi.fn();
    const story = showStory(LEVELS_2D[0], 'intro', [{ text: 'The voyage begins.' }], null, onDone);
    if (exit === 'handle') story.close();
    else button(`story2d-${exit}`).click();
    story.close();
    expect(onDone).toHaveBeenCalledOnce();
    expect(document.querySelector('[data-testid="story2d"]')).toBeNull();
    expectReleased(3);
  });

  it.each(['play', 'escape'] as const)('briefing releases both scroll regions on %s', async (exit) => {
    const { showBriefing } = await import('../../src/render2d/ui/briefing.ts');
    const st: IslandState = {
      index: 0, level: LEVELS_2D[0], unlocked: true, stars: 0, clears: 0,
      bestLives: 0, bestEndlessWave: 0, challengeClears: [], mastered: false,
      frontier: true, diffStars: { easy: 0, normal: 0, hard: 0 }, hardWon: false,
    };
    const onPlay = vi.fn();
    showBriefing(st, null, null, { challenges: [], endless: false }, onPlay);
    if (exit === 'play') button('brief2d-play').click();
    else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onPlay).toHaveBeenCalledTimes(exit === 'play' ? 1 : 0);
    expect(document.querySelector('[data-testid="brief2d"]')).toBeNull();
    expectReleased(4);
  });

  it('Prologue Next Isle shows Chapter 1 once, then continues straight to the island intro', async () => {
    const { createDefaultProgress } = await import('../../src/platform/storage.ts');
    const { applyWin } = await import('../../src/game/progression.ts');
    const { PROGRESS_2D_KEY } = await import('../../src/render2d/ui/progress2d.ts');
    const { readCardsSeen, writeCardsSeen } = await import('../../src/render2d/ui/chapterSeen.ts');
    const { goToNextIsland } = await import('../../src/render2d/ui/inGame.ts');
    const { navigateWithVeil } = await import('../../src/render2d/ui/transition2d.ts');
    vi.stubGlobal('location', { pathname: '/2d.html' });
    const progress = createDefaultProgress(LEVELS_2D.length);
    applyWin(progress, 0, LEVELS_2D.length, 3, 20, []);
    localStorage.setItem(PROGRESS_2D_KEY, JSON.stringify({ ids: LEVELS_2D.map((l) => l.id), progress }));
    writeCardsSeen({ title: [], done: ['previous-card'] });

    goToNextIsland(LEVELS_2D[0], LEVELS_2D[1]);
    expect(document.querySelector('[data-testid="chapter2d-title"]')).not.toBeNull();
    expect(navigateWithVeil).not.toHaveBeenCalled();
    expect(readCardsSeen()).toEqual({ title: ['ch1'], done: ['previous-card'] });
    button('chapter2d-go').click();
    expect(navigateWithVeil).toHaveBeenCalledOnce();
    expect(navigateWithVeil).toHaveBeenCalledWith('/2d.html?level=i01&intro=1');
    expectReleased(2);

    goToNextIsland(LEVELS_2D[0], LEVELS_2D[1]);
    expect(document.querySelector('[data-testid="chapter2d-title"]')).toBeNull();
    expect(navigateWithVeil).toHaveBeenCalledTimes(2);
  });
});
