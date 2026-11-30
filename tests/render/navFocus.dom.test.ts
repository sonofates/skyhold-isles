/** Keyboard and controller ownership across painted menus. Uses happy-dom when installed. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let WindowCtor: (new () => unknown) | undefined;
try {
  const moduleName = 'happy-dom';
  WindowCtor = ((await import(/* @vite-ignore */ moduleName)) as { Window: new () => unknown }).Window;
} catch {
  WindowCtor = undefined;
}

describe.skipIf(!WindowCtor)('painted menu input ownership (DOM)', () => {
  let frames: FrameRequestCallback[];
  let pads: Gamepad[];

  beforeEach(() => {
    vi.resetModules();
    const win = new WindowCtor!() as Window & typeof globalThis;
    for (const k of ['window', 'document', 'HTMLElement', 'HTMLButtonElement', 'KeyboardEvent', 'PointerEvent', 'Event', 'MutationObserver', 'getComputedStyle', 'localStorage', 'location']) {
      vi.stubGlobal(k, k === 'window' ? win : (win as unknown as Record<string, unknown>)[k]);
    }
    frames = [];
    pads = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    vi.stubGlobal('navigator', { getGamepads: () => pads, maxTouchPoints: 0 });
    vi.spyOn(win.HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { x: 20, y: Number(this.dataset.y ?? 20), left: 20, top: Number(this.dataset.y ?? 20), right: 120, bottom: Number(this.dataset.y ?? 20) + 40, width: 100, height: 40, toJSON: () => ({}) };
    });
    vi.spyOn(win.HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const style = document.createElement('style');
    style.textContent = 'button, [role="slider"] { opacity: 1; visibility: visible; pointer-events: auto; }';
    document.head.append(style);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const key = (value: string, shiftKey = false): KeyboardEvent => {
    const e = new KeyboardEvent('keydown', { key: value, shiftKey, bubbles: true, cancelable: true });
    (document.activeElement ?? window).dispatchEvent(e);
    return e;
  };

  const frame = (): void => {
    const due = frames.splice(0);
    due.forEach((f) => f(16));
  };

  const padPress = (index: number): void => {
    pads = [{ connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === index })) } as Gamepad];
    window.dispatchEvent(new Event('gamepadconnected'));
    frame();
  };

  it.each(['W', 'A', 'S', 'D'])('Settings can bind %s without spatial navigation stealing it', async (letter) => {
    const { installNav } = await import('../../src/render2d/ui/navFocus.ts');
    const { openSettings } = await import('../../src/render2d/ui/metaScreens.ts');
    const { keyFor } = await import('../../src/render2d/ui/keyBindings.ts');
    installNav();
    const sheet = openSettings({ levels: [], onChange: () => undefined, tab: 'controls' });
    const cap = sheet.body.querySelector<HTMLButtonElement>('[data-testid="set2d-key-meteor"]')!;
    cap.focus();
    cap.click();
    expect(cap.classList.contains('waiting')).toBe(true);
    key(letter);
    expect(keyFor('meteor')).toBe(letter);
    expect(cap.classList.contains('waiting')).toBe(false);
    expect(document.activeElement).toBe(cap);
    sheet.close();
  });

  it('Tab and Shift+Tab wrap inside the top board, including when focus starts behind it', async () => {
    const { installNav } = await import('../../src/render2d/ui/navFocus.ts');
    document.body.innerHTML = '<div class="pu-map"><button id="behind">Map</button></div><div class="pu-overlay"><button id="first">First</button><button disabled>Disabled</button><button id="last">Last</button></div>';
    installNav();
    const first = document.getElementById('first')!;
    const last = document.getElementById('last')!;
    document.getElementById('behind')!.focus();
    expect(key('Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    key('Tab', true);
    expect(document.activeElement).toBe(last);
    key('Tab');
    expect(document.activeElement).toBe(first);
  });

  it('a pause key rebound to W reaches the battle instead of moving menu focus', async () => {
    const { installNav } = await import('../../src/render2d/ui/navFocus.ts');
    const { DEFAULT_KEY_BINDINGS, rebind, saveKeyBindings, matchesAction } = await import('../../src/render2d/ui/keyBindings.ts');
    saveKeyBindings(rebind(DEFAULT_KEY_BINDINGS, 'pause', 'W'));
    document.body.innerHTML = '<div class="pu-pause-menu"><button>Restart</button><button data-y="100">Map</button></div>';
    installNav();
    const resume = vi.fn();
    window.addEventListener('keydown', (e) => { if (matchesAction(e, 'pause')) resume(); });
    document.querySelector('button')!.focus();
    key('w');
    expect(resume).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(document.body);
  });

  it.each([1, 9])('controller button %s resumes Pause after the keyboard pause key is rebound', async (button) => {
    const { installNav } = await import('../../src/render2d/ui/navFocus.ts');
    const { DEFAULT_KEY_BINDINGS, rebind, saveKeyBindings } = await import('../../src/render2d/ui/keyBindings.ts');
    saveKeyBindings(rebind(DEFAULT_KEY_BINDINGS, 'pause', 'P'));
    document.body.innerHTML = '<div class="pu-pause-menu"><button class="pu-pause-resume">Resume</button><button>Restart</button></div>';
    const resume = vi.fn();
    document.querySelector('button')!.addEventListener('click', resume);
    installNav();
    padPress(button);
    expect(resume).toHaveBeenCalledOnce();
  });

  it('Start presses the active sheet instead of sending Space to the hidden battle pause menu', async () => {
    const { installNav } = await import('../../src/render2d/ui/navFocus.ts');
    document.body.innerHTML = '<div class="pu-pause-menu" style="display:none"><button>Resume</button></div><div class="pu-overlay"><button class="primary">Continue</button></div>';
    const go = vi.fn();
    document.querySelector('.primary')!.addEventListener('click', go);
    installNav();
    padPress(9);
    expect(go).toHaveBeenCalledOnce();
  });

  it.each([
    ['islands', 'feats', 5],
    ['feats', 'islands', 4],
  ] as const)('controller tab switching from %s focuses the rebuilt %s tab', async (from, to, button) => {
    const { installNav } = await import('../../src/render2d/ui/navFocus.ts');
    const { openLogbook } = await import('../../src/render2d/ui/metaScreens.ts');
    const { createDefaultProgress } = await import('../../src/platform/storage.ts');
    installNav();
    const sheet = openLogbook({ progress: createDefaultProgress(0), levels: [], thumb: () => null, onChange: () => undefined }, from);
    const tab = (id: string): HTMLButtonElement => sheet.body.querySelector<HTMLButtonElement>(`[data-testid="lb2d-tab-${id}"]`)!;
    const old = tab(from);
    old.focus();
    padPress(button);
    expect(old.isConnected).toBe(false);
    expect(document.activeElement).toBe(tab(to));
    expect(tab(to).getAttribute('aria-selected')).toBe('true');
    // A must keep the displayed section, not activate the previous tab retained during redraw.
    padPress(0);
    expect(tab(to).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab(to));
    sheet.close();
  });

  it.each([[9, '.pu-replay-play'], [1, '.pu-replay-exit']] as const)('controller button %s controls a paused replay', async (button, target) => {
    const { installNav, navScope } = await import('../../src/render2d/ui/navFocus.ts');
    document.body.innerHTML = '<div class="pu-replay-bar"><button class="pu-replay-play">Play</button><button id="speed">2×</button><button class="pu-replay-exit">Leave</button></div>';
    const action = vi.fn();
    document.querySelector(target)!.addEventListener('click', action);
    document.getElementById('speed')!.focus();
    installNav();
    expect(navScope()).toBe(document.querySelector('.pu-replay-bar'));
    padPress(button);
    expect(action).toHaveBeenCalledOnce();
  });

  it('a virtual cursor press preserves the controller hints and keyboard focus ring', async () => {
    const { installNav, setPadMode } = await import('../../src/render2d/ui/navFocus.ts');
    installNav();
    setPadMode(true);
    document.documentElement.classList.add('pu-kbd');
    window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(document.documentElement.classList.contains('pu-pad')).toBe(true);
    expect(document.documentElement.classList.contains('pu-kbd')).toBe(true);
  });
});
