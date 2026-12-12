import { Container, Sprite } from 'pixi.js';
import { tryTexture, type LoadedArt } from './assets2d.ts';
import { CLEAN_STREAK_SHOW } from './fx/cleanStreak.ts';

type Plant = 'daisies' | 'blossoms' | 'pennant';
type Spot = readonly [art: Plant, x: number, y: number, size: number];

/** Painted ground coordinates in the native 1846 × 852 map. Clear of roads and plots. */
export const HONORS: Readonly<Record<string, readonly Spot[]>> = {
  l1c: [
    ['daisies', 330, 535, 82], ['blossoms', 385, 525, 66],
    ['blossoms', 665, 462, 85], ['daisies', 676, 497, 51],
    ['daisies', 1052, 525, 92], ['blossoms', 1103, 550, 62],
    ['blossoms', 1416, 655, 96], ['daisies', 1365, 662, 68],
  ],
  i09: [
    ['pennant', 336, 586, 84], ['pennant', 548, 640, 100],
    ['pennant', 1010, 451, 90], ['pennant', 1325, 459, 94],
  ],
};

export function honorProgress(best: number, seconds: number, calm: boolean): number {
  if (best < CLEAN_STREAK_SHOW) return 0;
  return calm ? 1 : 1 - (1 - Math.min(1, seconds / 0.6)) ** 3;
}

/** No texture requests before earning the decoration. A late load cannot
 * reveal a reward after restart: visibility belongs to the parent. */
export class IslandHonors {
  private readonly root = new Container();
  private readonly spots: readonly Spot[] | undefined;
  private elapsed = 0;
  private readonly art: LoadedArt;

  constructor(ground: Container, id: string, art: LoadedArt) {
    this.spots = HONORS[id];
    this.art = art;
    this.root.eventMode = 'none';
    this.root.visible = false;
    if (this.spots) ground.addChild(this.root);
  }

  private add([art, x, y, size]: Spot): void {
    const file = this.art.manifest.victory?.[art];
    if (!file) return;
    const sprite = new Sprite();
    sprite.anchor.set(art === 'pennant' ? 0.27 : 0.5, art === 'pennant' ? 0.94 : 0.81);
    sprite.label = art;
    sprite.position.set(x, y);
    sprite.visible = false;
    this.root.addChild(sprite);
    void tryTexture(this.art.baseUrl + file, true).then(texture => {
      if (!texture || sprite.destroyed) return;
      sprite.texture = texture;
      sprite.setSize(size, size);
      sprite.visible = true;
    });
  }

  update(best: number, dt: number, calm: boolean): void {
    if (!this.spots || best < CLEAN_STREAK_SHOW || this.root.alpha === 1 && this.root.visible) return;
    if (this.root.children.length === 0) for (const spot of this.spots) this.add(spot);
    this.elapsed += dt;
    this.root.visible = true;
    this.root.alpha = honorProgress(best, this.elapsed, calm);
    this.root.y = 20 * (1 - this.root.alpha);
  }

  reset(): void {
    this.root.visible = false;
    this.elapsed = 0;
  }

  debug(): { count: number; progress: number } {
    return this.root.visible ? { count: this.root.children.filter(c => c.visible).length, progress: this.root.alpha } : { count: 0, progress: 0 };
  }
}
