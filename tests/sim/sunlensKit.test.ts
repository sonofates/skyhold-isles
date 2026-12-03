import { describe, expect, it } from 'vitest';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { towerUnlockedOn } from '../../src/data/towerUnlock.ts';
import { balanceBuildOrder, withSunLens } from '../../scripts/lib/specializationBuilds.ts';

/** The balance kit plays the Sun Lens from i46 on only (docs/sky6/sky6-tower.md). */
describe('campaign kit Sun Lens (scripts/lib/specializationBuilds.ts)', () => {
  it('never touches a chapter one to five island (sims stay identical)', () => {
    for (const level of LEVELS_2D) {
      if (towerUnlockedOn('sunlens', level.id)) continue;
      for (const kind of ['greedy', 'weak'] as const) {
        const order = balanceBuildOrder(level, kind);
        expect(order.some((a) => a.action === 'build' && a.towerType === 'sunlens'), `${level.id} ${kind}`).toBe(false);
        // withSunLens hands back the very same array when the tower is locked.
        expect(withSunLens(level, order)).toBe(order);
      }
    }
  });

  it('on a chapter-six island swaps one Ballista near the road for a Sun Lens that takes Solar Flare at tier III', () => {
    const src = LEVELS_2D.find((l) => l.id === 'i44')!;
    const level = { ...src, id: 'i46' };
    const base = balanceBuildOrder(src, 'greedy');
    const order = withSunLens(level, base);
    const lens = order.filter((a) => a.action === 'build' && a.towerType === 'sunlens');
    expect(lens).toHaveLength(1);
    const swap = lens[0] as { col: number; targetingMode?: string };
    expect(swap.targetingMode).toBe('strongest');
    const before = base.find((a) => a.action === 'build' && a.col === swap.col) as { towerType?: string };
    expect(before.towerType).toBe('ballista');
    const spec = order.findIndex((a) => a.action === 'specialize' && a.col === swap.col);
    expect(spec).toBeGreaterThan(0);
    expect(order[spec]).toMatchObject({ id: 'flare' });
    expect(order[spec + 1]).toMatchObject({ action: 'buyAbility', id: 'corona' });
    // Everything else stays in place.
    expect(order.length).toBe(base.length + 2);
    // An island script that already builds a Sun Lens is played as written.
    expect(withSunLens(level, order)).toBe(order);
  });

  it('an island without a Ballista near the road gives up its first Tesla (else Archer)', () => {
    const src = LEVELS_2D.find((l) => l.id === 'i44')!;
    const level = { ...src, id: 'i47' };
    const noBallista = balanceBuildOrder(src, 'greedy').map((a) => (a.action === 'build' && a.towerType === 'ballista' ? { ...a, towerType: 'cannon' as const } : a));
    const order = withSunLens(level, noBallista);
    const swap = order.find((a) => a.action === 'build' && a.towerType === 'sunlens') as { col: number } | undefined;
    expect(swap).toBeDefined();
    const was = noBallista.find((a) => a.action === 'build' && a.col === swap!.col) as { towerType?: string };
    expect(['tesla', 'archer']).toContain(was.towerType);
  });
});
