import { Sprite, type Container, type Texture } from 'pixi.js';
import { tryTexture, type LoadedArt } from './assets2d.ts';
import type { Level2DLayout } from '../data/levels/types.ts';
import { bannerPlacement, keepPlacement, starHonors } from './starHonors.ts';
import { frontPlacement, type Level2DGate } from '../data/levels2d/gates.ts';

/**
 * Gate front layers (raider caves, castle gate): the rock lip / arch and the dark shading inside
 * the mouth, cut from the baked map by tools/map-compose. Each is one sprite among the actors,
 * sorted by the gate's front-edge ground y, so a walker inside the mouth (feet above that line) is
 * drawn under it: it appears out of the darkness and walks out from under the arch, and walks into
 * the castle gate and fades under its arch. Walkers passing in front of a gate draw over it.
 */
export class GateLayer {
  readonly sprites: Sprite[] = [];

  private readonly honors = new Map<string, Sprite>();

  /** Decorations share the keep's depth, independent of map resolution swaps.
   * A newly crossed threshold can also be applied to the current victory scene. */
  dressKeep(actors: Container, layout: Level2DLayout, id: string, art: LoadedArt, earned: number): void {
    const unlocked = starHonors(earned);
    if (!unlocked.royal) return;
    const site = keepPlacement(id, layout.gates?.find(g => g.role === 'goal'));
    if (!site) return;
    for (const key of ['royal', 'roof'] as const) {
      const file = art.manifest.victory?.[key];
      if (!file || !unlocked[key]) continue;
      const placement = key === 'roof' ? site : bannerPlacement(layout, site, unlocked.roof);
      if (!placement) continue;
      let sprite = this.honors.get(key);
      if (!sprite) {
        sprite = new Sprite();
        sprite.visible = false;
        sprite.eventMode = 'none';
        sprite.zIndex = site.depth + (key === 'royal' ? 0.01 : 0);
        this.honors.set(key, sprite);
        actors.addChild(sprite);
      }
      const target = sprite;
      target.anchor.set(key === 'roof' ? 0.5 : 0.26, key === 'roof' ? 0.89 : 0.94);
      target.position.set(placement.x, placement.y);
      void tryTexture(art.baseUrl + file, true).then(texture => {
        if (!texture || target.destroyed) return;
        target.texture = texture;
        const scale = placement.size / texture.width;
        target.scale.set(key === 'royal' && placement.flip ? -scale : scale, scale);
        target.visible = true;
      });
    }
  }

  get visibleHonors(): string[] {
    return Array.from(this.honors).filter(([, sprite]) => sprite.visible).map(([key]) => key);
  }

  private readonly artBySprite = new Map<Sprite, string>();

  setTextures(overlays: Readonly<Record<string, Texture>>): void {
    for (const [sprite, key] of this.artBySprite) sprite.texture = overlays[key];
  }

  constructor(actors: Container, gates: readonly Level2DGate[], overlays: Readonly<Record<string, Texture>>) {
    for (const g of gates) {
      if (!g.front) continue;
      const tex = overlays[g.front.art];
      if (!tex) continue;
      const p = frontPlacement(g.front);
      const s = new Sprite(tex);
      s.position.set(p.x, p.y);
      s.width = p.width;
      s.height = p.height;
      s.zIndex = p.zIndex;
      s.eventMode = 'none';
      s.label = `gate-${g.role}-${g.lane}`;
      actors.addChild(s);
      this.sprites.push(s);
      this.artBySprite.set(s, g.front.art);
    }
  }
}
