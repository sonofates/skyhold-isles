import type { Container, Text } from 'pixi.js';
import { paintedText, setText } from '../hudText.ts';

/**
 * Scale that keeps a `fontPx` map-px label at least `minScreenPx` tall on screen when the map is
 * drawn at `screenPerMap` screen px per map px (phones draw the map at about half size). Never
 * shrinks: 1 whenever the label is already big enough.
 */
export function minScreenScale(fontPx: number, screenPerMap: number, minScreenPx: number): number {
  const s = Math.abs(screenPerMap);
  if (!(s > 0) || !(fontPx > 0)) return 1;
  return Math.max(1, minScreenPx / (fontPx * s));
}

interface Pop {
  readonly text: Text;
  t: number;
  x: number;
  y: number;
  active: boolean;
}

/**
 * A small pool of rising painted numbers in one colour (map px, in the FX layer so they follow the
 * map fit and shake) — e.g. the red "−2" over the keep when foes get through. A slot keeps its
 * string while the value repeats, so most pops do not re-rasterise. Round-robin: the oldest pop is
 * reused when all are busy.
 */
export class TextPops {
  private readonly pops: Pop[] = [];
  private next = 0;
  private readonly life: number;
  private readonly rise: number;
  spawned = 0;
  /** Extra scale on every pop (e.g. `minScreenScale` on phones); the rise grows with it. */
  baseScale = 1;

  constructor(parent: Container, size: number, fill: string, pool = 6, life = 1.1, rise = 54) {
    this.life = life;
    this.rise = rise;
    for (let i = 0; i < pool; i++) {
      const text = paintedText(size, 'center', fill);
      text.visible = false;
      parent.addChild(text);
      this.pops.push({ text, t: 0, x: 0, y: 0, active: false });
    }
  }

  spawn(label: string, px: number, py: number): void {
    const p = this.pops[this.next];
    this.next = (this.next + 1) % this.pops.length;
    if (p.text.text !== label) setText(p.text, label);
    p.t = 0;
    p.x = px;
    p.y = py;
    p.active = true;
    p.text.visible = true;
    this.spawned++;
    this.place(p);
  }

  private place(p: Pop): void {
    const k = p.t / this.life;
    p.text.position.set(p.x, p.y - this.rise * this.baseScale * (1 - (1 - k) * (1 - k)));
    const pop = k < 0.12 ? 0.55 + (k / 0.12) * 0.65 : 1.2 - Math.min(0.2, (k - 0.12) * 0.6);
    p.text.scale.set(pop * this.baseScale);
    p.text.alpha = k < 0.7 ? 1 : Math.max(0, (1 - k) / 0.3);
  }

  update(dt: number): void {
    if (!(dt > 0)) return;
    for (let i = 0; i < this.pops.length; i++) {
      const p = this.pops[i];
      if (!p.active) continue;
      p.t += dt;
      if (p.t >= this.life) {
        p.active = false;
        p.text.visible = false;
        continue;
      }
      this.place(p);
    }
  }

  get active(): number {
    let n = 0;
    for (let i = 0; i < this.pops.length; i++) if (this.pops[i].active) n++;
    return n;
  }

  clear(): void {
    for (let i = 0; i < this.pops.length; i++) {
      this.pops[i].active = false;
      this.pops[i].text.visible = false;
    }
  }
}
