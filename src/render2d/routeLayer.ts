import { Container, Sprite, Texture } from 'pixi.js';
import type { Game2D } from './game2d.ts';
import type { WaveGroupDef } from '../data/levels/types.ts';
import { ENEMY_DEFS } from '../data/enemies.ts';
import { TOWER_DEFS } from '../data/towers.ts';
import { airSpans, coversRoute, fillAirGaps, waveRoutes, type RouteMark } from './routePlan.ts';

/** A stamped chevron on the road, forked wings over the flying shortcut. Drawn once per scene. */
function stamp(air: boolean): Texture {
  const paper = document.createElement('canvas');
  paper.width = paper.height = 80;
  const ctx = paper.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (air) {
    ctx.moveTo(69, 40);
    ctx.quadraticCurveTo(61, 18, 9, 8);
    ctx.lineTo(29, 24);
    ctx.lineTo(16, 24);
    ctx.quadraticCurveTo(40, 44, 46, 40);
    ctx.quadraticCurveTo(40, 36, 16, 56);
    ctx.lineTo(29, 56);
    ctx.lineTo(9, 72);
    ctx.quadraticCurveTo(61, 62, 69, 40);
  } else {
    ctx.moveTo(17, 9);
    ctx.lineTo(62, 40);
    ctx.lineTo(17, 71);
    ctx.lineTo(30, 40);
  }
  ctx.closePath();
  ctx.lineWidth = 8;
  ctx.strokeStyle = air ? '#154666' : '#693918';
  ctx.stroke();
  ctx.fillStyle = air ? '#c2fdff' : '#ffe395';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fff9d5';
  ctx.stroke();
  return Texture.from(paper);
}

export class RouteLayer {
  private readonly root = new Container();
  private readonly road = stamp(false);
  private readonly wings = stamp(true);
  private marks: readonly RouteMark[] = [];
  private base: readonly RouteMark[] = [];
  private previewKey = '';
  private hasAir = false;
  private time = 0;

  private readonly game: Game2D;

  constructor(game: Game2D) {
    this.game = game;
    this.root.eventMode = 'none';
    game.layers.groundFx.addChild(this.root);
  }

  /** Only called on a change of upcoming wave. Reuse the sprites across waves and retries. */
  prepare(groups: readonly WaveGroupDef[]): void {
    this.base = waveRoutes(groups, this.game.world);
    this.hasAir = groups.some(g => g.count > 0 && ENEMY_DEFS[g.enemyType].flying);
    this.previewKey = '';
    this.place(this.base);
    this.time = 0;
  }

  private place(marks: readonly RouteMark[]): void {
    const { map } = this.game;
    this.marks = marks;
    for (let i = 0; i < Math.max(this.root.children.length, this.marks.length); i++) {
      const marker = this.marks[i];
      const s = (this.root.children[i] as Sprite | undefined) ?? this.root.addChild(new Sprite());
      s.visible = !!marker;
      if (!marker) continue;
      s.texture = marker.air ? this.wings : this.road;
      s.anchor.set(0.5);
      s.position.set(map.pxX(marker.x), map.pxY(marker.z));
      s.rotation = marker.angle;
    }
  }

  /** Planning only. Keep the road clear of overlays while enemies are on it. */
  update(show: boolean, dt: number, reducedMotion: boolean): void {
    const { ring, map, stepper } = this.game;
    this.root.visible = show && !this.game.heroSelected && !stepper.paused;
    if (!this.root.visible) return;
    const preview = ring.mode === 'build' ? ring.preview : null;
    const plot = preview && TOWER_DEFS[preview.type].role === 'attack' ? map.layout.plots[ring.plot] : null;
    const key = this.hasAir && preview && plot ? preview.type + ring.plot : '';
    if (key !== this.previewKey) {
      this.previewKey = key;
      const path = this.game.world.flightPath;
      this.place(key && plot && preview ? fillAirGaps(this.base, path, airSpans(path, plot, preview.type)) : this.base);
    }
    const pulse = !reducedMotion && this.game.qualityTier !== 'low';
    if (pulse) this.time += Math.min(dt, 0.05);
    for (let i = 0; i < this.marks.length; i++) {
      const m = this.marks[i];
      const s = this.root.children[i] as Sprite;
      const lit = plot && preview && coversRoute(m, plot, preview.type);
      const crest = pulse ? Math.max(0, Math.cos(m.remaining * 0.52 + this.time * 3.4)) ** 3 : 0.45;
      s.alpha = lit ? 1 : plot ? 0.19 : (m.air ? 0.65 : 0.38) + crest * 0.34;
      s.scale.set((m.air ? 0.38 : 0.29) * (lit ? 1.4 : 1));
    }
  }
}
