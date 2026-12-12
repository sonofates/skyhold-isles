/**
 * Boss health bar: while a boss is on the road, its name and a wide health bar sit at the top
 * centre of the screen (between the info cards and the buttons), so a boss fight in a crowded late
 * wave reads at a glance — the bar over the boss's head is ~34 px wide and lost among the crowd's.
 * A pale "trail" shows the last chunk of damage and catches up after a short delay.
 *
 * Render only, under the HUD (FeelFx's screen layer), never takes input. The pure parts
 * (`bossBarSlot`, `stepTrail`, `BossTrack`) are tested; `BossBar` draws with objects made once
 * (the frame is redrawn on resize only). Hidden where the top gap is too narrow (small phones).
 */
import { Container, Graphics, Sprite, Texture, type Text } from 'pixi.js';
import { paintedText, setFontSize, setText } from '../hudText.ts';
import { ENEMY_DEFS } from '../../data/enemies.ts';
import type { Rect } from '../uiLayout.ts';

/** Bar width cap in 1080p px (× screenGrowth) and the least width worth drawing. */
export const BOSS_BAR_MAX_W = 360;
export const BOSS_BAR_MIN_W = 170;
/** The trail waits this long (real s) after a hit, then catches up at TRAIL_RATE of the bar per s. */
export const TRAIL_DELAY = 0.35;
export const TRAIL_RATE = 0.9;
const FADE_SEC = 0.35;
/** Bosses tracked at once (the eclipse split makes two). */
export const BOSS_TRACK_MAX = 4;

export interface BossBarSlot {
  /** Centre x, top y and width of the bar block (screen px). */
  x: number;
  y: number;
  w: number;
}

/**
 * Where the bar goes: centred on the screen, clear of the info slot (left) and the buttons
 * (right) by `gap`, at most `maxW` wide; null when less than `minW` fits.
 */
export function bossBarSlot(screenW: number, info: Rect, buttons: Rect, top: number, gap: number, maxW: number, minW: number, out: BossBarSlot): BossBarSlot | null {
  const cx = screenW / 2;
  const left = info.w > 0 ? info.x + info.w + gap : gap;
  const right = buttons.w > 0 ? buttons.x - gap : screenW - gap;
  const half = Math.min(maxW / 2, cx - left, right - cx);
  if (!(half * 2 >= minW)) return null;
  out.x = cx;
  out.y = top;
  out.w = Math.floor(half * 2);
  return out;
}

/** Allow an off-centre bar next to a wide phone toast. */
export function fitBossBar(screenW: number, info: Rect, buttons: Rect, top: number, ux: number, out: BossBarSlot): BossBarSlot | null {
  const gap = 12 * ux;
  const centred = bossBarSlot(screenW, info, buttons, top, gap, BOSS_BAR_MAX_W * ux, BOSS_BAR_MIN_W * ux, out);
  if (centred) return centred;
  const left = (info.w > 0 ? info.x + info.w : 0) + gap;
  const right = (buttons.w > 0 ? buttons.x : screenW) - gap;
  const width = Math.floor(Math.min(right - left, BOSS_BAR_MAX_W * ux));
  if (width < 82 * ux) return null;
  out.w = width;
  out.x = (left + right) / 2;
  out.y = top;
  return out;
}

const ability = ENEMY_DEFS.dune_wyrm.ability;
const wyrm = ability?.kind === 'wyrm' ? ability : null;

export function armourPips(type: string, linkedAlive: number): number | null {
  return wyrm && type === 'dune_wyrm' ? Math.min(wyrm.coils, Math.max(0, linkedAlive)) : null;
}

/**
 * The trail (0..1) one frame on: jumps up at once (a heal / a new boss), otherwise waits
 * `hold` real s since the last drop, then slides down to `frac`. Returns the new trail; `state`
 * keeps the hold timer.
 */
export function stepTrail(trail: number, frac: number, realDt: number, state: { hold: number }, calm: boolean): number {
  if (calm || frac >= trail) {
    state.hold = 0;
    return frac;
  }
  if (state.hold < TRAIL_DELAY) {
    state.hold += realDt;
    return trail;
  }
  return Math.max(frac, trail - TRAIL_RATE * realDt);
}

/**
 * The bosses on the road, by uid (fed by `enemySpawned`; a uid not found in the pool is gone).
 * Fixed arrays, no allocation.
 */
export class BossTrack {
  readonly uids = new Int32Array(BOSS_TRACK_MAX);
  count = 0;

  add(uid: number): void {
    for (let i = 0; i < this.count; i++) if (this.uids[i] === uid) return;
    if (this.count < BOSS_TRACK_MAX) this.uids[this.count++] = uid;
  }

  has(uid: number): boolean {
    for (let i = 0; i < this.count; i++) if (this.uids[i] === uid) return true;
    return false;
  }

  /** Keep only the uids flagged in `seen` (bit i = uids[i] still on the road). */
  keep(seen: number): void {
    let n = 0;
    for (let i = 0; i < this.count; i++) if (seen & (1 << i)) this.uids[n++] = this.uids[i];
    this.count = n;
  }

  indexOf(uid: number): number {
    for (let i = 0; i < this.count; i++) if (this.uids[i] === uid) return i;
    return -1;
  }

  reset(): void {
    this.count = 0;
  }
}

/** Only the two native warlords share the crown. Escorts and split children never do. */
export function isWarlord(island: string, type: string, child: boolean): boolean {
  return island === 'i09' && type === 'boss' && !child;
}

/** Tiny gold circlet with a ruby, using the same silhouette on the bar and the gate pennant. */
function crown(g: Graphics, x: number, y: number): void {
  g.poly([x - 8, y - 5, x - 3, y - 2, x, y - 7, x + 3, y - 2, x + 8, y - 5, x + 6, y + 5, x - 6, y + 5])
    .fill(0xe88b21).stroke({ color: 0x411a12, width: 2.6, join: 'round' });
  g.poly([x - 7, y - 4, x - 3, y - 1, x, y - 6, x + 3, y - 1, x + 7, y - 4, x + 5, y + 1, x - 5, y + 1]).fill(0xffed92);
  g.roundRect(x - 5.8, y + 2, 11.6, 2.1, 1).fill(0xffcd51);
  g.poly([x - 2, y + 1, x, y - 2, x + 2, y + 1, x, y + 3]).fill(0xbc2530);
}

/** Screen-space pennant. Reproject the original cave each frame, even on a cropped or panned map. */
export class TwinArrival {
  readonly root = new Graphics();
  private remaining = 0;
  px = 0;
  py = 0;

  constructor(parent: Container) {
    const g = this.root;
    g.eventMode = 'none';
    g.visible = false;
    g.poly([-12, -11, 12, -11, 12, 6, 0, 15, -12, 6]).fill(0x812630)
      .stroke({ color: 0x421a14, width: 3, join: 'round' }).stroke({ color: 0xffc65d, width: 1.2, join: 'round' });
    g.poly([-9, 5, 0, 11, 9, 5, 0, 8]).fill(0xffc65d);
    crown(g, 0, -2);
    parent.addChild(g);
  }

  start(px: number, py: number): void {
    this.px = px;
    this.py = py;
    this.remaining = 1;
  }

  clear(): void {
    this.remaining = 0;
    this.root.visible = false;
  }

  update(dt: number, calm: boolean, x: number, y: number, width: number, height: number, card: Rect | null): void {
    const g = this.root;
    g.visible = this.remaining > 0;
    if (!g.visible) return;
    const scale = Math.max(1.35, Math.min(2.2, height / 360));
    const lift = calm ? 0 : 5 * Math.sin(this.remaining * Math.PI);
    g.scale.set(scale);
    const cx = Math.max(18 * scale, Math.min(width - 18 * scale, x));
    const top = card && cx - 14 * scale < card.x + card.w ? card.y + card.h + 17 * scale : 64 * scale;
    g.position.set(cx, Math.max(top, Math.min(height - 68 * scale, y - 45 * scale - lift)));
    g.alpha = calm ? 1 : Math.min(1, this.remaining * 5);
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.remaining < 1e-6) this.remaining = 0;
  }
}

/** The bar itself (screen px). */
export class BossBar {
  readonly root = new Container();
  private readonly frame = new Graphics();
  private readonly trailFill = new Sprite(Texture.WHITE);
  private readonly fill = new Sprite(Texture.WHITE);
  private readonly name: Text;
  private readonly scales = new Graphics();
  private readonly pair = new Graphics();

  get crowns(): number { return this.showing && this.pair.visible ? 2 : 0; }
  private drawnPips: number | null = null;
  private drawnMask = 0;
  private shine = 0;
  get mask(): number { return this.showing ? this.drawnMask : 0; }
  get restored(): number { return this.showing ? this.shine : 0; }

  get pips(): number | null { return this.showing ? this.drawnPips : null; }
  get bounds(): BossBarSlot | null { return this.showing ? this.slot : null; }
  private readonly slot: BossBarSlot = { x: 0, y: 0, w: 0 };
  private hasSlot = false;
  private barW = 0;
  private barH = 0;
  private barY = 0;
  private trail = 1;
  private readonly trailState = { hold: 0 };
  private alpha = 0;
  /** Shown this frame (QA). */
  showing = false;
  frac = 0;

  constructor(parent: Container) {
    this.name = paintedText(16, 'center', '#ffe1c8');
    this.name.anchor.set(0.5, 0);
    this.trailFill.tint = 0xffe3b0;
    this.fill.tint = 0xd8452f;
    this.root.addChild(this.frame, this.trailFill, this.fill, this.name, this.scales, this.pair);
    crown(this.pair, -10, 0);
    crown(this.pair, 10, 0);
    this.pair.visible = false;
    this.root.eventMode = 'none';
    this.root.visible = false;
    this.root.alpha = 0;
    parent.addChild(this.root);
  }

  /** Lay out for a new screen / dock; `ux` = one 1080p px (screenGrowth). */
  layout(screenW: number, screenH: number, info: Rect, buttons: Rect, top: number, ux: number): void {
    const s = fitBossBar(screenW, info, buttons, top, ux, this.slot);
    this.hasSlot = s !== null;
    if (!s) return;
    const font = Math.max(13, Math.round(Math.min(screenH * 0.026, 17 * ux)));
    setFontSize(this.name, font);
    this.name.position.set(s.x, Math.max(0, s.y - 3 * ux));
    this.barW = s.w;
    this.fitName();
    this.barH = Math.max(8, Math.round(10 * ux));
    this.barY = s.y + Math.round(font * 1.48);
    const x0 = s.x - s.w / 2;
    const pad = Math.max(2, Math.round(2 * ux));
    const r = (this.barH + pad * 2) / 2;
    this.frame.clear();
    this.frame.roundRect(x0 - pad, this.barY - pad, s.w + pad * 2, this.barH + pad * 2, r).fill({ color: 0x1c120a, alpha: 0.78 });
    this.frame.roundRect(x0 - pad, this.barY - pad, s.w + pad * 2, this.barH + pad * 2, r).stroke({ width: Math.max(1, ux), color: 0xe9c37a, alpha: 0.9 });
    this.fill.position.set(x0, this.barY);
    this.fill.height = this.barH;
    this.trailFill.position.set(x0, this.barY);
    this.trailFill.height = this.barH;
    this.pair.scale.set(ux);
    this.pair.position.set(s.x, this.barY + this.barH + 9 * ux);
    this.drawScales(this.drawnPips, this.drawnMask, this.shine);
  }

  private fitName(): void {
    this.name.scale.set(Math.min(1, this.barW / Math.max(1, this.name.getLocalBounds().width)));
  }

  /** A fixed molt mark and filled / hollow scales. Only redraw on link or layout changes. */
  private drawScales(pips: number | null, mask = 0, shine = 0): void {
    this.drawnMask = mask;
    this.shine = shine;
    this.drawnPips = pips;
    const g = this.scales.clear();
    if (!wyrm || pips === null) return;
    const { x, w } = this.slot;
    const h = this.barH;
    const notch = x + w * (wyrm.moltAt - 0.5);
    g.rect(notch - 2, this.barY - 1, 4, h + 2).fill(0x4b2316);
    g.rect(notch - 1, this.barY - 1, 2, h + 2).fill(0xffecb2);
    const y = this.barY + 1.55 * h;
    for (let i = 0; i < wyrm.coils; i++) {
      const cx = x + (i - (wyrm.coils - 1) / 2) * 2.12 * h;
      const live = (mask & (1 << i)) !== 0;
      const lit = (shine & (1 << i)) !== 0;
      g.poly([cx - h * 0.76, y, cx, y - h * 0.25, cx + h * 0.76, y, cx + h * 0.57, y + h * 0.88, cx, y + h * 1.3, cx - h * 0.57, y + h * 0.88])
        .fill(lit ? 0x45d7e6 : live ? 0xffc03f : 0x352623).stroke({ color: 0x351c12, width: h * 0.38, join: 'round' });
      if (live) g.poly([cx - h * 0.49, y + h * 0.1, cx, y, cx + h * 0.49, y + h * 0.1, cx, y + h * 0.49]).fill(lit ? 0xe6ffff : 0xfff3b8);
      else g.circle(cx, y + h * 0.42, h * 0.35).stroke({ color: 0xcbab73, width: h * 0.13 });
    }
  }

  /**
   * One frame: `label` = the boss's name (null = no boss: fade out), `frac` = its health 0..1.
   * `calm` = Reduced motion (no trail, no fade).
   */
  update(realDt: number, label: string | null, frac: number, calm: boolean, pips: number | null = null, paired = false, mask = (1 << (pips ?? 0)) - 1, shine = 0): void {
    const want = label !== null && this.hasSlot;
    this.pair.visible = want && paired;
    if (this.drawnPips !== pips || this.drawnMask !== mask || this.shine !== shine) {
      this.drawScales(pips, mask, shine);
    }
    if (want) {
      if (this.name.text !== label) {
        setText(this.name, label);
        this.fitName();
      }
      this.frac = Math.max(0, Math.min(1, frac));
      if (this.alpha <= 0) {
        this.trail = this.frac;
        this.trailState.hold = 0;
      }
      this.trail = stepTrail(this.trail, this.frac, realDt, this.trailState, calm);
      this.fill.width = Math.max(0, this.barW * this.frac);
      this.trailFill.width = Math.max(0, this.barW * this.trail);
      this.fill.visible = this.frac > 0;
      this.trailFill.visible = this.trail > this.frac;
    }
    const target = want ? 1 : 0;
    this.alpha = calm ? target : target > this.alpha ? Math.min(1, this.alpha + realDt / FADE_SEC) : Math.max(0, this.alpha - realDt / FADE_SEC);
    this.root.alpha = this.alpha;
    this.root.visible = this.alpha > 0;
    this.showing = want;
  }

  clear(): void {
    this.pair.visible = false;
    this.drawScales(null);
    this.alpha = 0;
    this.root.alpha = 0;
    this.root.visible = false;
    this.showing = false;
    this.trail = 1;
  }
}
