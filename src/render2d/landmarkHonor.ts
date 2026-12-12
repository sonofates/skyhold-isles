import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { AmbientFxConfig } from './ambientFx.ts';
import type { ProcTextures } from './procTextures.ts';

type LightKit = Pick<ProcTextures, 'orb' | 'wring' | 'star' | 'beam'>;
type SetProgress = (progress: number) => void;
type Point = { readonly x: number; readonly y: number };

// Use wall-clock seconds during play, independent of the battle speed. Once
// settled, all poses are static and the owner stops calling the animation.
export const LANDMARK_SECONDS = 1.5;

function fade(p: number, start: number, length: number): number {
  const x = Math.max(0, Math.min(1, (p - start) / length));
  return x * x * (3 - 2 * x);
}

function light(parent: Container, tex: Texture, x: number, y: number, w: number, h: number, tint: number, rotation = 0): Sprite {
  const s = new Sprite(tex);
  s.anchor.set(0.5);
  s.position.set(x, y);
  s.rotation = rotation;
  s.setSize(w, h);
  s.tint = tint;
  s.blendMode = 'add';
  parent.addChild(s);
  return s;
}

function armillary(root: Container, tex: LightKit, crystal: Point): SetProgress {
  const { x, y } = crystal;
  // Trace the three existing brass bands, ending in the hanging crystal.
  const rings = [
    light(root, tex.wring, x - 7, y - 3, 106, 90, 0xffdb7a, -0.65),
    light(root, tex.wring, x - 5, y - 2, 112, 55, 0x92edff, -0.87),
    light(root, tex.wring, x - 6, y + 7, 110, 50, 0xffdf89, 0.21),
  ];
  const aura = light(root, tex.orb, x, y, 91, 91, 0x1acfff);
  const gem = light(root, tex.orb, x, y, 30, 35, 0x80ffff);
  const glint = light(root, tex.star, x - 3, y - 2, 40, 45, 0xe8ffff);
  return p => {
    for (let i = 0; i < rings.length; i++) {
      const start = i * 0.19;
      rings[i].alpha = fade(p, start, 0.2) * (0.9 - 0.64 * fade(p, start + 0.21, 0.38));
    }
    const lit = fade(p, 0.48, 0.37);
    const settle = fade(p, 0.76, 0.24);
    aura.alpha = lit * (0.48 - 0.17 * settle);
    gem.alpha = lit * (0.68 - 0.27 * settle);
    glint.alpha = fade(p, 0.58, 0.18) * (0.85 - 0.72 * settle);
  };
}

function forge(root: Container, tex: LightKit, west: Point, east: Point, hearth: Point): SetProgress {
  function windowLight(point: Point): Container {
    const pane = root.addChild(new Container());
    light(pane, tex.orb, point.x, point.y, 54, 58, 0xff6c0e).alpha = 0.66;
    // Leave the painted iron mullions dark.
    for (const dx of [-4, 1, 5]) {
      for (const dy of [-4, 3, 9]) {
        light(pane, tex.beam, point.x + dx, point.y + dy, 4.5, 3, 0xffdf80, Math.PI / 2);
      }
    }
    return pane;
  }
  const first = windowLight(west);
  const second = windowLight(east);
  const heat = light(root, tex.orb, hearth.x, hearth.y - 11, 125, 98, 0xff6610);
  const fire = light(root, tex.orb, hearth.x, hearth.y - 9, 58, 44, 0xffcf58);
  // At narrow phone widths the belt covers the furnace. Reflected light on
  // the hoist wheel above it keeps this cue in the painting, clear of the HUD.
  const rim = light(root, tex.wring, 453, 532, 83, 89, 0xff8d28);
  const hub = light(root, tex.orb, 453, 532, 55, 55, 0xff991c);
  return p => {
    first.alpha = fade(p, 0, 0.29);
    second.alpha = fade(p, 0.24, 0.29);
    const lit = fade(p, 0.42, 0.43);
    heat.alpha = lit * 0.55;
    fire.alpha = lit * 0.48;
    rim.alpha = fade(p, 0.15, 0.55) * 0.46;
    hub.alpha = fade(p, 0.52, 0.48) * 0.61;
  };
}

function loom(root: Container, tex: LightKit, rail: Point): SetProgress {
  // A hem stitched along the front rail. Only the shuttle and the length
  // already woven change, never the painted wheel, the map or its camera.
  const frame = root.addChild(new Container());
  frame.position.set(rail.x, rail.y);
  frame.rotation = 0.245;
  // Reveal individual stitches so the diamonds hold their size as the cloth grows.
  const stitches = Array.from({ length: 7 }, (_, i) => {
    const tile = frame.addChild(new Graphics());
    tile.x = i * 8;
    tile.rect(0, -4, 8, 14).fill(0x823817);
    tile.rect(0, -3, 8, 11).fill(0xffbd32);
    tile.rect(0, -3, 8, 2).fill(0xfff2ab);
    tile.poly([1, 3, 4, 0, 7, 3, 4, 6]).fill(0xb85b19);
    tile.rect(3, 2, 2, 2).fill(0xfff8bc);
    tile.rect(3, 8, 3, 4).fill(0xffd95b);
    return tile;
  });
  const thread = light(frame, tex.beam, 0, -6, 1, 3, 0xffeb8c);
  const shuttle = light(frame, tex.orb, 0, -4, 27, 18, 0xffcb41);
  const needle = light(frame, tex.star, 0, -4, 17, 21, 0xfff3a4);
  return p => {
    // Three picks of the shuttle, alternating direction.
    const x = 28 * (1 - Math.cos(3 * Math.PI * p));
    for (let i = 0; i < stitches.length; i++) {
      stitches[i].alpha = fade(p, 0.06 + i * 0.125, 0.13);
    }
    thread.x = x / 2;
    thread.width = x;
    shuttle.x = needle.x = x;
    shuttle.y = needle.y = -5 + 2 * Math.sin(6 * Math.PI * p);
    shuttle.alpha = needle.alpha = thread.alpha = fade(p, 0, 0.1) * (1 - fade(p, 0.84, 0.16));
    shuttle.visible = needle.visible = thread.visible = p < 1;
  };
}

/** No new asset loads. Mount on the honours layer, which stays available
 * even when the ambient particle pool is disabled. */
export function makeLandmark(root: Container, tex: LightKit, config: AmbientFxConfig): SetProgress | undefined {
  const spec = config.streak;
  if (!spec) return;
  if (spec.kind === 'loom') return loom(root, tex, spec);
  if (spec.kind === 'armillary') {
    const crystal = config.glows?.find(g => g.id === spec.crystal);
    if (crystal) return armillary(root, tex, crystal);
    return;
  }
  const west = config.glows?.find(g => g.id === spec.west);
  const east = config.glows?.find(g => g.id === spec.east);
  const hearth = config.flames?.find(f => f.id === spec.hearth);
  return west && east && hearth ? forge(root, tex, west, east, hearth) : undefined;
}
