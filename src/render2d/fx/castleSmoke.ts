/**
 * The keep smoulders: once foes have cost the castle half its lives, a thin grey wisp rises from
 * its roof; in the low band (the red edge pulse, `livesLow`) the smoke turns dark, a second plume
 * joins from the tower and a few embers float up. The battle map said nothing about the castle's
 * state before — only the HUD number and the screen edge did.
 *
 * Pure: stage rule, vent spots and an emission clock that calls `emit` (FeelFx hands it the pooled
 * puffs of smokePlume.ts, so nothing is allocated here). Rates scale down per tier; the low tier
 * keeps the plume (it is information) but drops the embers. Reduced motion: slower rise, no embers.
 */
import type { Facing } from '../../data/levels2d/gates.ts';
import type { QualityTier } from '../renderResolution.ts';
import { livesLow } from '../ui/lowLives2d.ts';

/** 0 = whole, 1 = hurt (≤ half the start), 2 = burning (the low band). */
export type SmokeStage = 0 | 1 | 2;

/** The castle's state from lives; never smokes before a foe got in (lives below the start). */
export function smokeStage(lives: number, start: number): SmokeStage {
  if (!(lives > 0) || !(lives < start)) return 0;
  if (livesLow(lives, start)) return 2;
  return lives <= Math.floor(start * 0.5) ? 1 : 0;
}

export interface Vent {
  x: number;
  y: number;
}

/**
 * Where the smoke leaves the keep (map px): [main roof, side tower]. With the gatehouse's front
 * sprite the spots follow the painted art (the roof sits on the side away from the road's mouth);
 * without one they hang above the goal point.
 */
export function castleVents(goalX: number, goalY: number, rect: readonly number[] | null, facing: Facing | null): [Vent, Vent] {
  if (!rect || rect.length !== 4 || !(rect[2] > 0) || !(rect[3] > 0)) {
    return [
      { x: goalX, y: goalY - 70 },
      { x: goalX - 24, y: goalY - 52 },
    ];
  }
  const [x, y, w, h] = rect;
  // The arch faces the road: the roof is on the far side (W-facing art: roof on the right).
  let rx = 0.5;
  let ry = 0.3;
  let tx = 0.5;
  let ty = 0.14;
  if (facing === 'W') {
    rx = 0.68;
    tx = 0.22;
  } else if (facing === 'E') {
    rx = 0.32;
    tx = 0.78;
  } else if (facing === 'S') {
    ry = 0.24;
    tx = 0.2;
    ty = 0.5;
  } else if (facing === 'N') {
    ry = 0.42;
    tx = 0.8;
    ty = 0.5;
  }
  return [
    { x: x + w * rx, y: y + h * ry },
    { x: x + w * tx, y: y + h * ty },
  ];
}

/** Puffs per second at [main, side] and embers per second, per stage and tier. */
export const SMOKE_RATES: Readonly<Record<QualityTier, readonly [readonly [number, number, number], readonly [number, number, number]]>> = {
  high: [
    [1.6, 0, 0],
    [2.4, 1.2, 1.2],
  ],
  med: [
    [1.2, 0, 0],
    [1.8, 0.8, 0.8],
  ],
  low: [
    [0.8, 0, 0],
    [1.2, 0.5, 0],
  ],
};

export type SmokeEmit = (ember: boolean, x: number, y: number, size: number, vx: number, vy: number, life: number, tint: number) => void;

const GREY = 0x6c6560;
const DARK = 0x57504b;
const EMBER = 0xffa04a;

/** Emission clock for the castle smoke (stateful, pure; the caller owns the particles). */
export class CastleSmoke {
  private tier: QualityTier = 'high';
  private readonly acc = [0, 0, 0];
  stage: SmokeStage = 0;
  emitted = 0;
  embers = 0;

  setTier(tier: QualityTier): void {
    this.tier = tier;
  }

  reset(): void {
    this.acc[0] = this.acc[1] = this.acc[2] = 0;
    this.stage = 0;
    this.emitted = 0;
    this.embers = 0;
  }

  /**
   * Advance `dt` (sim seconds, 0 while paused: the plume ages its puffs on sim time as well, so it
   * holds the same body at any game speed) and emit due puffs at the vents.
   * `rand` is a render-only [0,1) source (FxLayer.random).
   */
  update(dt: number, stage: SmokeStage, vents: readonly [Vent, Vent], calm: boolean, rand: () => number, emit: SmokeEmit): void {
    if (stage !== this.stage) {
      this.stage = stage;
      // Start the new stage with a puff due soon, not after a whole period.
      this.acc[0] = this.acc[1] = 0.7;
      this.acc[2] = 0;
    }
    if (stage === 0 || !(dt > 0)) return;
    const rates = SMOKE_RATES[this.tier][stage - 1];
    const rise = calm ? 0.6 : 1;
    const tint = stage === 2 ? DARK : GREY;
    for (let k = 0; k < 3; k++) {
      const rate = k === 2 && calm ? 0 : rates[k];
      if (!(rate > 0)) {
        this.acc[k] = 0;
        continue;
      }
      this.acc[k] += dt * rate;
      // At most two per frame per vent (a long frame does not dump a cloud).
      let n = 0;
      while (this.acc[k] >= 1 && n < 2) {
        this.acc[k] -= 1;
        n++;
        const v = vents[k === 1 ? 1 : 0];
        const jx = (rand() - 0.5) * 8;
        if (k === 2) {
          this.embers++;
          emit(true, v.x + jx, v.y - 4, 3 + rand() * 2, (rand() - 0.3) * 14, -(34 + rand() * 20) * rise, 0.9 + rand() * 0.5, EMBER);
        } else {
          this.emitted++;
          // Big enough to read at phone zoom (the map is drawn at ~0.5-0.7x); the side plume smaller.
          const size = ((stage === 2 ? 13 : 11) + rand() * 4) * (k === 0 ? 1 : 0.75);
          // A light breeze leans every plume the same way.
          emit(false, v.x + jx * 0.6, v.y, size, 8 + rand() * 6, -(34 + rand() * 12) * rise, 2.4 + rand() * 0.8, tint);
        }
      }
      if (this.acc[k] > 1) this.acc[k] = 1;
    }
  }
}
