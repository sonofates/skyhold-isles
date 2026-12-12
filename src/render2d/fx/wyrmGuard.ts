import { Graphics, type Container } from 'pixi.js';
import { ENEMY_DEFS } from '../../data/enemies.ts';
import type { SimWorld } from '../../sim/world.ts';
import type { EnemyEntity } from '../../sim/entities.ts';
import type { MapView } from '../mapView.ts';

const ability = ENEMY_DEFS.dune_wyrm.ability;
const slots = ability?.kind === 'wyrm' ? ability.coils : 0;
const all = (1 << slots) - 1;
const GATHER = 0.95;

/** A head owns its slots throughout the fight. A replacement takes a vacant slot once,
 * even if a different original coil dies on the next tick. Pool order is irrelevant. */
export class WyrmGuard {
  uid = 0;
  mask = 0;
  pips = 0;
  returned = 0;
  exposed = 0;
  gather = 0;
  private molt = false;
  private broken = false;
  private chime = false;

  reset(uid = 0): void {
    this.uid = uid;
    this.mask = this.pips = this.returned = this.exposed = this.gather = 0;
    this.molt = this.broken = this.chime = false;
  }

  regrow(count: number): void { this.molt = count > 0; }
  breakCoil(): void { this.broken = true; }

  /** Reconcile after the last sim tick of a frame. Only living, still linked coils qualify. */
  scan(pool: SimWorld['enemyPool'], dt: number): EnemyEntity | undefined {
    let replacement: EnemyEntity | undefined;
    let mask = 0;
    let count = 0;
    for (let i = 0; i < pool.getActiveCount(); i++) {
      const e = pool.items[pool.getActiveIndex(i)];
      if (e.type !== 'wyrm_coil' || e.linkUid !== this.uid || !e.active || e.hp <= 0) continue;
      if (e.linkIndex > slots) replacement = e;
      else mask |= 1 << (e.linkIndex - 1);
      count++;
    }
    this.exposed = Math.max(0, this.exposed - dt);
    this.gather = Math.max(0, this.gather - dt);
    if (replacement) {
      const vacant = all & ~mask;
      if (!this.returned) this.returned = vacant & -vacant;
      mask |= this.returned;
      if (this.molt) {
        this.gather = GATHER;
        this.chime = true;
      }
    } else {
      this.gather = this.returned = 0;
      this.chime = false;
    }
    if (count) this.exposed = 0;
    else if (this.broken) this.exposed = 0.85;
    this.pips = count;
    this.mask = mask;
    this.broken = this.molt = false;
    return replacement;
  }

  /** Wait until the phase swell (0.61 s) is over. A dead segment cannot ring. */
  takeChime(): boolean {
    if (!this.chime || this.gather > GATHER - 0.65) return false;
    this.chime = false;
    return true;
  }
}

/** Pooled brackets follow the exposed head. Sand contracts onto the live replacement. */
export class WyrmMark extends WyrmGuard {
  readonly root = new Graphics();
  private readonly sand = new Graphics();
  seen = false;

  constructor(parent: Container) {
    super();
    const g = this.root;
    g.visible = false;
    g.eventMode = 'none';
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      g.arc(0, 0, 32, a + 0.24, a + 1.33).stroke({ width: 6, color: 0x42180e, cap: 'round' });
      g.arc(0, 0, 32, a + 0.24, a + 1.33).stroke({ width: 3, color: 0xfff0b2, cap: 'round' });
    }
    g.poly([0, -42, 7, -34, 0, -24, -7, -34]).fill(0xe84632).stroke({ width: 2.5, color: 0x482414 });
    g.poly([0, -39, 3, -34, 0, -31, -3, -34]).fill(0xffee92);
    const sand = this.sand;
    sand.visible = false;
    sand.eventMode = 'none';
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const x = Math.cos(a) * (i % 2 ? 31 : 23);
      const y = Math.sin(a) * (i % 2 ? 31 : 23);
      sand.poly([x - 2.5, y, x, y - 4, x + 2.5, y, x, y + 4])
        .fill(i % 2 ? 0xffda80 : 0xbef6ff).stroke({ color: 0x472812, width: 1.8 });
    }
    parent.addChild(g, sand);
  }

  override reset(uid = 0): void {
    super.reset(uid);
    this.root.visible = this.sand.visible = this.seen = false;
  }

  draw(map: MapView, head: EnemyEntity, replacement: EnemyEntity | undefined, calm: boolean): void {
    this.seen = true;
    this.root.visible = this.exposed > 0;
    this.sand.visible = this.gather > 0;
    const g = this.sand.visible ? this.sand : this.root;
    if (!g.visible) return;
    const target = this.gather > 0 && replacement ? replacement : head;
    const size = Math.max(0.75, map.fit.scale * map.layout.pxPerUnit / 55);
    const radius = this.gather > 0 ? (calm ? 0.86 : 0.55 + this.gather * 0.88) : 1.12;
    if (this.sand.visible) g.rotation = calm ? 0 : -this.gather * 1.4;
    g.scale.set(size * radius);
    g.position.set(map.screenX(map.pxX(target.x)), map.screenY(map.pxY(target.z)) - size * (target === head ? 30 : 16));
    g.alpha = calm ? 1 : Math.min(1, Math.max(this.exposed, this.gather) * 5);
  }
}
