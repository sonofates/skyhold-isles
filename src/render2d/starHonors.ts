import type { Level2DGate } from '../data/levels2d/gates.ts';

/** Read-only unlocks. The workshop and battle both pass starWallet(progress).earned. */
export const STAR_HONORS = [
  { art: 'royal', stars: 35, name: 'ws.royal' },
  { art: 'roof', stars: 60, name: 'ws.roof' },
  { art: 'seal', stars: 90, name: 'ws.seal' },
] as const;

export function starHonors(earned: number): { royal: boolean; roof: boolean; seal: boolean } {
  return {
    royal: earned >= STAR_HONORS[0].stars,
    roof: earned >= STAR_HONORS[1].stars,
    seal: earned >= STAR_HONORS[2].stars,
  };
}

// Roof centre, eave line and diameter as percentages of each painted goal
// overlay. The compositor rotates individual keeps even within a biome.
type Roof = readonly [number, number, number];
const ROOFS: Readonly<Record<string, Roof>> = {
  l1c: [37, 22, 29],
  i01: [36, 22, 34], i02: [20, 24, 40], i03: [78, 23, 41],
  i04: [18, 23, 34], i05: [39, 22, 30], i06: [69, 21, 33],
  i07: [79, 23, 41], i08: [69, 19, 33], i09: [21, 22, 33],
  i10: [78, 22, 34], i11: [21, 24, 41], i12: [30, 22, 34],
  i13: [28, 24, 42], i14: [32, 26, 40], i15: [27, 23, 36],
  i16: [71, 25, 40], i17: [22, 22, 34], i18: [26, 22, 37],
  i19: [77, 22, 34], i20: [80, 24, 38], i21: [22, 22, 34],
  i22: [16, 65, 27], i23: [77, 22, 34], i24: [21, 24, 39],
  i25: [21, 24, 41], i26: [20, 26, 40], i27: [19, 24, 38],
  i28: [21, 24, 41], i29: [21, 24, 41], i30: [21, 24, 41],
  i31: [63, 20, 38], i32: [21, 24, 41], i33: [20, 24, 40],
  i34: [23, 24, 41], i35: [42, 21, 36], i36: [76, 23, 27],
  i37: [79, 24, 41], i38: [19, 25, 34], i39: [21, 24, 41],
  i40: [21, 24, 41], i41: [81, 24, 38], i42: [21, 24, 41],
  i43: [30, 22, 41], i44: [77, 24, 41], i45: [80, 23, 39],
  i46: [80, 22, 33], i47: [78, 22, 34], i48: [69, 22, 34],
  i49: [21, 22, 34], i50: [43, 22, 28], i51: [74, 25, 29],
  i52: [18, 23, 33], i53: [83, 26, 29], i54: [16, 65, 26],
};

export function keepPlacement(id: string, gate?: Level2DGate) {
  const roof = ROOFS[id];
  if (!gate?.front || gate.role !== 'goal' || !roof) return null;
  const [x, y, w, h] = gate.front.rect;
  const diameter = w * roof[2] / 100;
  return {
    x: x + w * roof[0] / 100, y: y + h * roof[1] / 100,
    size: diameter / 0.84,
    // The i09 turret sits immediately to the left of the phone settings button.
    flip: roof[0] > 50 || id === 'i09',
    pole: id === 'i22' || id === 'i54' ? y + h * 0.4 : y + 3,
    depth: gate.front.baseY + 0.01,
  };
}
