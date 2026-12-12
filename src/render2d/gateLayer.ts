import { Sprite, type Container, type Texture } from 'pixi.js';
import { tryTexture, type LoadedArt } from './assets2d.ts';
import { keepPlacement, starHonors } from './starHonors.ts';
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
  dressKeep(actors: Container, gates: readonly Level2DGate[], id: string, art: LoadedArt, earned: number): void {
    const unlocked = starHonors(earned);
    const site = keepPlacement(id, gates.find(g => g.role === 'goal'));
    if (!site) return;
    for (const key of ['royal', 'roof'] as const) {
      const file = art.manifest.victory?.[key];
      if (!file || !unlocked[key]) continue;
      let sprite = this.honors.get(key);
      if (!sprite) {
        sprite = new Sprite();
        sprite.visible = false;
        sprite.eventMode = 'none';
        sprite.zIndex = site.depth + (key === 'royal' ? 0.01 : 0);
        this.honors.set(key, sprite);
        actors.addChild(sprite);
        const target = sprite;
        void tryTexture(art.baseUrl + file, true).then(texture => {
          if (!texture || target.destroyed) return;
          target.texture = texture;
          const size = key === 'roof' ? site.size : Math.max(65, site.size * 1.25);
          target.setSize(size, size);
          if (key === 'royal' && site.flip) target.scale.x *= -1;
          target.visible = true;
        });
      }
      if (key === 'roof') {
        sprite.anchor.set(0.5, 0.89);
        sprite.position.set(site.x, site.y);
      } else {
        sprite.anchor.set(0.26, 0.94);
        sprite.position.set(site.x, unlocked.roof ? site.y - site.size * 0.77 : site.pole);
      }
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
