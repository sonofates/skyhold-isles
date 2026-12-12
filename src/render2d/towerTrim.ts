import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import type { TowerType } from '../core/types.ts';

// Local units are hundredths of the stone ring width, with the origin at its bottom.
// All trim sits UNDER the building. The painted foundation, aim and hit area stay intact.
const ink = 0x743c1f;
const brass = 0xc57a2d;
const gold = 0xffdb79;

function mast(g: Graphics, x: number, y: number, end: number, color: number): void {
  const s = Math.sign(x);
  g.moveTo(x, end).lineTo(x, y).stroke({ color: ink, width: 4 });
  g.moveTo(x, end).lineTo(x, y).stroke({ color: brass, width: 2 });
  g.circle(x, y, 3).fill(gold).stroke({ color: ink, width: 1.2 });
  const cloth = [x, y + 4, x + s * 9, y + 3, x + s * 22, y + 7, x + s * 15, y + 12,
    x + s * 21, y + 19, x + s * 9, y + 16, x, y + 17];
  g.poly(cloth).fill(color).stroke({ color: ink, width: 1.25 });
  g.poly([x, y + 16, x + s * 10, y + 11, x + s * 20, y + 18, x + s * 9, y + 15])
    .fill({ color: 0x280d0d, alpha: 0.32 });
  g.moveTo(x, y + 5).lineTo(x + s * 9, y + 4).lineTo(x + s * 19, y + 7).stroke({ color: gold, width: 1.3 });
  g.poly([x + s * 7, y + 6, x + s * 10, y + 10, x + s * 7, y + 14, x + s * 4, y + 10]).fill(gold);
}

function conductor(g: Graphics, s: number): void {
  for (const [width, color] of [[8, ink], [5, brass], [2, gold]]) {
    g.moveTo(15 * s, -86).lineTo(36 * s, -102).lineTo(39 * s, -134).stroke({ width, color });
  }
  for (let i = 0; i < 3; i++) {
    const y = -115 - i * 5;
    g.ellipse((37 + i * 0.5) * s, y, 7, 2.7).fill(gold).stroke({ color: ink, width: 1.4 });
  }
}

// These frames come from the family's existing 512px painted stills. Only the
// subtexture belongs to the trim. The atlas source remains shared with the tower.
function crystal(parent: Container, still: Texture, side: number, coil: boolean): void {
  const frame = coil ? new Rectangle(119, 0, 138, 182) : new Rectangle(91, 0, 118, 116);
  if (still.width < frame.right || still.height < frame.bottom) return;
  const jewel = new Sprite(new Texture({ source: still.source, frame }));
  jewel.anchor.set(0.5, 1);
  jewel.position.set(side * (coil ? 38 : 12), coil ? -124 : -89);
  jewel.scale.set(coil ? 0.155 : 0.265, coil ? 0.155 : 0.5);
  jewel.rotation = side * (coil ? 0.09 : 0.49);
  parent.addChild(jewel);
}

function vent(g: Graphics, s: number): void {
  g.poly([s * 12, -43, s * 30, -99, s * 45, -94, s * 37, -49]).fill(0x92552f).stroke({ color: ink, width: 2 });
  for (const y of [-94, -86, -69]) {
    const x = s * (37 - (94 + y) * 0.24);
    g.moveTo(x - 9, y - 2 * s).lineTo(x + 9, y + 2 * s).stroke({ color: ink, width: 7 });
    g.moveTo(x - 9, y - 2 * s).lineTo(x + 9, y + 2 * s).stroke({ color: brass, width: 4.5 });
    g.moveTo(x - 7, y - 2 * s - 1).lineTo(x + 2, y - 1).stroke({ color: gold, width: 1.5 });
  }
}

/** Built once per visible form, never in the animation loop. Distinct painted forms
 * (the new barracks gate, sun crown, beacon flame and most branches) stand alone. */
export function towerTrim(type: TowerType, tier: number, still: Texture, branch?: string): Container | null {
  if (branch && branch !== 'farwatch') return null;
  if (tier !== 3 && !branch) return null;
  if (!branch && !['tesla', 'frost', 'cannon', 'ballista', 'mortar'].includes(type)) return null;
  const group = new Container();
  const g = group.addChild(new Graphics());
  if (branch === 'farwatch') mast(g, -24, -178, -91, 0x26448a);
  else for (const side of [-1, 1]) {
    if (type === 'tesla') conductor(g, side);
    if (type === 'frost' || type === 'tesla') crystal(group, still, side, type === 'tesla');
    if (type === 'cannon') mast(g, 33 * side, -158, -92, 0x9d2d23);
    if (type === 'ballista') mast(g, 28 * side, -144, -79, 0x186459);
    if (type === 'mortar') vent(g, side);
  }
  return group;
}
