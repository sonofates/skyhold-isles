/**
 * Gate under threat: while a foe is about to reach the keep (its distance left on the road under
 * `GATE_NEAR` world units, ~2 s of walking), a red ring pulses at the gate's mouth — the castle-hit
 * hue, so red on the ground always means "the keep". When such a threat begins after a quiet spell,
 * a short watch-bell rings (`cue`). Leaks already had feedback, but only once lives were gone; this
 * gives the player a beat to send the hero or fire an ability first.
 *
 * Pure: `GateWatch` (intensity, pulse, bell rule) + one pooled Graphics (`GateRing`). The caller
 * counts the foes near the gate during a pool scan; nothing is allocated per frame.
 */
import { Container, Graphics } from 'pixi.js';
import type { Facing } from '../../data/levels2d/gates.ts';

/** World units of road left under which a foe counts as at the gate (~2 s at a common pace). */
export const GATE_NEAR = 4;
/** A new threat rings the bell only after this many sim seconds with nobody at the gate. */
export const GATE_QUIET_SEC = 8;
const RISE_PER_SEC = 5;
const FALL_PER_SEC = 2.2;
const PULSE_HZ = 1.6;
const RED = 0xff5a46;

/** Intensity target from how many foes are at the gate: one reads clearly, a crowd a bit more. */
export function threatTarget(near: number): number {
  if (!(near > 0)) return 0;
  return Math.min(1, 0.7 + 0.1 * (near - 1));
}

/** Shared result of `gateMouth` (no allocation): read before the next call. */
const MOUTH = { x: 0, y: 0 };

/**
 * Where the ring sits: on the road just outside the arch (the goal point is inside it), pushed out
 * along the gate's facing by most of the ring's radius (less vertically: the ground is foreshortened).
 */
export function gateMouth(goalX: number, goalY: number, facing: Facing | null, r: number): { readonly x: number; readonly y: number } {
  const dx = facing === 'E' ? 1 : facing === 'W' ? -1 : 0;
  const dy = facing === 'S' ? 1 : facing === 'N' ? -1 : 0;
  MOUTH.x = goalX + dx * r * 0.8;
  MOUTH.y = goalY + dy * r * 0.45;
  return MOUTH;
}

export class GateWatch {
  /** 0..1, eased toward the target. */
  level = 0;
  /** Pulse phase 0..1 (frozen with reduced motion). */
  phase = 0;
  bells = 0;
  private quiet = GATE_QUIET_SEC;
  private wasNear = false;

  /**
   * One frame: `dt` sim seconds (0 while paused), the count of foes at the gate, whether the watch
   * runs (battle ongoing, not a bench). True when the bell should ring this frame.
   */
  observe(dt: number, near: number, active: boolean, calm: boolean): boolean {
    const n = active ? near : 0;
    const target = threatTarget(n);
    if (dt > 0) {
      this.level = target > this.level ? Math.min(target, this.level + RISE_PER_SEC * dt) : Math.max(target, this.level - FALL_PER_SEC * dt);
      if (!calm) this.phase = (this.phase + PULSE_HZ * dt) % 1;
    }
    if (!active) this.level = 0;
    let bell = false;
    if (n > 0) {
      if (!this.wasNear && this.quiet >= GATE_QUIET_SEC) {
        bell = true;
        this.bells++;
      }
      this.quiet = 0;
      this.wasNear = true;
    } else {
      this.quiet += dt;
      this.wasNear = false;
    }
    return bell;
  }

  /** Ring scale and alpha for this frame (calm: steady, no pulse). */
  look(calm: boolean): { scale: number; alpha: number } {
    if (calm) {
      LOOK.scale = 1;
      LOOK.alpha = 0.75 * this.level;
      return LOOK;
    }
    const s = 0.5 - 0.5 * Math.cos(this.phase * Math.PI * 2);
    LOOK.scale = 0.9 + 0.22 * s;
    LOOK.alpha = this.level * (0.5 + 0.45 * s);
    return LOOK;
  }

  reset(): void {
    this.level = 0;
    this.phase = 0;
    this.bells = 0;
    this.quiet = GATE_QUIET_SEC;
    this.wasNear = false;
  }
}

/** Shared result of `look` (no allocation): read before the next call. */
const LOOK = { scale: 1, alpha: 0 };

/** The ring at the gate mouth (map px, a flat ellipse seen from above). */
export class GateRing {
  readonly g = new Graphics();

  constructor(parent: Container) {
    const g = this.g;
    g.ellipse(0, 0, 1, 0.45).stroke({ width: 0.09, color: RED, alpha: 0.95 });
    g.ellipse(0, 0, 0.78, 0.35).stroke({ width: 0.05, color: 0xffb08a, alpha: 0.7 });
    g.ellipse(0, 0, 1, 0.45).fill({ color: RED, alpha: 0.12 });
    g.visible = false;
    g.eventMode = 'none';
    g.label = 'gate-threat';
    parent.addChild(g);
  }

  /** Show at (x, y) with radius `r` px, or hide when alpha is ~0. */
  set(x: number, y: number, r: number, scale: number, alpha: number): void {
    const g = this.g;
    if (!(alpha > 0.01)) {
      g.visible = false;
      return;
    }
    g.visible = true;
    g.position.set(x, y);
    g.scale.set(r * scale);
    g.alpha = alpha;
  }
}
