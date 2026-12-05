/**
 * "Last ones" marker: when a wave has finished marching out and only one or two of its foes are
 * still on the road, a white ring marks the ground under each and sends out a slow "ping" so the
 * player can find the straggler in a long wave (the last foe of a 20-wave island is often a lone
 * flyer or a slow tank far down a lane). On the ground, not over the head: the head space belongs
 * to the health bar and the damage numbers.
 *
 * Render only. Four Graphics drawn once and re-positioned; no allocation per frame. The pure parts
 * (`StragglerWatch`, `pingAt`) decide *when* and *how big*; `StragglerMarks` draws.
 */
import { Container, Graphics } from 'pixi.js';

/** At most this many foes left on the road for the marks to show. */
export const STRAGGLER_MAX = 2;
/** The wave must have put at least this many foes on the road at once (tiny waves need no help). */
export const STRAGGLER_MIN_PEAK = 6;
/** The condition must hold this long (sim s) first, so the last two of a melting crowd don't blink. */
export const STRAGGLER_HOLD_SEC = 1.4;
/** Fade in / out (real s). */
const FADE_SEC = 0.25;
/** Ring colour: a white "spotlight" (gold means elite, see enemySpecials.ts). */
export const STRAGGLER_RING = 0xf4fbff;
/** The ping: one every PING_PERIOD real s, growing to PING_GROW × the ring while it fades. */
export const PING_PERIOD = 1.3;
export const PING_GROW = 2.3;
const PING_LIFE = 0.9;

/** Shared result of `pingAt` (no allocation per call): read it before the next call. */
const PING = { scale: 1, alpha: 0 };

/**
 * The ping at `t` real seconds after the marks appeared: scale (× the ring) and alpha (0 = none).
 * Ease-out growth, fading as it grows; nothing in the gap between pings.
 */
export function pingAt(t: number): { readonly scale: number; readonly alpha: number } {
  PING.scale = 1;
  PING.alpha = 0;
  if (!(t >= 0)) return PING;
  const k = (t % PING_PERIOD) / PING_LIFE;
  if (k >= 1) return PING;
  const e = 1 - (1 - k) * (1 - k);
  PING.scale = 1 + (PING_GROW - 1) * e;
  PING.alpha = 0.85 * (1 - k);
  return PING;
}

/** Wave states (WaveSystem.state) in which nothing more will march out of the caves this wave. */
export function waveDoneSpawning(state: string): boolean {
  return state === 'clearing' || state === 'allSpawned';
}

/**
 * When to mark stragglers. Feed it once per frame; `reset()` on a new wave (and on a new run).
 */
export class StragglerWatch {
  /** Most foes alive at once since the wave started. */
  peak = 0;
  private held = 0;

  reset(): void {
    this.peak = 0;
    this.held = 0;
  }

  /**
   * @param simDt sim seconds this frame (0 while paused: the hold does not advance)
   * @param doneSpawning the wave has nothing left to send (`waveDoneSpawning`)
   * @param alive foes on the road right now
   * @param ongoing the run is still undecided
   * @returns whether the marks should show
   */
  observe(simDt: number, doneSpawning: boolean, alive: number, ongoing: boolean): boolean {
    if (alive > this.peak) this.peak = alive;
    const want = ongoing && doneSpawning && alive >= 1 && alive <= STRAGGLER_MAX && this.peak >= STRAGGLER_MIN_PEAK;
    if (!want) {
      this.held = 0;
      return false;
    }
    this.held += simDt;
    return this.held >= STRAGGLER_HOLD_SEC;
  }
}

/** Two pooled white foot rings + pings in map px (they ride the map fit, pan and shake). */
export class StragglerMarks {
  private readonly rings: Graphics[] = [];
  private readonly pings: Graphics[] = [];
  private readonly alpha: number[] = [];
  /** Real seconds since the marks appeared (the ping clock); -1 while none show. */
  private t = -1;
  shown = 0;

  constructor(parent: Container) {
    for (let i = 0; i < STRAGGLER_MAX; i++) {
      const r = new Graphics();
      // White, not gold: elite foes already wear a gold foot ring (enemySpecials.ts).
      r.ellipse(0, 0, 22, 9).stroke({ width: 4.5, color: 0x1d2633, alpha: 0.55 });
      r.ellipse(0, 0, 22, 9).stroke({ width: 2.4, color: STRAGGLER_RING, alpha: 1 });
      const p = new Graphics();
      p.ellipse(0, 0, 22, 9).stroke({ width: 2, color: STRAGGLER_RING, alpha: 1 });
      p.visible = r.visible = false;
      p.alpha = r.alpha = 0;
      parent.addChild(p);
      parent.addChild(r);
      this.rings.push(r);
      this.pings.push(p);
      this.alpha.push(0);
    }
  }

  /** Start a frame (`any` = some mark will be placed this frame). */
  begin(realDt: number, any: boolean): void {
    this.t = any ? Math.max(0, this.t) + realDt : -1;
    this.shown = 0;
  }

  /**
   * Put mark `i` on the ground at map px (x, y), the ring scaled by `size` (the foe's footprint).
   * `calm` (Reduced motion) = a steady ring, no ping.
   */
  place(i: number, x: number, y: number, size: number, realDt: number, calm: boolean): void {
    const r = this.rings[i];
    const p = this.pings[i];
    if (!r || !p) return;
    const a = Math.min(1, this.alpha[i] + realDt / FADE_SEC);
    this.alpha[i] = a;
    r.position.set(x, y);
    r.scale.set(size);
    r.alpha = a * 0.9;
    r.visible = true;
    const ping = calm ? null : pingAt(this.t - i * 0.35);
    if (ping && ping.alpha > 0) {
      p.position.set(x, y);
      p.scale.set(size * ping.scale);
      p.alpha = a * ping.alpha;
      p.visible = true;
    } else {
      p.visible = false;
    }
    this.shown++;
  }

  /** End a frame: marks not placed this frame fade out where they were. */
  end(realDt: number, used: number): void {
    for (let i = used; i < this.rings.length; i++) {
      const a = Math.max(0, this.alpha[i] - realDt / FADE_SEC);
      this.alpha[i] = a;
      this.rings[i].alpha = a * 0.9;
      this.pings[i].visible = false;
      if (a <= 0) this.rings[i].visible = false;
    }
  }

  clear(): void {
    for (let i = 0; i < this.rings.length; i++) {
      this.alpha[i] = 0;
      this.rings[i].visible = false;
      this.pings[i].visible = false;
    }
    this.t = -1;
    this.shown = 0;
  }
}
