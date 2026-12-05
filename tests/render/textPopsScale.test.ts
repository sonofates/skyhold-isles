import { describe, expect, it } from 'vitest';
import { minScreenScale } from '../../src/render2d/fx/textPops.ts';
import { HEART_MIN_SCREEN_PX } from '../../src/render2d/fx/feelFx.ts';

describe('heart pop minimum screen size (sky6-feel)', () => {
  it('leaves desktop-size maps alone', () => {
    expect(minScreenScale(22, 0.9, HEART_MIN_SCREEN_PX)).toBe(1);
    expect(minScreenScale(22, 2, HEART_MIN_SCREEN_PX)).toBe(1);
  });

  it('grows the pop on a half-size phone map to the minimum', () => {
    const k = minScreenScale(22, 0.45, HEART_MIN_SCREEN_PX);
    expect(k).toBeGreaterThan(1);
    expect(22 * 0.45 * k).toBeCloseTo(HEART_MIN_SCREEN_PX, 6);
  });

  it('is 1 for a degenerate transform', () => {
    expect(minScreenScale(22, 0, 18)).toBe(1);
    expect(minScreenScale(22, Number.NaN, 18)).toBe(1);
    expect(minScreenScale(0, 0.5, 18)).toBe(1);
    expect(minScreenScale(22, -0.45, 18)).toBeCloseTo(minScreenScale(22, 0.45, 18), 9);
  });
});
