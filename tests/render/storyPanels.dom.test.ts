/** Reading a long story panel must not leave the next scene scrolled past its painting. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoryCard } from '../../src/render2d/ui/storyPanels.ts';

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom';
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

describe.skipIf(!WindowCtor)('story panel scroll position (DOM)', () => {
  let story: StoryCard | undefined;

  beforeEach(async () => {
    vi.resetModules();
    const win = new WindowCtor!() as Window & typeof globalThis;
    for (const key of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'MutationObserver', 'getComputedStyle', 'localStorage']) {
      vi.stubGlobal(key, key === 'window' ? win : (win as unknown as Record<string, unknown>)[key]);
    }
    vi.stubGlobal('requestAnimationFrame', () => 0);
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    vi.stubGlobal('ResizeObserver', undefined);
    document.documentElement.classList.add('pu-reduce-motion');
    const { setLocale } = await import('../../src/i18n/index.ts');
    setLocale('en');
  });

  afterEach(() => {
    story?.close();
    story = undefined;
    vi.unstubAllGlobals();
  });

  it('makes a single opening page playable with the original scene optional', async () => {
    const { showStory } = await import('../../src/render2d/ui/storyPanels.ts');
    for (const extra of [false, true]) {
      const done = vi.fn();
      const readMore = vi.fn();
      story = showStory(null, 'intro', [{ text: 'Two caves' }], null, done, { readMore });
      const next = document.querySelector<HTMLButtonElement>('[data-testid=story2d-next]')!;
      const more = document.querySelector<HTMLButtonElement>('[data-testid=story2d-skip]')!;
      expect(next.textContent).toContain('To battle!');
      expect(more.textContent).toContain('Read story');
      (extra ? more : next).click();
      expect(done).toHaveBeenCalledTimes(extra ? 0 : 1);
      expect(readMore).toHaveBeenCalledTimes(extra ? 1 : 0);
    }
  });

  it('starts each newly revealed scene at the top through Next and panel taps, then completes once', async () => {
    const { showStory } = await import('../../src/render2d/ui/storyPanels.ts');
    const onDone = vi.fn();
    story = showStory(null, 'outro', [
      { text: 'A long first scene with a caption that continues below its painting. '.repeat(5) },
      { text: 'A second long scene whose painting should be visible when revealed. '.repeat(5) },
      { text: 'The final scene ends the story.' },
    ], null, onDone, { title: 'Epilogue', testid: 'ending2d' });
    const strip = document.querySelector<HTMLElement>('.pu-story-strip')!;
    const next = document.querySelector<HTMLButtonElement>('[data-testid="ending2d-next"]')!;
    const current = () => strip.querySelector<HTMLElement>('.pu-panel.current')?.dataset.beat;
    expect(story.revealed()).toBe(1);
    expect(current()).toBe('0');

    strip.scrollTop = 120;
    expect(strip.scrollTop).toBe(120);
    next.click();
    expect(story.revealed()).toBe(2);
    expect(current()).toBe('1');
    expect(strip.scrollTop).toBe(0);
    expect(onDone).not.toHaveBeenCalled();

    strip.scrollTop = 120;
    strip.click();
    expect(story.revealed()).toBe(3);
    expect(current()).toBe('2');
    expect(strip.scrollTop).toBe(0);
    expect(onDone).not.toHaveBeenCalled();

    next.click();
    expect(onDone).toHaveBeenCalledOnce();
    expect(document.querySelector('[data-testid="ending2d"]')).toBeNull();
    story.close();
    expect(onDone).toHaveBeenCalledOnce();
  });
  it('turns a full-tier scene (more than 3 beats) one page at a time with a page counter', async () => {
    const { showStory } = await import('../../src/render2d/ui/storyPanels.ts');
    const onDone = vi.fn();
    const beats = Array.from({ length: 6 }, (_, i) => ({ text: `Beat ${i + 1}`, speaker: 'Warden Pell' }));
    story = showStory(null, 'intro', beats, null, onDone, { testid: 'story2d' });
    const strip = document.querySelector<HTMLElement>('.pu-story-strip')!;
    const page = document.querySelector<HTMLElement>('[data-testid="story2d-page"]')!;
    const next = document.querySelector<HTMLButtonElement>('[data-testid="story2d-next"]')!;
    expect(strip.classList.contains('pu-story-paged')).toBe(true);
    expect(page.textContent).toBe('1 / 6');
    for (let i = 2; i <= 6; i++) {
      next.click();
      expect(page.textContent).toBe(`${i} / 6`);
      expect(strip.querySelectorAll('.pu-panel.current')).toHaveLength(1);
    }
    expect(onDone).not.toHaveBeenCalled();
    next.click();
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('keeps the short card (3 beats or fewer) side by side without a page counter', async () => {
    const { showStory } = await import('../../src/render2d/ui/storyPanels.ts');
    story = showStory(null, 'intro', [{ text: 'One' }, { text: 'Two' }, { text: 'Three' }], null, () => undefined, { testid: 'story2d' });
    expect(document.querySelector('.pu-story-strip')!.classList.contains('pu-story-paged')).toBe(false);
    expect(document.querySelector('[data-testid="story2d-page"]')).toBeNull();
  });
});
