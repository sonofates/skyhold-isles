import { describe, expect, it } from 'vitest';
import {
  MERGE_BUCKETS,
  MERGE_FROM_LOAD,
  MERGE_RADIUS_PX,
  MERGE_WINDOW_SEC,
  PopMerger,
} from '../../src/render2d/fx/popMerge.ts';

function rig() {
  const out: { amount: number; x: number; y: number }[] = [];
  const m = new PopMerger((amount, x, y) => out.push({ amount, x, y }));
  return { m, out };
}

describe('gold pop merging (sky6-feel)', () => {
  it('sends every pop straight out in calm play', () => {
    const { m, out } = rig();
    for (let i = 0; i < 5; i++) m.add(4, 100, 100, 0, MERGE_FROM_LOAD - 0.01);
    expect(out).toHaveLength(5);
    expect(m.open).toBe(0);
    expect(m.stats.merged).toBe(0);
  });

  it('sums a volley on one stretch of road into one number under load', () => {
    const { m, out } = rig();
    m.add(4, 100, 100, 0, 0.8);
    m.add(4, 120, 110, 0.05, 0.8);
    m.add(5, 90, 95, 0.1, 0.8);
    expect(out).toHaveLength(0);
    m.flush(MERGE_WINDOW_SEC - 0.01);
    expect(out).toHaveLength(0);
    m.flush(MERGE_WINDOW_SEC);
    expect(out).toEqual([{ amount: 13, x: 100, y: 100 }]);
    expect(m.stats).toEqual({ emitted: 1, merged: 2 });
  });

  it('keeps kills far apart as separate pops', () => {
    const { m, out } = rig();
    m.add(4, 0, 0, 0, 1);
    m.add(4, MERGE_RADIUS_PX + 1, 0, 0, 1);
    m.flush(1);
    expect(out.map((p) => p.amount)).toEqual([4, 4]);
  });

  it('flushes the oldest bucket early when all are open, and never loses gold', () => {
    const { m, out } = rig();
    let total = 0;
    for (let i = 0; i <= MERGE_BUCKETS; i++) {
      m.add(i + 1, i * 1000, 0, i * 0.01, 1);
      total += i + 1;
    }
    expect(out).toEqual([{ amount: 1, x: 0, y: 0 }]);
    expect(m.open).toBe(MERGE_BUCKETS);
    m.drain();
    expect(m.open).toBe(0);
    expect(out.reduce((s, p) => s + p.amount, 0)).toBe(total);
  });

  it('ignores empty bounties and drops held ones on reset', () => {
    const { m, out } = rig();
    m.add(0, 0, 0, 0, 1);
    m.add(Number.NaN, 0, 0, 0, 1);
    expect(m.open).toBe(0);
    m.add(4, 0, 0, 0, 1);
    m.reset();
    m.flush(10);
    expect(out).toHaveLength(0);
    expect(m.stats).toEqual({ emitted: 0, merged: 0 });
  });
});
