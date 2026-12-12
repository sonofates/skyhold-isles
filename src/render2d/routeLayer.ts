import { Container, Sprite, Texture } from 'pixi.js';
import type { Game2D } from './game2d.ts';
import type { WaveGroupDef } from '../data/levels/types.ts';
import { ENEMY_DEFS } from '../data/enemies.ts';
import { attackReach } from '../sim/targeting.ts';
import { getTowerTierStats, towerStats, TOWER_DEFS } from '../data/towers.ts';
import { airPlan, airSpans, buildReach, coversRoute, waveRoutes, type RouteMark, type PlanningMark, type AirState } from './routePlan.ts';

/** A stamped chevron on the road, forked wings over the flying shortcut. Drawn once per scene. */
function stamp(air: boolean, state?: AirState): Texture {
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
  ctx.fillStyle = state === 'added' ? '#ffcd3f' : air ? '#9ffff4' : '#ffe395';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fff9d5';
  ctx.stroke();
  if (state === 'added' || state === 'held') {
    // Gold plus vs. a single teal pip: still distinct with colour and motion disabled.
    ctx.beginPath();
    if (state === 'added') {
      ctx.moveTo(4, 40); ctx.lineTo(30, 40);
      ctx.moveTo(17, 27); ctx.lineTo(17, 53);
    } else ctx.arc(16, 40, 4, 0, 2 * Math.PI);
    ctx.lineCap = 'round';
    ctx.lineWidth = 15;
    ctx.strokeStyle = state === 'added' ? '#5b3612' : '#104360';
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.strokeStyle = state === 'added' ? '#fff07a' : '#adffef';
    ctx.stroke();
  }
  return Texture.from(paper);
}

export class RouteLayer {
  private readonly root = new Container();
  private readonly road = stamp(false);
  private readonly wings = stamp(true);
  private readonly held = stamp(true, 'held');
  private readonly added = stamp(true, 'added');
  private marks: readonly PlanningMark[] = [];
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

  private place(marks: readonly PlanningMark[]): void {
    const { map } = this.game;
    this.marks = marks;
    for (let i = 0; i < Math.max(this.root.children.length, this.marks.length); i++) {
      const marker = this.marks[i];
      const s = (this.root.children[i] as Sprite | undefined) ?? this.root.addChild(new Sprite());
      s.visible = !!marker;
      if (!marker) continue;
      s.texture = marker.coverage === 'added' ? this.added : marker.coverage === 'held' ? this.held :
        marker.air ? this.wings : this.road;
      s.anchor.set(0.5);
      s.position.set(map.pxX(marker.x), map.pxY(marker.z));
      s.rotation = marker.angle;
    }
  }

  /** Planning only. Keep the road clear of overlays while enemies are on it. */
  update(show: boolean, dt: number, reducedMotion: boolean): void {
    const { ring, map, stepper } = this.game;
    this.root.visible = show && !this.game.heroSelected && !stepper.paused;
    if (!this.root.visible || !this.hasAir) {
      ring.setAirHint(null);
      this.previewKey = '';
      if (!this.root.visible) return;
    }
    const preview = ring.isOpen && ring.mode === 'build' ? ring.preview : null;
    const plot = preview && TOWER_DEFS[preview.type].role === 'attack' ? map.layout.plots[ring.plot] : null;
    const { towers, flightPath } = this.game.world;
    const reach = plot && preview ? buildReach(towers, plot, preview.type, getTowerTierStats(preview.type, 1).range) : undefined;
    if (this.hasAir) {
      // Recompute geometry only after a purchase, sale, range change or selection.
      let key = preview ? preview.type + ring.plot + ':' + reach : '-';
      for (const t of towers) key += '|' + t.type + t.col + ':' + attackReach(t, towerStats(t).range);
      if (key !== this.previewKey) {
        this.previewKey = key;
        const built = towers.flatMap(t => {
          const stats = towerStats(t);
          return airSpans(flightPath, map.layout.plots[t.col], t.type, attackReach(t, stats.range), stats.minRange);
        });
        const future = plot && preview ? airSpans(flightPath, plot, preview.type, reach) : [];
        const plan = airPlan(this.base, flightPath, built, future);
        this.place(plan);
        ring.setAirHint(!preview ? null :
          !plot || !TOWER_DEFS[preview.type].hitsFlyers ? 'ring.groundOnly' :
          !future.length ? 'ring.outsideAir' :
          plan.some(m => m.coverage === 'added') ? 'ring.addsAir' : 'ring.sharedAir');
      }
    }
    const pulse = !reducedMotion && this.game.qualityTier !== 'low';
    if (pulse) this.time += Math.min(dt, 0.05);
    for (let i = 0; i < this.marks.length; i++) {
      const m = this.marks[i];
      const s = this.root.children[i] as Sprite;
      if (m.coverage) {
        const gap = m.coverage === 'gap';
        s.alpha = gap ? (plot || this.game.world.towers.length ? 0.4 : 0.8) : 1;
        s.scale.set(gap ? 0.32 : m.coverage === 'held' ? 0.46 : 0.57);
        continue;
      }
      const lit = plot && preview && coversRoute(m, plot, preview.type, reach);
      const crest = pulse ? Math.max(0, Math.cos(m.remaining * 0.52 + this.time * 3.4)) ** 3 : 0.45;
      s.alpha = lit ? 1 : plot ? 0.19 : (m.air ? 0.65 : 0.38) + crest * 0.34;
      s.scale.set((m.air ? 0.38 : 0.29) * (lit ? 1.4 : 1));
    }
  }
}
