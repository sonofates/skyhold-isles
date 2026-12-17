/**
 * Pure layout math for the painted 2D UI (no Pixi): the radial build / tower ring, its tooltip,
 * the lives + gold plaque and the end-of-run panel. Everything is in css px of the canvas and
 * respects the device safe-area insets (notches, rounded corners) plus a small visual margin.
 */
import { towerRole } from '../i18n/data.ts';
import { t } from '../i18n/index.ts';
import type { TowerType } from '../core/types.ts';
import { effectiveFireRate, shotsPerMinute, getTowerTierStats, TOWER_DEFS, type TowerTierStats } from '../data/towers.ts';
import type { Level2DGate } from '../data/levels2d/gates.ts';
import { screenGrowth } from './uiGrowth.ts';

export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The phone's next-wave portraits have their own wider slot than short foe notices.
 * Use the identical allocation for rendering and for the HUD bounds audit. */
export function phoneWaveCardSlot(info: Rect, width: number): Rect {
  return { ...info, w: Math.max(info.w, Math.min(240, Math.round(width * 0.36))), h: Math.max(info.h, 88) };
}

export interface Pt {
  x: number;
  y: number;
}

/** Big-screen growth (uiGrowth.ts): 1 at or below 1080p, ~2 at 3840x2160. */
export { GROW_PER_H, GROW_PER_W, screenGrowth } from './uiGrowth.ts';

/** `--s` design numbers (paintedUi.css): floor, share of width / height, and the 1080p cap (css px). */
export const KIT_UNIT_MIN = 8.5;
export const KIT_UNIT_VW = 0.0095;
export const KIT_UNIT_VH = 0.0185;
export const KIT_UNIT_CAP = 17;

/**
 * The painted-UI unit `--s` (paintedUi.css) at a screen size and interface size `k`: 0.95 vw /
 * 1.85 vh times `k`, never under 8.5 px (phone touch sizes), capped at 17 px × `k` × big-screen growth.
 * The one JS formula for it — hudDock `uiUnit`, laneMarks2d `kitUnit` and the HUD keep-out use this.
 */
export function kitUnitAt(w: number, h: number, k: number = userScale): number {
  return Math.max(KIT_UNIT_MIN, Math.min(KIT_UNIT_VW * w * k, KIT_UNIT_VH * h * k, KIT_UNIT_CAP * k * screenGrowth(w, h)));
}

/** HUD scale cap at 1080p (uiScale hits it just past 1920x1080); grows with `screenGrowth` above. */
export const UI_SCALE_CAP = 1.4;

/** UI scale for a viewport: 1 at ~1400x760, capped at 1.4 up to 1080p and growing with the screen above. */
export function uiScale(w: number, h: number): number {
  // The interface size scales the layout but never below the 0.5 floor (phone touch minimums).
  return Math.max(0.5, Math.min(UI_SCALE_CAP * userScale * screenGrowth(w, h), Math.min(w / 1400, h / 760) * userScale));
}

/** Wave-start camera ease: duration (s) and peak zoom. */
export const WAVE_EASE_SEC = 0.9;
export const WAVE_EASE_ZOOM = 0.012;

/**
 * The map's zoom `t` seconds after a wave starts: a soft breath in and out (sin², flat at both
 * ends), 1 outside the ease.
 */
export function waveEaseZoom(t: number): number {
  if (!(t > 0) || t >= WAVE_EASE_SEC) return 1;
  const s = Math.sin((Math.PI * t) / WAVE_EASE_SEC);
  return 1 + WAVE_EASE_ZOOM * s * s;
}

let userScale = 1;

/**
 * The player's interface size (Settings → General, 0.9..1.3; graphicsSettings.ts). Every HUD size
 * derived from `uiScale` / `uiUnit` follows it, and the CSS unit `--s` does too (`--ui-scale`).
 */
export function setUserUiScale(k: number): void {
  userScale = Number.isFinite(k) && k > 0 ? k : 1;
}

export function userUiScale(): number {
  return userScale;
}

// ---------------------------------------------------------------------------------------------
// Radial ring
// ---------------------------------------------------------------------------------------------

/** Minimum gap between two medallion discs (css px), on top of the price tag allowance. */
const RING_GAP = 8;

/** Angles (radians, screen space: 0 = right, π/2 = down) for `count` evenly spaced build medallions, first at the top, clockwise. */
export function evenAngles(count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push(-Math.PI / 2 + (Math.PI * 2 * i) / Math.max(1, count));
  return out;
}

/**
 * Ring radius (centre → medallion centre) so neighbouring medallions — each a disc of `tokenR`
 * with a price tag of height `tagH` hanging under it — never touch, and the plot in the middle
 * stays visible.
 */
export function ringRadius(angles: readonly number[], tokenR: number, tagH: number): number {
  let minStep = Math.PI * 2;
  const n = angles.length;
  if (n >= 2) {
    const sorted = [...angles].map((a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).sort((a, b) => a - b);
    for (let i = 0; i < n; i++) {
      const next = i + 1 < n ? sorted[i + 1] : sorted[0] + Math.PI * 2;
      minStep = Math.min(minStep, next - sorted[i]);
    }
  }
  const need = tokenR * 2 + RING_GAP + tagH * 0.5;
  const chordR = n >= 2 ? need / (2 * Math.sin(Math.min(Math.PI / 2, minStep / 2))) : 0;
  return Math.max(tokenR * 2.35, chordR);
}

export interface RingLayout {
  /** Where the ring is centred after the on-screen clamp (may differ from the plot). */
  cx: number;
  cy: number;
  radius: number;
  /** Bounding box of medallions + tags. */
  box: Rect;
}

/**
 * Places medallions at `angles` around (cx, cy) and shifts the whole ring (never squashes it) so
 * every medallion and its price tag stays inside the screen minus the safe insets and `margin`.
 * Writes centres to `out` (reused array) and returns the clamped centre + bounding box.
 */
export function layoutRadial(
  cx: number,
  cy: number,
  angles: readonly number[],
  tokenR: number,
  tagH: number,
  screenW: number,
  screenH: number,
  insets: Insets,
  out: Pt[],
  margin = 6,
  minRadius = 0,
  avoid: readonly Rect[] = [],
): RingLayout {
  const radius = Math.max(minRadius, ringRadius(angles, tokenR, tagH));
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < angles.length; i++) {
    const dx = Math.cos(angles[i]) * radius;
    const dy = Math.sin(angles[i]) * radius;
    minX = Math.min(minX, dx - tokenR);
    maxX = Math.max(maxX, dx + tokenR);
    minY = Math.min(minY, dy - tokenR);
    maxY = Math.max(maxY, dy + tokenR + tagH * 0.75);
  }
  if (angles.length === 0) minX = maxX = minY = maxY = 0;
  const loX = insets.left + margin - minX;
  const hiX = screenW - insets.right - margin - maxX;
  const loY = insets.top + margin - minY;
  const hiY = screenH - insets.bottom - margin - maxY;
  let x = loX <= hiX ? Math.min(hiX, Math.max(loX, cx)) : (loX + hiX) / 2;
  let y = loY <= hiY ? Math.min(hiY, Math.max(loY, cy)) : (loY + hiY) / 2;
  if (avoid.length > 0) {
    const p = dodgeRects(x, y, { x: minX, y: minY, w: maxX - minX, h: maxY - minY }, [loX, hiX, loY, hiY], avoid, margin);
    x = p.x;
    y = p.y;
    // [sky6-tower] A ring too big to clear every HUD rect (nine build tokens on a short phone screen):
    // slide it inside the safe bounds to the spot where the fewest medallions sit under the HUD.
    const covered = (px: number, py: number): number => {
      let n = 0;
      for (let i = 0; i < angles.length; i++) {
        const tx = px + Math.cos(angles[i]) * radius;
        const ty = py + Math.sin(angles[i]) * radius;
        const tok = { x: tx - tokenR, y: ty - tokenR, w: tokenR * 2, h: tokenR * 2 + tagH * 0.75 };
        if (avoid.some((a) => rectsHit(tok, a))) n++;
      }
      return n;
    };
    const now = covered(x, y);
    if (now > 0 && loX <= hiX && loY <= hiY) {
      let bestC = now;
      let bestD = Infinity;
      let bx = x;
      let by = y;
      const sx = Math.max(4, (hiX - loX) / 24);
      const sy = Math.max(4, (hiY - loY) / 24);
      for (let py = loY; py <= hiY + 0.01; py += sy) {
        for (let px = loX; px <= hiX + 0.01; px += sx) {
          const c = covered(px, py);
          if (c >= now) continue;
          const d = Math.hypot(px - cx, py - cy);
          if (c < bestC || (c === bestC && d < bestD)) {
            bestC = c;
            bestD = d;
            bx = px;
            by = py;
          }
        }
      }
      x = bx;
      y = by;
    }
  }
  for (let i = 0; i < angles.length; i++) {
    const p = out[i] ?? (out[i] = { x: 0, y: 0 });
    p.x = x + Math.cos(angles[i]) * radius;
    p.y = y + Math.sin(angles[i]) * radius;
  }
  out.length = angles.length;
  return { cx: x, cy: y, radius, box: { x: x + minX, y: y + minY, w: maxX - minX, h: maxY - minY } };
}

/**
 * Moves a box (offset `rel` from the point (x, y)) the shortest distance so it clears every rect
 * in `avoid` (by `gap`) while (x, y) stays inside `[loX, hiX] × [loY, hiY]`. Candidate spots sit
 * flush beside / above / below each rect (and their combinations). When no spot clears them all,
 * the point is left where it was.
 */
export function dodgeRects(x: number, y: number, rel: Rect, bounds: readonly [number, number, number, number], avoid: readonly Rect[], gap = 6): Pt {
  const [loX, hiX, loY, hiY] = bounds;
  const box = (px: number, py: number): Rect => ({ x: px + rel.x, y: py + rel.y, w: rel.w, h: rel.h });
  const clear = (px: number, py: number): boolean => avoid.every((a) => !rectsHit(box(px, py), a));
  if (clear(x, y)) return { x, y };
  const inRange = (v: number, lo: number, hi: number): boolean => (lo <= hi ? v >= lo - 0.5 && v <= hi + 0.5 : Math.abs(v - (lo + hi) / 2) < 0.5);
  const xs = [x];
  const ys = [y];
  for (const a of avoid) {
    xs.push(a.x - gap - (rel.x + rel.w), a.x + a.w + gap - rel.x);
    ys.push(a.y - gap - (rel.y + rel.h), a.y + a.h + gap - rel.y);
  }
  let best: Pt | null = null;
  let bestD = Infinity;
  for (const px of xs) {
    if (!inRange(px, loX, hiX)) continue;
    for (const py of ys) {
      if (!inRange(py, loY, hiY) || !clear(px, py)) continue;
      const d = Math.hypot(px - x, py - y);
      if (d < bestD) {
        bestD = d;
        best = { x: px, y: py };
      }
    }
  }
  return best ?? { x, y };
}

const DEG = Math.PI / 180;
/** Tower ring arrangements (upgrade, [targeting | rally], sell), tried in order. */
const TOWER_RING_3: readonly (readonly number[])[] = [
  [-90 * DEG, 150 * DEG, 30 * DEG], // upgrade above, the others low left / right
  [90 * DEG, 180 * DEG, 0], // top-row plots: upgrade below, the others beside
  [90 * DEG, -150 * DEG, -30 * DEG],
  [-90 * DEG, 0, 90 * DEG], // left-edge plots: everything on the right half
  [-90 * DEG, 180 * DEG, 90 * DEG], // right-edge plots
  [90 * DEG, 35 * DEG, 0], // corners
  [90 * DEG, 145 * DEG, 180 * DEG],
  [-90 * DEG, -35 * DEG, 0],
  [-90 * DEG, -145 * DEG, 180 * DEG],
];
/** Tier III: the two specializations first (above, like "upgrade"), then targeting / rally and sell. */
const TOWER_RING_4: readonly (readonly number[])[] = [
  [-145 * DEG, -35 * DEG, 145 * DEG, 35 * DEG], // the choices high left / right, clear of the tower's top
  [125 * DEG, 55 * DEG, 180 * DEG, 0], // top-row plots: the choices below, the others beside
  [145 * DEG, 35 * DEG, -145 * DEG, -35 * DEG],
  [-90 * DEG, -30 * DEG, 30 * DEG, 90 * DEG], // left-edge plots: everything on the right half
  [-90 * DEG, -150 * DEG, 150 * DEG, 90 * DEG], // right-edge plots
  [90 * DEG, 45 * DEG, 0, -45 * DEG], // corners
  [90 * DEG, 135 * DEG, 180 * DEG, -135 * DEG],
  [-90 * DEG, -45 * DEG, 0, 45 * DEG],
  [-90 * DEG, -135 * DEG, 180 * DEG, 135 * DEG],
];
const TOWER_RING_2: readonly (readonly number[])[] = [
  [-90 * DEG, 90 * DEG],
  [180 * DEG, 0],
  [-90 * DEG, 0],
  [-90 * DEG, 180 * DEG],
  [90 * DEG, 0],
  [90 * DEG, 180 * DEG],
];

function rectsHit(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Disc + hanging price tag of a medallion centred at (x, y). */
export function tokenRect(x: number, y: number, tokenR: number, tagH: number): Rect {
  return { x: x - tokenR, y: y - tokenR, w: tokenR * 2, h: tokenR * 2 + tagH * 0.75 };
}

/**
 * Tower ring: picks the first arrangement whose medallions fit on screen WITHOUT shifting and
 * stay off the built tower (`keepOut`, screen px). Shifting a ring that wraps a tower would slide
 * a medallion onto it, so the arrangement flips instead (e.g. upgrade below on a top-row plot).
 * If nothing fits unshifted, the arrangement needing the smallest shift that still clears the
 * tower wins (then the least shift overall).
 */
export function towerRingAngles(
  count: number,
  cx: number,
  cy: number,
  tokenR: number,
  tagH: number,
  radius: number,
  screenW: number,
  screenH: number,
  insets: Insets,
  keepOut: Rect | null,
  margin = 6,
  avoid: readonly Rect[] = [],
): readonly number[] {
  const cands = count >= 4 ? TOWER_RING_4 : count === 3 ? TOWER_RING_3 : TOWER_RING_2;
  const out: Pt[] = [];
  let best: readonly number[] = cands[0];
  let bestScore = Infinity;
  for (const angles of cands) {
    const lay = layoutRadial(cx, cy, angles, tokenR, tagH, screenW, screenH, insets, out, margin, radius, avoid);
    const shift = Math.hypot(lay.cx - cx, lay.cy - cy);
    const hitsTower = keepOut !== null && out.some((p) => rectsHit(tokenRect(p.x, p.y, tokenR, tagH), keepOut));
    if (shift < 0.5 && !hitsTower) return angles;
    const score = shift + (hitsTower ? 1e6 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = angles;
    }
  }
  return best;
}

export type TipSide = 'right' | 'left' | 'below' | 'above' | 'clamped';

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Tooltip beside the ring: right, left, below, then above — the first spot that is fully on
 * screen without covering the ring wins. If none fits (tiny screens) it takes the on-screen spot
 * that covers the least of the ring. Spots covering a rect in `avoid` (the HUD buttons) never
 * count as fitting.
 */
export function placeTooltip(ring: Rect, tipW: number, tipH: number, screenW: number, screenH: number, insets: Insets, gap = 10, margin = 6, avoid: readonly Rect[] = []): Rect & { side: TipSide } {
  const L = insets.left + margin;
  const R = screenW - insets.right - margin;
  const T = insets.top + margin;
  const B = screenH - insets.bottom - margin;
  const clampX = (x: number): number => Math.max(L, Math.min(R - tipW, x));
  const clampY = (y: number): number => Math.max(T, Math.min(B - tipH, y));
  const ccx = ring.x + ring.w / 2;
  const ccy = ring.y + ring.h / 2;
  const cands: { side: TipSide; x: number; y: number }[] = [
    { side: 'right', x: ring.x + ring.w + gap, y: clampY(ccy - tipH / 2) },
    { side: 'left', x: ring.x - gap - tipW, y: clampY(ccy - tipH / 2) },
    { side: 'below', x: clampX(ccx - tipW / 2), y: ring.y + ring.h + gap },
    { side: 'above', x: clampX(ccx - tipW / 2), y: ring.y - gap - tipH },
    // Slide the tip both ways. The ability dock sits above the canvas and can
    // intercept the Compare row at the bottom of a tall branch preview.
    ...avoid.flatMap((a) => [
      { side: 'right' as const, x: ring.x + ring.w + gap, y: clampY(a.y + a.h + gap) },
      { side: 'left' as const, x: ring.x - gap - tipW, y: clampY(a.y + a.h + gap) },
      { side: 'right' as const, x: ring.x + ring.w + gap, y: clampY(a.y - gap - tipH) },
      { side: 'left' as const, x: ring.x - gap - tipW, y: clampY(a.y - gap - tipH) },
    ]),
  ];
  for (const c of cands) {
    const free = avoid.every((a) => !rectsHit({ x: c.x, y: c.y, w: tipW, h: tipH }, a));
    if (free && c.x >= L - 0.01 && c.x + tipW <= R + 0.01 && c.y >= T - 0.01 && c.y + tipH <= B + 0.01) {
      return { x: c.x, y: c.y, w: tipW, h: tipH, side: c.side };
    }
  }
  let best: (Rect & { side: TipSide }) | null = null;
  let bestCover = Infinity;
  for (const c of cands) {
    const r = { x: clampX(c.x), y: clampY(c.y), w: tipW, h: tipH };
    const cover = overlapArea(r, ring) + avoid.reduce((sum, a) => sum + overlapArea(r, a), 0);
    if (cover < bestCover) {
      bestCover = cover;
      best = { ...r, side: 'clamped' };
    }
  }
  return best!;
}

// ---------------------------------------------------------------------------------------------
// Tower stat pips (tooltip)
// ---------------------------------------------------------------------------------------------

export interface StatRow {
  readonly label: string;
  /** 0..5 */
  readonly pips: number;
}

function pipsFor(v: number, steps: readonly number[]): number {
  let n = 0;
  for (const s of steps) if (v >= s) n++;
  return n;
}

const DMG_STEPS = [1, 15, 30, 60, 110] as const;
const RATE_STEPS = [0.01, 0.5, 0.9, 1.3, 1.9] as const;
const RANGE_STEPS = [0.1, 4.5, 5.5, 7.5, 10] as const;

/** Three 0..5 pip rows for a tower tier (attack: damage / range / speed; support / barracks get their own). */
export function statRows(type: TowerType, tier: 1 | 2 | 3, rateMul = 1): StatRow[] {
  return statRowsFor(type, getTowerTierStats(type, tier), rateMul);
}

/** The same three pip rows for any resolved stats (a specialized tower's `towerStats`). */
export function statRowsFor(type: TowerType, s: TowerTierStats, rateMul = 1): StatRow[] {
  const def = TOWER_DEFS[type];
  if (def.role === 'support') {
    return [
      { label: t('stat.haste'), pips: pipsFor((s.auraRate ?? 0) * 100, [1, 10, 16, 22, 28]) },
      { label: t('stat.reach'), pips: pipsFor((s.auraRange ?? 0) * 100, [0.01, 5, 10, 15, 20]) },
      { label: t('stat.aura'), pips: pipsFor(s.range, [0.1, 3, 3.8, 4.4, 5.2]) },
    ];
  }
  if (def.role === 'barracks') {
    return [
      { label: t('stat.soldiers'), pips: Math.min(5, s.soldierCount ?? 0) },
      { label: t('stat.toughness'), pips: pipsFor(s.soldierHp ?? 0, [1, 100, 150, 210, 300]) },
      { label: t('stat.damage'), pips: pipsFor(s.soldierDamage ?? s.damage, [1, 10, 18, 25, 40]) },
    ];
  }
  if ((s.beamRampRate ?? 0) > 0) {
    // Sun Lens: damage = a full-heat beam's damage per second over every beam it holds; heat = top heat.
    const fullDps = s.damage * (1 + (s.beamRampMax ?? 0)) * s.fireRate * Math.max(1, s.beamTargets ?? 1);
    return [
      { label: t('stat.damage'), pips: pipsFor(fullDps, [1, 40, 80, 140, 240]) },
      { label: t('stat.range'), pips: pipsFor(s.range, RANGE_STEPS) },
      { label: t('stat.heat'), pips: pipsFor(s.beamRampMax ?? 0, [0.01, 1, 2, 2.6, 3.1]) },
    ];
  }
  return [
    { label: t('stat.damage'), pips: pipsFor(s.damage, DMG_STEPS) },
    { label: t('stat.range'), pips: pipsFor(s.range, RANGE_STEPS) },
    { label: t('codex.tier.rate', { n: shotsPerMinute(s.fireRate, 1, rateMul) }), pips: pipsFor(effectiveFireRate(s.fireRate, 1, rateMul), RATE_STEPS) },
  ];
}

/** One-line role under a tower's name in the build-ring tooltip (localised; see src/i18n/data.ts). */
export function roleLine(type: TowerType): string {
  return towerRole(type);
}

// ---------------------------------------------------------------------------------------------
// HUD plaque
// ---------------------------------------------------------------------------------------------

/** Number areas of the plaque art, as fractions of its width / height (measured from the art). */
export interface PlaqueSlots {
  /** Left edge and right edge (fractions of width) of the lives / gold number areas. */
  readonly lives: readonly [number, number];
  readonly gold: readonly [number, number];
  /** Vertical centre of the numbers (fraction of height). */
  readonly midY: number;
}

/** Number areas of the painted HUD plaque (heart + coins carved in) — measured from public/art2d/ui/hud-plaque.webp. */
export const KIT_PLAQUE_SLOTS: PlaqueSlots = { lives: [0.268, 0.455], gold: [0.688, 0.898], midY: 0.514 };

export interface PlaqueLayout {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly livesBox: Rect;
  readonly goldBox: Rect;
  readonly fontSize: number;
}

/**
 * Lives + gold plaque, bottom-left inside the safe area. Width scales with the viewport but never
 * takes more than 40% of the usable width (the wave banner mirrors it on the right), and never
 * gets smaller than what keeps a 4-digit gold readable.
 */
export function plaqueLayout(w: number, h: number, insets: Insets, aspect: number, slots: PlaqueSlots, size = 1): PlaqueLayout {
  const u = uiScale(w, h);
  const pad = Math.max(8, 14 * u);
  const usableW = w - insets.left - insets.right - pad * 2;
  const pw = Math.max(170, Math.min(300 * u * size, usableW * 0.4));
  const ph = pw / aspect;
  const x = insets.left + pad;
  const y = h - insets.bottom - pad - ph;
  const box = (s: readonly [number, number]): Rect => ({ x: x + s[0] * pw, y: y + slots.midY * ph - ph * 0.3, w: (s[1] - s[0]) * pw, h: ph * 0.6 });
  return { x, y, w: pw, h: ph, livesBox: box(slots.lives), goldBox: box(slots.gold), fontSize: Math.round(Math.max(15, ph * 0.4)) };
}

// ---------------------------------------------------------------------------------------------
// Top-right round buttons (speed, pause, codex)
// ---------------------------------------------------------------------------------------------

/** Smallest touch target (css px) of the round HUD buttons. */
export const HUD_MIN_TOUCH = 48;

export interface HudButtonsLayout {
  /** Button radius and the margin from the safe edge. */
  readonly r: number;
  readonly pad: number;
  /** Centre y of the row, and centre x of each button (right to left: speed, pause, codex, settings). */
  readonly y: number;
  readonly speedX: number;
  readonly pauseX: number;
  readonly codexX: number;
  readonly settingsX: number;
}

/**
 * The top-right button row: speed at the edge, pause left of it, the Codex (Guide) button left of
 * pause, the Settings button left of that (Guide and Settings are captioned, a touch smaller).
 */
export function hudButtonsLayout(w: number, h: number, insets: Insets): HudButtonsLayout {
  const u = uiScale(w, h);
  const pad = Math.max(8, 14 * u);
  // Compact (the map runs full-bleed under the corner HUD).
  const r = Math.max(HUD_MIN_TOUCH / 2, 32 * u);
  const edge = w - insets.right - pad;
  // Phone captions keep growing with Interface size even when the circles hit their size floor.
  // Reserve their lettering + outline gap (TR "Ayarlar" / "Rehber") without shrinking the text.
  const captionStep = Math.max(r * 2.25, 50 * userScale);
  return { r, pad, y: insets.top + pad + r, speedX: edge - r, pauseX: edge - r * 3.25, codexX: edge - r * 5.5, settingsX: edge - r * 5.5 - captionStep };
}

/**
 * Screen area the top-right HUD row (speed, pause, the Guide and Settings buttons and their captions)
 * takes, so the build ring and its tooltip can stay clear of it. The caption size follows the
 * painted-UI CSS (`--s`, `.pu-codex-btn .pu-round-label`); the Guide button reports its real box
 * on top of this (see `uiKit.hudKeepOuts`).
 */
export function hudButtonsKeepOut(w: number, h: number, insets: Insets): Rect {
  const hb = hudButtonsLayout(w, h, insets);
  const codexR = Math.max(22, hb.r * 0.86);
  const s = kitUnitAt(w, h);
  const capH = Math.max(11, s * 1.05) * 1.25;
  const capHalfW = Math.max(codexR, Math.max(11, s * 1.05) * 2.4);
  const x = hb.settingsX - capHalfW - 2;
  const y = 0;
  const bottom = hb.y + Math.max(hb.r, codexR + capH * 0.9) + 2;
  return { x, y, w: w - x, h: bottom - y };
}

/**
 * Vertical centre of the centre plate (Paused / "Tap the road"): 42 % down the screen, unless that
 * covers `avoid`; then the band (top 17 % / bottom 80 %) further from it. Pure (tests).
 */
export function plateCentreY(screenH: number, plate: { readonly x: number; readonly w: number; readonly h: number }, avoid: Rect | null): number {
  const home = screenH * 0.42;
  if (!avoid) return home;
  const hits = (cy: number): number => {
    const y0 = cy - plate.h / 2;
    const ox = Math.max(0, Math.min(plate.x + plate.w, avoid.x + avoid.w) - Math.max(plate.x, avoid.x));
    const oy = Math.max(0, Math.min(y0 + plate.h, avoid.y + avoid.h) - Math.max(y0, avoid.y));
    return ox * oy;
  };
  if (hits(home) === 0) return home;
  const top = Math.max(screenH * 0.17, plate.h / 2 + 8);
  const bottom = Math.min(screenH * 0.8, screenH - plate.h / 2 - 8);
  return hits(top) <= hits(bottom) ? top : bottom;
}

// ---------------------------------------------------------------------------------------------
// Caves / castle (what the HUD dock keeps the map out from under, see hudDock.ts / playfield.ts)
// ---------------------------------------------------------------------------------------------

/**
 * Map-image rects (px) of the painted landmarks a HUD piece should not cover: the castle keep and
 * the raider caves. Only the gate's FRONT layer is in the level data; the building it belongs to
 * stands behind the mouth (opposite its facing) and rises above it, so the rect grows that way.
 */
export function gateKeepOutsPx(gates: readonly Level2DGate[]): (Rect & { castle: boolean })[] {
  const out: (Rect & { castle: boolean })[] = [];
  for (const g of gates) {
    if (!g.front) continue;
    const [x, y, w, h] = g.front.rect;
    const castle = g.role === 'goal';
    const grow = castle ? 0.2 : 0.15;
    // Castle v3 is one compact gatehouse-keep: it reaches a little behind and above its gate.
    const back = castle ? 0.4 : 0.4;
    const up = castle ? 0.6 : 0.3;
    let x0 = x - w * grow;
    let x1 = x + w * (1 + grow);
    let y0 = y - h * (grow + up);
    let y1 = y + h * (1 + grow);
    if (g.facing === 'W') x1 += w * back;
    else if (g.facing === 'E') x0 -= w * back;
    else if (g.facing === 'N') y1 += h * back;
    else y0 -= h * back;
    out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, castle });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// End panel
// ---------------------------------------------------------------------------------------------

/**
 * Where the parchment and the title ribbon sit inside the end-panel art (fractions of its
 * height) — measured from public/art2d/ui/end-panel.webp.
 */
export const END_FRAME = { ribbonMid: 0.105, innerTop: 0.235, innerBottom: 0.9 } as const;

/** Stars a finished run shows: the sim's rating (SimWorld.computeStars) on a win, none on a defeat. */
export function endStars(won: boolean, simStars: number): number {
  return won ? Math.max(1, Math.min(3, Math.round(simStars))) : 0;
}

export interface EndLayout {
  readonly panel: Rect;
  /** Star centres (3) and their radius. */
  readonly stars: readonly Pt[];
  readonly starR: number;
  /** Button centres (Retry / Next / Menu) and radius. */
  readonly buttons: readonly Pt[];
  readonly buttonR: number;
  /** Title (on the ribbon) and the summary line. */
  readonly title: Pt;
  readonly summary: Pt;
  readonly fontTitle: number;
  readonly fontBody: number;
}

/**
 * End-of-run panel centred in the safe area, as large as fits (art `aspect` = width / height),
 * with stars, a summary line and a row of round buttons inside it. `ribbonFrac` = share of the
 * art's height taken by the title ribbon at the top; `innerTop`/`innerBottom` = where the
 * parchment interior starts / ends (fractions of height).
 */
export function endLayout(
  w: number,
  h: number,
  insets: Insets,
  aspect: number,
  frame: { readonly ribbonMid: number; readonly innerTop: number; readonly innerBottom: number },
): EndLayout {
  const availW = w - insets.left - insets.right - 24;
  const availH = h - insets.top - insets.bottom - 24;
  // Short landscape screens (phones) use a taller share so stars, caption, star-rule and buttons stay legible and clear.
  const heightShare = h <= 520 && w > h ? 0.78 : 0.64;
  const pw = Math.min(availW * 0.92, availH * aspect, h * heightShare * aspect);
  const ph = pw / aspect;
  const px = insets.left + (w - insets.left - insets.right - pw) / 2;
  const py = insets.top + (h - insets.top - insets.bottom - ph) / 2;
  const top = py + ph * frame.innerTop;
  const bottom = py + ph * frame.innerBottom;
  const inner = bottom - top;
  const starR = Math.max(16, Math.min(pw * 0.065, inner * 0.14));
  // The raised, larger middle star (1.15 R, lifted 0.25 R) stays below the ribbon.
  const starY = top + Math.max(inner * 0.18, starR * 1.45);
  const stars = [-1, 0, 1].map((k) => ({ x: px + pw / 2 + k * starR * 2.4, y: starY + (k === 0 ? -starR * 0.25 : starR * 0.12) }));
  const buttonR = Math.max(24, Math.min(pw * 0.062, inner * 0.13));
  const btnY = top + inner * 0.75;
  const buttons = [-1, 0, 1].map((k) => ({ x: px + pw / 2 + k * buttonR * 3.3, y: btnY }));
  // Font caps are 1080p sizes; bigger screens grow them (screenGrowth: 1 at or below 1080p).
  const g = screenGrowth(w, h);
  const fontBody = Math.round(Math.max(14, Math.min(26 * g, inner * 0.085)));
  return {
    panel: { x: px, y: py, w: pw, h: ph },
    stars,
    starR,
    buttons,
    buttonR,
    title: { x: px + pw / 2, y: py + ph * frame.ribbonMid },
    summary: { x: px + pw / 2, y: top + inner * 0.445 },
    fontTitle: Math.round(Math.max(22, Math.min(54 * g, ph * 0.085))),
    fontBody,
  };
}

/**
 * Makes room for the hero XP row: smaller stars lifted a little, the summary closer under them and
 * the buttons a touch lower (fractions of the parchment's inner height `innerFrac` × panel h).
 */
export function endHeroRoom(L: EndLayout, innerFrac: number): EndLayout {
  const inner = L.panel.h * innerFrac;
  const starR = L.starR * 0.8;
  const lift = inner * 0.05;
  return {
    ...L,
    starR,
    stars: L.stars.map((p, i) => ({ x: L.panel.x + L.panel.w / 2 + (i - 1) * starR * 2.4, y: p.y - lift - (L.starR - starR) * 0.6 })),
    summary: { x: L.summary.x, y: L.summary.y - inner * 0.1 },
    buttons: L.buttons.map((p) => ({ x: p.x, y: p.y + inner * 0.035 })),
    buttonR: L.buttonR * 0.94,
  };
}

/**
 * Smaller stars (× `k`) with their tops where they were: frees room under them on a cramped board
 * (phones) so the summary row can rise.
 */
export function endStarsCompact(L: EndLayout, k: number): EndLayout {
  const starR = L.starR * k;
  const cx = L.panel.x + L.panel.w / 2;
  return {
    ...L,
    starR,
    stars: L.stars.map((p, i) => {
      const top = i === 1 ? 1.15 : 1;
      return { x: cx + (i - 1) * starR * 2.4, y: p.y - (L.starR - starR) * top };
    }),
  };
}

/** Lowest point of the star row (the middle star is drawn at 1.15 R). */
export function endStarsBottom(L: EndLayout): number {
  return Math.max(...L.stars.map((s, i) => s.y + L.starR * (i === 1 ? 1.15 : 1)));
}

/** The end board's text stack (summary row, caption, star-rule line) against its button row. */
export interface EndStackInput {
  /** Summary row centre as laid out, and the highest it may go (just under the stars). */
  readonly rowY: number;
  readonly minRowY: number;
  /** Caption centre below the row centre, and the caption's height. */
  readonly captionOff: number;
  readonly captionH: number;
  /** Star-rule line height (0 = no rule line); its centre below the caption's, at rest / tightest. */
  readonly ruleH: number;
  readonly ruleOff: number;
  readonly ruleOffMin: number;
  /** Clear space the text needs above the button circles (the hero row's band when it is shown). */
  readonly room: number;
  /** The same with the rule line shown (default `room`). */
  readonly ruleRoom?: number;
  /** Button row centre as laid out, its lowest allowed centre (labels still on the parchment), circle radius. */
  readonly btnY: number;
  readonly maxBtnY: number;
  readonly btnR: number;
}

export interface EndStack {
  readonly rowY: number;
  readonly captionY: number;
  readonly ruleY: number;
  readonly ruleVisible: boolean;
  readonly btnY: number;
  /** Overlap left after every lever (0 = the text clears the buttons). */
  readonly short: number;
}

/**
 * Fits the board's text above its buttons. A board with room keeps its layout untouched; a cramped
 * one (phones) first drops the button row toward the parchment's bottom, then pulls the rule line
 * up under the caption, then lifts the whole stack toward the stars. Only if the rule line still
 * does not clear the buttons is it hidden (the caption is then fitted the same way).
 */
export function endTextStack(s: EndStackInput): EndStack {
  const fit = (withRule: boolean): EndStack => {
    let rowY = s.rowY;
    let btnY = s.btnY;
    let ruleOff = s.ruleOff;
    const bottom = (): number => rowY + s.captionOff + (withRule ? ruleOff + s.ruleH / 2 : s.captionH / 2);
    let short = bottom() + (withRule ? (s.ruleRoom ?? s.room) : s.room) - (btnY - s.btnR);
    if (short > 0) {
      const drop = Math.max(0, Math.min(short, s.maxBtnY - btnY));
      btnY += drop;
      short -= drop;
    }
    if (short > 0 && withRule) {
      const tighten = Math.max(0, Math.min(short, ruleOff - s.ruleOffMin));
      ruleOff -= tighten;
      short -= tighten;
    }
    if (short > 0) {
      const lift = Math.max(0, Math.min(short, rowY - s.minRowY));
      rowY -= lift;
      short -= lift;
    }
    const captionY = rowY + s.captionOff;
    return { rowY, captionY, ruleY: captionY + ruleOff, ruleVisible: withRule, btnY, short: Math.max(0, short) };
  };
  const withRule = s.ruleH > 0 ? fit(true) : null;
  return withRule && withRule.short <= 1e-6 ? withRule : fit(false);
}

/** Star sizes tried, in order, when the rule line does not fit under full-size stars. */
export const END_STAR_SQUEEZE = [0.82, 0.74] as const;

/** Keep the outer labels inside the frame when all five actions are available. */
export function endButtonR(L: EndLayout, count: number): number {
  if (count === 5) return Math.min(L.buttonR * 0.9, L.panel.w * 0.054);
  return count >= 4 ? L.buttonR * 0.9 : L.buttonR;
}

/** What the end board shows, with its measured text heights (css px). */
export interface EndBoardText {
  readonly won: boolean;
  /** Endless board (a defeat drawn on the victory art): its lines sit between ribbon and buttons. */
  readonly victoryBoard: boolean;
  readonly hero: boolean;
  readonly buttons: number;
  readonly captionH: number;
  /** Star-rule line height (0 = no rule line on this board). */
  readonly ruleH: number;
  /** Button label height at full size. */
  readonly labelH: number;
  /** Difficulty pill height (0 or omitted = no difficulty pill on this board). */
  readonly diffPillH?: number;
}

/** Where the difficulty pill sits on the end board: under the ribbon title, or beside it on the ribbon when vertical room above the middle star is too tight. */
export type EndDiffSpot = 'below' | 'beside';

export interface EndBoardFit {
  /** The layout with the stars / button row as placed. */
  readonly layout: EndLayout;
  readonly stack: EndStack;
  readonly btnR: number;
  /** Where the difficulty pill fits cleanly without overlapping the title or middle star. */
  readonly diffSpot: EndDiffSpot;
}

/**
 * Places the end board's text stack and button row so no text reaches the buttons (see
 * `endTextStack`); if the star-rule line (or the caption) still has no room, smaller stars
 * (END_STAR_SQUEEZE) are tried before the rule line is hidden. Hero boards arrive already
 * reshaped by `endHeroRoom`.
 */
export function endBoardFit(L: EndLayout, m: EndBoardText): EndBoardFit {
  const f = L.fontBody;
  const P = L.panel;
  const btnR = endButtonR(L, m.buttons);
  const rowY = m.won ? L.summary.y : m.victoryBoard ? (L.stars[1].y + L.summary.y) / 2 + f * 0.6 : L.stars[1].y + L.starR * 0.4;
  // Labels sit 1.38 R under the button centres and must stay on the parchment's foot.
  const maxBtnY = P.y + P.h * (END_FRAME.innerBottom + 0.02) - 2 - btnR * 1.38 - m.labelH / 2;
  const minRuleGap = m.ruleH > 0 ? (m.captionH + m.ruleH) / 2 : 0;
  const stackFor = (Lx: EndLayout): EndStack =>
    endTextStack({
      rowY,
      // Row icons are 1.5 f tall: keep a small gap under the stars (a defeat / Endless board shows
      // none, its lines may rise to the stars' line).
      minRowY: Math.min(rowY, m.won ? endStarsBottom(Lx) + f * 0.95 : Lx.stars[1].y),
      captionOff: m.won ? f * 1.25 : f * 1.7,
      captionH: m.captionH,
      ruleH: m.ruleH,
      ruleOff: Math.max(f * 1.02, minRuleGap + Math.max(2, f * 0.08)),
      ruleOffMin: Math.max(f * 0.8, minRuleGap + 0.5),
      // Hero row: a 1.84 f portrait between the text and the buttons; the rule line only stays
      // with a roomier band (phones drop it there, as before).
      room: m.hero ? f * 2 : Math.max(3, f * 0.3),
      ruleRoom: m.hero ? f * 2.6 : Math.max(3, f * 0.3),
      btnY: Lx.buttons[0].y,
      maxBtnY: Math.max(Lx.buttons[0].y, maxBtnY),
      btnR,
    });
  let layout = L;
  let stack = stackFor(L);
  // Still short (or the rule line had to go): smaller stars free room for the stack to rise.
  const worse = (a: EndStack, b: EndStack): boolean => (m.ruleH > 0 && a.ruleVisible !== b.ruleVisible ? !a.ruleVisible : a.short > b.short + 1e-6);
  for (const k of END_STAR_SQUEEZE) {
    // (A hero board squeezes its stars only to fit its caption, not for the rule line.)
    if (!m.won || ((stack.ruleVisible || m.ruleH <= 0 || m.hero) && stack.short <= 1e-6)) break;
    const Lc = endStarsCompact(L, k);
    const Sc = stackFor(Lc);
    if (worse(stack, Sc)) {
      layout = Lc;
      stack = Sc;
    }
  }
  if (stack.btnY !== layout.buttons[0].y) layout = { ...layout, buttons: layout.buttons.map((p) => ({ x: p.x, y: stack.btnY })) };
  // Reserve room for the difficulty pill between the title and the raised middle star. If shifting
  // the stars down keeps >= 2 px above the stats-row icons, reserve room under the title; otherwise
  // place the pill beside the title on the ribbon so it never overlaps the middle star.
  let diffSpot: EndDiffSpot = 'below';
  const diffPillH = m.diffPillH ?? 0;
  if (m.won && diffPillH > 0) {
    const titleBottom = layout.title.y + layout.fontTitle * 0.5;
    const needMidStarTop = titleBottom + 2 + diffPillH + 2;
    const midStarTop = layout.stars[1].y - layout.starR * 1.15;
    const deficit = needMidStarTop - midStarTop;
    if (deficit > 1e-6) {
      const starToRow = stack.rowY - f * 0.75 - endStarsBottom(layout);
      if (starToRow - deficit >= 2) {
        layout = { ...layout, stars: layout.stars.map((s) => ({ x: s.x, y: s.y + deficit })) };
      } else {
        diffSpot = 'beside';
      }
    }
  }
  return { layout, stack, btnR, diffSpot };
}
