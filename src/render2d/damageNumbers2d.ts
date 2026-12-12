/**
 * Pooled Pixi renderer for 2D floating damage numbers (`DamagePopupPool2D` in `settings2d.ts`).
 * Uses the shared painted-digit sprite atlas (`digitAtlas.ts`) so combat hits trigger zero
 * `PIXI.Text` re-rasterizations or `texSubImage2D` uploads and all popups batch into one draw call.
 */
import { Container, type TextureSource } from 'pixi.js';
import type { GameSettings } from '../core/types.ts';
import { collisionPairs, damageLabel, placeDamageLabels, type DamageLabel } from './damageLanes.ts';
import { getDigitAtlas, PooledNumberLabel, type DigitAtlas } from './digitAtlas.ts';
import { damageTint, resistedHit } from './fx/feelBudget.ts';
import { HEIGHT_TO_SCREEN } from './layers.ts';
import type { MapView } from './mapView.ts';
import {
  clearDamagePopupPool2D,
  createDamagePopupPool2D,
  HEAVY_DAMAGE_THRESHOLD,
  spawnDamageNumber2D,
  stepDamageNumbers2D,
  type DamageHitInput2D,
  type DamagePopupPool2D,
} from './settings2d.ts';

const POOL_SIZE = 28;
const NORMAL_TINT = 0xfff4dc;
const HEAVY_TINT = 0xffd45a;
/** [sky6-feel] Armour turned (nearly) every hit in this number. */
const RESISTED_TINT = 0xa3b6ca;
const NORMAL_SIZE = 17;
const HEAVY_SIZE = 22;
const RESISTED_SIZE = 16;

export class DamageNumbers2D {
  readonly pool: DamagePopupPool2D = createDamagePopupPool2D(POOL_SIZE);
  private readonly root = new Container();
  private readonly labels: PooledNumberLabel[] = [];
  private readonly atlas: DigitAtlas;
  private readonly map: MapView;
  /** [sky6-feel] Per slot: was every merged hit turned by armour; and the spawn it belongs to. */
  private readonly boxes = Array.from({ length: POOL_SIZE }, (_, i) => damageLabel(i));
  private readonly order: DamageLabel[] = [];
  private count = 0;
  private readonly boss = new Uint8Array(POOL_SIZE);
  private readonly resisted = new Uint8Array(POOL_SIZE);
  private readonly resistedSeq = new Int32Array(POOL_SIZE).fill(-1);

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
    this.count = 0;
    this.resisted.fill(0);
    this.resistedSeq.fill(-1);
    for (let i = 0; i < this.labels.length; i++) this.labels[i].root.visible = false;
  }

  /** `armor` = the foe's base armour (0 = never grey). */
  spawn(hit: DamageHitInput2D, nowSec: number, settings: Pick<GameSettings, 'damageNumbers'>, armor = 0): void {
    const slot = spawnDamageNumber2D(this.pool, hit, nowSec, settings);
    if (!slot) return;
    const i = this.pool.slots.indexOf(slot);
    if (i < 0 || i >= POOL_SIZE) return;
    const res = resistedHit(armor, hit.damage);
    // A fresh number takes this hit's verdict; a merged one stays grey only while every hit was turned.
    const fresh = this.resistedSeq[i] !== slot.createdSeq;
    this.boss[i] = hit.isBoss ? 1 : 0;
    this.resisted[i] = res && (fresh || this.resisted[i] === 1) ? 1 : 0;
    this.resistedSeq[i] = slot.createdSeq;
  }

  debugPairs(): { before: number; after: number } {
    return collisionPairs(this.order, this.count);
  }

  update(dt: number, settings: Pick<GameSettings, 'damageNumbers'>): number {
    stepDamageNumbers2D(this.pool, dt, settings);
    this.count = 0;
    const ppu = this.map.layout.pxPerUnit;
    const baseSize = this.atlas.baseSize;
    // Keep small digits legible as the map shrinks to a phone screen.
    const zoom = Math.min(1.6, Math.max(1, 0.74 / this.map.fit.scale));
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
      const tint = damageTint(this.resisted[i] === 1, s.heavy, s.amount, HEAVY_DAMAGE_THRESHOLD);
      label.setNumber(s.amount, false, tint === 'heavy' ? HEAVY_TINT : tint === 'resisted' ? RESISTED_TINT : NORMAL_TINT);
      const pop = k < 0.12 ? 0.75 + (k / 0.12) * 0.35 : 1.1 - Math.min(0.1, (k - 0.12) * 0.25);
      const sizeScale = (tint === 'heavy' ? HEAVY_SIZE : tint === 'resisted' ? RESISTED_SIZE : NORMAL_SIZE) * zoom / baseSize;
      r.scale.set(pop * sizeScale);
      const box = this.boxes[i];
      box.anchorX = px;
      box.anchorY = basePy - rise;
      box.seq = s.createdSeq;
      box.originalScale = pop / (1.1 * zoom);
      box.priority = this.boss[i] * 2 + this.resisted[i];
      // Reserve the maximum pop including the painted outline to avoid horizontal jitter.
      box.w = Math.ceil((label.advance + baseSize * 0.2) * sizeScale * 1.1);
      box.h = Math.ceil(baseSize * sizeScale * 1.1);
      this.order[this.count++] = box;
      r.alpha = k < 0.6 ? 1 : Math.max(0, (1 - k) / 0.4);
      r.visible = true;
    }
    placeDamageLabels(this.order, this.count, 30 * zoom);
    for (let i = 0; i < this.count; i++) {
      const b = this.order[i];
      this.labels[b.index].root.position.set(b.x, b.y);
    }
    return this.count;
  }
}
