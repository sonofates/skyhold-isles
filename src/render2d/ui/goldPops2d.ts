import { Container } from 'pixi.js';
import { getDigitAtlas, PooledNumberLabel } from '../digitAtlas.ts';

const POOL = 18;
const LIFE = 0.9;
/** At most this many pops per second (a mass kill reads as a few, not a cloud of numbers). */
const MAX_PER_SEC = 14;
const GOLD_TINT = 0xffd75a;
const GOLD_SIZE = 19;

interface Pop {
  readonly label: PooledNumberLabel;
  t: number;
  x: number;
  y: number;
  active: boolean;
}

/**
 * "+4" gold numbers rising from a fallen foe (map px, in the FX layer so they follow the map fit
 * and shake). Uses the shared painted-digit sprite atlas (`digitAtlas.ts`) so pops never
 * re-rasterise Canvas2D text or allocate GPU textures mid-wave. Rate-limited; off on Low tier.
 */
export class GoldPops2D {
  private readonly root = new Container();
  private readonly pops: Pop[] = [];
  private readonly sizeScale: number;
  private budget = MAX_PER_SEC;
  private next = 0;
  enabled = true;
  spawned = 0;

  constructor(parent: Container) {
    const atlas = getDigitAtlas();
    this.sizeScale = GOLD_SIZE / atlas.baseSize;
    this.root.eventMode = 'none';
    this.root.interactiveChildren = false;
    parent.addChild(this.root);
    for (let i = 0; i < POOL; i++) {
      const label = new PooledNumberLabel(atlas);
      this.root.addChild(label.root);
      this.pops.push({ label, t: 0, x: 0, y: 0, active: false });
    }
  }

  spawn(amount: number, px: number, py: number): void {
    if (!this.enabled || amount <= 0 || this.budget < 1) return;
    this.budget -= 1;
    const p = this.pops[this.next];
    this.next = (this.next + 1) % POOL;
    p.label.setNumber(amount, true, GOLD_TINT);
    p.t = 0;
    p.x = px;
    p.y = py;
    p.active = true;
    p.label.root.visible = true;
    this.spawned++;
  }

  update(dt: number): void {
    this.budget = Math.min(MAX_PER_SEC, this.budget + dt * MAX_PER_SEC);
    for (let i = 0; i < this.pops.length; i++) {
      const p = this.pops[i];
      if (!p.active) continue;
      p.t += dt;
      const k = p.t / LIFE;
      if (k >= 1) {
        p.active = false;
        p.label.root.visible = false;
        continue;
      }
      // Pop up fast, drift, fade in the last third.
      const rise = 46 * (1 - (1 - k) * (1 - k));
      const r = p.label.root;
      r.position.set(p.x, p.y - rise);
      const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.5 : 1.1 - Math.min(0.1, (k - 0.15) * 0.4);
      r.scale.set(pop * this.sizeScale);
      r.alpha = k < 0.66 ? 1 : (1 - k) / 0.34;
    }
  }

  /** QA: live pops. */
  get active(): number {
    let n = 0;
    for (let i = 0; i < this.pops.length; i++) if (this.pops[i].active) n++;
    return n;
  }

  clear(): void {
    for (let i = 0; i < this.pops.length; i++) {
      this.pops[i].active = false;
      this.pops[i].label.root.visible = false;
    }
  }
}
