import { Container, Sprite } from 'pixi.js';
import { getAmbientFxConfig, type AmbientFxConfig } from './ambientFx.ts';
import { makeLandmark, LANDMARK_SECONDS } from './landmarkHonor.ts';
import type { ProcTextures } from './procTextures.ts';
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
  private progress = 0;
  private readonly config?: AmbientFxConfig;
  private pose?: (progress: number) => void;
  private readonly art: LoadedArt;
  private readonly tex: ProcTextures;

  constructor(ground: Container, id: string, art: LoadedArt, tex: ProcTextures) {
    this.tex = tex;
    const config = getAmbientFxConfig(id);
    if (config?.streak) this.config = config;
    this.spots = HONORS[id];
    this.art = art;
    this.root.eventMode = 'none';
    this.root.visible = false;
    this.root.interactiveChildren = false;
    if (this.spots || this.config) ground.addChild(this.root);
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

  update(best: number, dt: number, calm: boolean, staticLandmarks = false): void {
    if (best < CLEAN_STREAK_SHOW || this.progress === 1 || (!this.config && !this.spots)) return;
    this.elapsed += dt;
    if (this.config) {
      this.pose ??= makeLandmark(this.root, this.tex, this.config);
      if (!this.pose) return;
      this.progress = calm || staticLandmarks ? 1 : Math.min(1, this.elapsed / LANDMARK_SECONDS);
      this.pose(this.progress);
    } else if (this.spots) {
      if (this.root.children.length === 0) for (const spot of this.spots) this.add(spot);
      this.progress = honorProgress(best, this.elapsed, calm);
      this.root.alpha = this.progress;
      this.root.y = 20 * (1 - this.progress);
    }
    this.root.visible = this.progress > 0;
  }

  reset(): void {
    this.root.visible = false;
    this.elapsed = 0;
    this.progress = 0;
  }

  debug(): { count: number; progress: number } {
    return this.root.visible ? { count: this.root.children.filter(c => c.visible).length, progress: this.progress } : { count: 0, progress: 0 };
  }
}
