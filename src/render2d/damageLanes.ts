/** Map pixels, centred on the atlas ink. Slots are reused across frames. */
export interface DamageLabel {
  index: number;
  priority: number;
  seq: number;
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  originalScale: number;
}

export function damageLabel(index: number): DamageLabel {
  return { index, priority: 0, seq: 0, anchorX: 0, anchorY: 0, x: 0, y: 0, w: 0, h: 0, originalScale: 1 };
}

/** Find the nearest free interval in each of two rows. A label can only move
 * past an earlier label, so even 28 simultaneous hits have bounded work. */
export function placeDamageLabels(order: DamageLabel[], count: number, rowHeight = 30): void {
  // Stable insertion order, independent of which popup slot was recycled.
  for (let i = 1; i < count; i++) {
    const a = order[i];
    let k = i;
    while (k > 0) {
      const b = order[k - 1];
      if (a.priority < b.priority || (a.priority === b.priority && a.seq >= b.seq)) break;
      order[k] = b;
      k--;
    }
    order[k] = a;
  }
  for (let i = 0; i < count; i++) {
    const a = order[i];
    let best = Infinity;
    for (let row = 0; row < 2; row++) {
      const dy = row * rowHeight;
      const y = a.anchorY - dy;
      for (let dir = 1; dir >= -1; dir -= 2) {
        let x = a.anchorX;
        for (let j = 0; j < i; j++) {
          const b = order[j];
          if (Math.abs(y - b.y) >= (a.h + b.h) / 2 + 1) continue;
          const gap = (a.w + b.w) / 2 + 2;
          if (Math.abs(x - b.x) >= gap - 0.001) continue;
          x = b.x + dir * gap;
          j = -1; // Moving past this label may enter a previous interval.
        }
        const cost = Math.abs(x - a.anchorX) + dy * 0.5;
        if (cost < best) {
          a.x = x;
          a.y = y;
          best = cost;
        }
        if (best === 0) break;
      }
      if (best === 0) break;
    }
  }
}

/** QA only: compare the same hits in the same frame with and without lanes. */
export function collisionPairs(order: DamageLabel[], count: number): { before: number; after: number } {
  let before = 0;
  let after = 0;
  for (let i = 0; i < count; i++) {
    const a = order[i];
    for (let j = 0; j < i; j++) {
      const b = order[j];
      const w = (a.w + b.w) / 2;
      const h = (a.h + b.h) / 2;
      const oldW = (a.w * a.originalScale + b.w * b.originalScale) / 2;
      const oldH = (a.h * a.originalScale + b.h * b.originalScale) / 2;
      if (Math.abs(a.anchorX - b.anchorX) < oldW && Math.abs(a.anchorY - b.anchorY) < oldH) before++;
      if (Math.abs(a.x - b.x) < w && Math.abs(a.y - b.y) < h) after++;
    }
  }
  return { before, after };
}
