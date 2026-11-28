/**
 * 4K UI: the painted UI keeps growing above 1080p (docs/handoff-ui4k.md). The CSS unit `--s`
 * (paintedUi.css), its JS mirror `kitUnitAt` and the HUD scale `uiScale` share one big-screen
 * factor (`screenGrowth`), so a 3840x2160 screen shows the 1080p layout at 2x — and every screen at
 * or below 1080p (phones, tablets, 1366x768, 1920x1080) keeps exactly the numbers it had before.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hudDock, uiUnit, type HudDock } from '../../src/render2d/hudDock.ts';
import { kitUnit } from '../../src/render2d/ui/laneMarks2d.ts';
import { DEFAULT_UI_SCALE, defaultGraphics, parseGraphics } from '../../src/render2d/ui/graphicsSettings.ts';
import { worldMapLayout } from '../../src/render2d/ui/mapLayout.ts';
import { screenGrowth as growthOfEntry } from '../../src/render2d/uiGrowth.ts';
import {
  END_FRAME,
  endLayout,
  GROW_PER_H,
  GROW_PER_W,
  hudButtonsKeepOut,
  hudButtonsLayout,
  KIT_PLAQUE_SLOTS,
  KIT_UNIT_CAP,
  KIT_UNIT_MIN,
  KIT_UNIT_VH,
  KIT_UNIT_VW,
  kitUnitAt,
  NO_INSETS,
  plaqueLayout,
  screenGrowth,
  setUserUiScale,
  uiScale,
  type Rect,
} from '../../src/render2d/uiLayout.ts';

/** The formulas before this change (1080p cap), for the "unchanged at or below 1080p" checks. */
const oldKitUnit = (w: number, h: number, k: number): number => Math.max(8.5, Math.min(0.0095 * w * k, 0.0185 * h * k, 17 * k));
const oldUiScale = (w: number, h: number, k: number): number => Math.max(0.5, Math.min(1.4 * k, Math.min(w / 1400, h / 760) * k));

/** Phones (landscape + portrait), tablets, small and full-HD desktops — all at or below 1080p. */
const SMALL: readonly [number, number][] = [
  [932, 430],
  [844, 390],
  [667, 375],
  [740, 360],
  [430, 932],
  [390, 844],
  [1024, 768],
  [1180, 820],
  [1366, 1024],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1600, 900],
  [1920, 1080],
  [1920, 1200],
  [2560, 1080],
  [1680, 1050],
];
const USER_SCALES = [0.9, 0.95, 1, 1.1, 1.2, 1.3];

afterEach(() => {
  setUserUiScale(1);
  vi.unstubAllGlobals();
});

describe('screenGrowth', () => {
  it('uiLayout re-exports the import-free uiGrowth.ts one', () => {
    expect(screenGrowth).toBe(growthOfEntry);
  });

  it('is exactly 1 at or below 1080p, grows with the tighter side above', () => {
    for (const [w, h] of SMALL) expect(screenGrowth(w, h)).toBe(1);
    expect(screenGrowth(2560, 1440)).toBeCloseTo(4 / 3, 4);
    expect(screenGrowth(3840, 2160)).toBeCloseTo(2, 4);
    // Ultrawide 3440x1440: the height is the tighter side → same growth as 2560x1440.
    expect(screenGrowth(3440, 1440)).toBeCloseTo(4 / 3, 4);
    expect(screenGrowth(5120, 2880)).toBeCloseTo(8 / 3, 4);
  });
});

describe('kit unit --s (JS mirror)', () => {
  it('1080p and everything below are unchanged, for every interface size', () => {
    for (const k of USER_SCALES) {
      setUserUiScale(k);
      for (const [w, h] of SMALL) {
        expect(kitUnitAt(w, h)).toBe(oldKitUnit(w, h, k));
        expect(uiUnit(w, h)).toBe(oldKitUnit(w, h, k));
        expect(kitUnit(w, h)).toBe(oldKitUnit(w, h, k));
      }
    }
    setUserUiScale(1);
    expect(kitUnitAt(1920, 1080)).toBe(17);
    expect(kitUnitAt(1366, 768)).toBeCloseTo(12.977, 6);
    expect(kitUnitAt(932, 430)).toBe(8.5);
  });

  it('grows past 1080p: 1440p = 4/3, 2160p = 2x the 1080p unit; ultrawide follows its height', () => {
    expect(kitUnitAt(2560, 1440)).toBeCloseTo(17 * (4 / 3), 3);
    expect(kitUnitAt(3840, 2160)).toBeCloseTo(34, 3);
    expect(kitUnitAt(3440, 1440)).toBeCloseTo(17 * (4 / 3), 3);
    // Before: stuck at 17 on all three.
    expect(oldKitUnit(3840, 2160, 1)).toBe(17);
  });

  it('the interface size still multiplies it at 4K (no second big-screen factor)', () => {
    setUserUiScale(1.2);
    expect(kitUnitAt(3840, 2160)).toBeCloseTo(34 * 1.2, 3);
    setUserUiScale(0.9);
    expect(kitUnitAt(3840, 2160)).toBeCloseTo(34 * 0.9, 3);
  });
});

describe('HUD scale uiScale', () => {
  it('1080p and everything below are unchanged, for every interface size', () => {
    for (const k of USER_SCALES) {
      setUserUiScale(k);
      for (const [w, h] of SMALL) expect(uiScale(w, h)).toBe(oldUiScale(w, h, k));
    }
  });

  it('is proportional above 1080p: 2160p = 2x 1080p, 1440p = 4/3x', () => {
    const at1080 = uiScale(1920, 1080);
    expect(uiScale(3840, 2160)).toBeCloseTo(at1080 * 2, 6);
    expect(uiScale(2560, 1440)).toBeCloseTo(at1080 * (4 / 3), 6);
    // Ultrawide: capped by its height like 2560x1440.
    expect(uiScale(3440, 1440)).toBeCloseTo(1.4 * (4 / 3), 3);
  });
});

describe('CSS and JS stay in sync', () => {
  const css = readFileSync('src/render2d/ui/paintedUi.css', 'utf8');
  it('`--ux` uses the screenGrowth factors', () => {
    const m = /--ux:\s*max\(1px,\s*min\(([\d.]+)vw,\s*([\d.]+)vh\)\);/.exec(css);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeCloseTo(GROW_PER_W * 100, 10);
    expect(Number(m![2])).toBeCloseTo(GROW_PER_H * 100, 10);
    // Rounded down: exactly 1px at 1920 / 1080.
    expect(Number(m![1]) * 19.2).toBeLessThan(1);
    expect(Number(m![2]) * 10.8).toBeLessThan(1);
  });

  it('`--s` uses the kitUnitAt numbers and the `--ux` cap', () => {
    const m = /--s:\s*clamp\(([\d.]+)px,\s*calc\(min\(([\d.]+)vw,\s*([\d.]+)vh\)\s*\*\s*var\(--ui-scale, 1\)\),\s*calc\(([\d.]+)\s*\*\s*var\(--ux\)\s*\*\s*var\(--ui-scale, 1\)\)\);/.exec(css);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(KIT_UNIT_MIN);
    expect(Number(m![2])).toBeCloseTo(KIT_UNIT_VW * 100, 10);
    expect(Number(m![3])).toBeCloseTo(KIT_UNIT_VH * 100, 10);
    expect(Number(m![4])).toBe(KIT_UNIT_CAP);
  });
});

describe('4K HUD = 1080p HUD at 2x', () => {
  const opts = { plaqueAspect: 1024 / 294, plaqueSlots: KIT_PLAQUE_SLOTS, bannerAspect: 512 / 152, hero: true, items: 3 } as const;
  const close = (a: Rect, b: Rect, k: number, tol: number, what: string): void => {
    for (const p of ['x', 'y', 'w', 'h'] as const) expect(Math.abs(a[p] - b[p] * k), `${what}.${p}: ${a[p]} vs ${b[p]} x ${k}`).toBeLessThanOrEqual(tol);
  };
  const pieces = (d: HudDock): Record<string, Rect> => ({ buttons: d.buttons, info: d.info, plaque: d.plaque, banner: d.banner, horn: d.hornBox, tray: d.tray });

  for (const [w, h, k] of [
    [3840, 2160, 2],
    [2560, 1440, 4 / 3],
  ] as const) {
    it(`${w}x${h}: dock, buttons, plaque and end board scale by ${k.toFixed(2)}`, () => {
      const big = hudDock(w, h, NO_INSETS, opts);
      const ref = hudDock(1920, 1080, NO_INSETS, opts);
      // Rounded sizes (button size d, gaps) add up along the tray: a few px at 4K.
      for (const [name, r] of Object.entries(pieces(big))) close(r, pieces(ref)[name], k, name === 'tray' ? 10 : 3, name);
      expect(big.d).toBeCloseTo(ref.d * k, -0.5);
      expect(big.items.mode).toBe(ref.items.mode);
      const b = hudButtonsLayout(w, h, NO_INSETS);
      const rb = hudButtonsLayout(1920, 1080, NO_INSETS);
      expect(b.r).toBeCloseTo(rb.r * k, 2);
      close(hudButtonsKeepOut(w, h, NO_INSETS), hudButtonsKeepOut(1920, 1080, NO_INSETS), k, 3, 'keepOut');
      close(plaqueLayout(w, h, NO_INSETS, opts.plaqueAspect, opts.plaqueSlots), plaqueLayout(1920, 1080, NO_INSETS, opts.plaqueAspect, opts.plaqueSlots), k, 1, 'plaque');
      const e = endLayout(w, h, NO_INSETS, 1.3, END_FRAME);
      const re = endLayout(1920, 1080, NO_INSETS, 1.3, END_FRAME);
      close(e.panel, re.panel, k, 1, 'end.panel');
      expect(Math.abs(e.fontTitle - re.fontTitle * k)).toBeLessThanOrEqual(1);
      expect(Math.abs(e.fontBody - re.fontBody * k)).toBeLessThanOrEqual(1);
      expect(e.buttonR).toBeCloseTo(re.buttonR * k, 2);
    });
  }
});

describe('world map medallions', () => {
  const oldNodeD = (n: number, w: number, h: number, topBar: number): number => {
    const band = Math.max(60, h - Math.max(10, h * 0.03) - topBar);
    return Math.round(Math.max(76, Math.min(204, band / 1.9, w * 0.16)));
  };
  it('unchanged at or below 1080p, 2x at 3840x2160', () => {
    for (const [w, h] of SMALL) expect(worldMapLayout(9, w, h, NO_INSETS, 80).nodeD).toBe(oldNodeD(9, w, h, 80));
    const ref = worldMapLayout(9, 1920, 1080, NO_INSETS, 80);
    const big = worldMapLayout(9, 3840, 2160, NO_INSETS, 160);
    expect(ref.nodeD).toBe(204);
    expect(Math.abs(big.nodeD - ref.nodeD * 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(big.worldW - ref.worldW * 2)).toBeLessThanOrEqual(4);
  });
});

describe('default interface size', () => {
  it('fresh settings start at 100 % on every screen, the PC shell at 4K included', () => {
    expect(DEFAULT_UI_SCALE).toBe(1);
    vi.stubGlobal('window', { skyholdDesktop: { platform: 'linux' } });
    vi.stubGlobal('screen', { width: 3840, height: 2160 });
    expect(defaultGraphics(false).uiScale).toBe(1);
    expect(parseGraphics({}).uiScale).toBe(1);
    vi.stubGlobal('screen', { width: 2560, height: 1440 });
    expect(defaultGraphics(false).uiScale).toBe(1);
  });

  it('a saved interface size is loaded as the player left it (no migration)', () => {
    for (const k of [0.9, 1, 1.1, 1.2, 1.3]) expect(parseGraphics({ uiScale: k }).uiScale).toBe(k);
  });
});
