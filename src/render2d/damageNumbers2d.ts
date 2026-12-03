/**
 * Pooled Pixi renderer for 2D floating damage numbers (`DamagePopupPool2D` in `settings2d.ts`).
 * Uses the shared painted-digit sprite atlas (`digitAtlas.ts`) so combat hits trigger zero
 * `PIXI.Text` re-rasterizations or `texSubImage2D` uploads and all popups batch into one draw call.
 */
import { Container, type TextureSource } from 'pixi.js';
import type { GameSettings } from '../core/types.ts';
import { getDigitAtlas, PooledNumberLabel, type DigitAtlas } from './digitAtlas.ts';
import { HEIGHT_TO_SCREEN } from './layers.ts';
import type { MapView } from './mapView.ts';
import {
  clearDamagePopupPool2D,
  createDamagePopupPool2D,
  spawnDamageNumber2D,
  stepDamageNumbers2D,
  type DamageHitInput2D,
  type DamagePopupPool2D,
} from './settings2d.ts';

const POOL_SIZE = 28;
const NORMAL_TINT = 0xfff4dc;
const HEAVY_TINT = 0xffd45a;
const NORMAL_SIZE = 17;
const HEAVY_SIZE = 22;

export class DamageNumbers2D {
  readonly pool: DamagePopupPool2D = createDamagePopupPool2D(POOL_SIZE);
  private readonly root = new Container();
  private readonly labels: PooledNumberLabel[] = [];
  private readonly atlas: DigitAtlas;
  private readonly map: MapView;

  constructor(map: MapView, parent: Container) {
    this.map = map;
    this.atlas = getDigitAtlas();
    this.root.eventMode = 'none';
    this.root.interactiveChildren = false;
    parent.addChild(this.root);
    for (let i = 0; i < POOL_SIZE; i++) {
      const label = new PooledNumberLabel(this.atlas);
      this.root.addChild(label.root);
      this.labels.push(label);
    }
  }

  /** Shared digit-atlas texture source (for ahead-of-wave warmup). */
  get textureSource(): TextureSource {
    return this.atlas.source;
  }

  clear(): void {
    clearDamagePopupPool2D(this.pool);
    for (let i = 0; i < this.labels.length; i++) this.labels[i].root.visible = false;
  }

  spawn(hit: DamageHitInput2D, nowSec: number, settings: Pick<GameSettings, 'damageNumbers'>): void {
    spawnDamageNumber2D(this.pool, hit, nowSec, settings);
  }

  update(dt: number, settings: Pick<GameSettings, 'damageNumbers'>): number {
    const active = stepDamageNumbers2D(this.pool, dt, settings);
    const ppu = this.map.layout.pxPerUnit;
    const baseSize = this.atlas.baseSize;
    for (let i = 0; i < POOL_SIZE; i++) {
      const s = this.pool.slots[i];
      const label = this.labels[i];
      const r = label.root;
      if (!s.active) {
        if (r.visible) r.visible = false;
        continue;
      }
      const k = Math.max(0, Math.min(1, s.age / s.duration));
      const px = this.map.pxX(s.x);
      const basePy = this.map.pxY(s.z) - (s.y + 0.65) * HEIGHT_TO_SCREEN * ppu;
      const rise = 24 * (1 - (1 - k) * (1 - k));
      label.setNumber(s.amount, false, s.heavy ? HEAVY_TINT : NORMAL_TINT);
      r.position.set(px, basePy - rise);
      const pop = k < 0.12 ? 0.75 + (k / 0.12) * 0.35 : 1.1 - Math.min(0.1, (k - 0.12) * 0.25);
      const sizeScale = (s.heavy ? HEAVY_SIZE : NORMAL_SIZE) / baseSize;
      r.scale.set(pop * sizeScale);
      r.alpha = k < 0.6 ? 1 : Math.max(0, (1 - k) / 0.4);
      r.visible = true;
    }
    return active;
  }
}
