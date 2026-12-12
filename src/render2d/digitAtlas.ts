import { CanvasSource, Container, Rectangle, Sprite, Texture, type TextureSource } from 'pixi.js';
import { HUD_FONT } from './hudFont.ts';

const GLYPHS = '0123456789+';
const BASE_SIZE = 22;
const ATLAS_RES = 2;
const CELL_W = 36;
const CELL_H = 40;
const ATLAS_W = 512;
const ATLAS_H = 64;

export interface DigitGlyph {
  readonly texture: Texture;
  readonly advance: number;
}

export interface DigitAtlas {
  readonly source: TextureSource;
  readonly baseSize: number;
  readonly glyphs: Readonly<Record<string, DigitGlyph>>;
}

let sharedAtlas: DigitAtlas | null = null;

/**
 * Shared painted-digit atlas for floating combat numbers (`DamageNumbers2D` and `GoldPops2D`).
 * Renders `0`–`9` and `+` once at 2× resolution in Fredoka bold with the painted dark-brown
 * outline, avoiding per-popup `PIXI.Text` textures, Canvas2D re-rasterization, and `texSubImage2D`
 * uploads during combat while letting all popups batch into a single draw call.
 */
export function getDigitAtlas(): DigitAtlas {
  if (sharedAtlas && !sharedAtlas.source.destroyed) return sharedAtlas;

  if (typeof document === 'undefined') {
    const glyphs: Record<string, DigitGlyph> = {};
    for (let i = 0; i < GLYPHS.length; i++) {
      glyphs[GLYPHS[i]] = { texture: Texture.WHITE, advance: 13 };
    }
    sharedAtlas = { source: Texture.WHITE.source, baseSize: BASE_SIZE, glyphs };
    return sharedAtlas;
  }

  const c = document.createElement('canvas');
  c.width = ATLAS_W * ATLAS_RES;
  c.height = ATLAS_H * ATLAS_RES;
  const ctx = c.getContext('2d');
  if (!ctx) {
    const glyphs: Record<string, DigitGlyph> = {};
    for (let i = 0; i < GLYPHS.length; i++) {
      glyphs[GLYPHS[i]] = { texture: Texture.WHITE, advance: 13 };
    }
    sharedAtlas = { source: Texture.WHITE.source, baseSize: BASE_SIZE, glyphs };
    return sharedAtlas;
  }

  ctx.scale(ATLAS_RES, ATLAS_RES);
  ctx.font = `700 ${BASE_SIZE}px ${HUD_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a2412';
  ctx.lineWidth = Math.max(2, BASE_SIZE * 0.2);
  ctx.fillStyle = '#ffffff';

  const source = new CanvasSource({ resource: c, resolution: ATLAS_RES, scaleMode: 'linear' });
  const glyphs: Record<string, DigitGlyph> = {};

  for (let i = 0; i < GLYPHS.length; i++) {
    const ch = GLYPHS[i];
    const x = 4 + i * (CELL_W + 4);
    const y = 4;
    const cx = x + CELL_W / 2;
    const cy = y + CELL_H / 2;
    ctx.strokeText(ch, cx, cy);
    ctx.fillText(ch, cx, cy);
    const advance = Math.max(8, Math.ceil(ctx.measureText(ch).width + 0.5));
    glyphs[ch] = {
      texture: new Texture({ source, frame: new Rectangle(x, y, CELL_W, CELL_H) }),
      advance,
    };
  }

  sharedAtlas = { source, baseSize: BASE_SIZE, glyphs };
  return sharedAtlas;
}

const MAX_DIGITS = 8;

/**
 * Pooled multi-digit sprite label (allocation-free after construction). Formats positive integers
 * with optional leading `+` directly into pre-allocated child `Sprite`s sharing `DigitAtlas`.
 */
export class PooledNumberLabel {
  readonly root = new Container();
  private readonly sprites: Sprite[] = [];
  private readonly digits: string[] = [];
  private readonly atlas: DigitAtlas;
  /** Width of the digits before sprite scaling, excluding transparent atlas padding. */
  advance = 0;
  private lastValue = NaN;
  private lastPlus = false;
  private lastTint = -1;

  constructor(atlas: DigitAtlas) {
    this.atlas = atlas;
    this.root.visible = false;
    this.root.eventMode = 'none';
    this.root.interactiveChildren = false;
    for (let i = 0; i < MAX_DIGITS; i++) {
      const s = new Sprite(atlas.glyphs['0'].texture);
      s.anchor.set(0.5);
      s.visible = false;
      this.root.addChild(s);
      this.sprites.push(s);
    }
  }

  setNumber(value: number, plus: boolean, tint: number): void {
    const rounded = Math.max(0, Math.round(value));
    if (rounded === this.lastValue && plus === this.lastPlus && tint === this.lastTint) return;
    this.lastValue = rounded;
    this.lastPlus = plus;
    this.lastTint = tint;

    const digs = this.digits;
    digs.length = 0;
    let n = rounded;
    if (n === 0) {
      digs.push('0');
    } else {
      while (n > 0 && digs.length < MAX_DIGITS - (plus ? 1 : 0)) {
        digs.push(String.fromCharCode(48 + (n % 10)));
        n = Math.floor(n / 10);
      }
      digs.reverse();
    }
    if (plus) digs.unshift('+');

    const glyphs = this.atlas.glyphs;
    let totalW = 0;
    for (let i = 0; i < digs.length; i++) {
      totalW += glyphs[digs[i]].advance;
    }
    this.advance = totalW;
    let cursor = -totalW * 0.5;
    for (let i = 0; i < MAX_DIGITS; i++) {
      const s = this.sprites[i];
      if (i < digs.length) {
        const g = glyphs[digs[i]];
        if (s.texture !== g.texture) s.texture = g.texture;
        s.tint = tint;
        s.position.set(cursor + g.advance * 0.5, 0);
        s.visible = true;
        cursor += g.advance;
      } else {
        s.visible = false;
      }
    }
  }
}
