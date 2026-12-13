import { describe, expect, it } from 'vitest';
import { ESLint } from 'eslint';
import * as dm from '../../src/sim/dmath.ts';

describe('deterministic battle arithmetic', () => {
  it('agrees with reference geometry over the heading domain, including all quadrants', () => {
    // Error bounds here test approximation quality only. Replays compare bytes.
    let maxError = 0;
    for (let i = -4096; i <= 4096; i++) {
      const angle = (i / 512) * Math.PI;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      maxError = Math.max(maxError, Math.abs(dm.cos(angle) - x),
        Math.abs(dm.sin(angle) - y), Math.abs(dm.atan2(y, x) - Math.atan2(y, x)));
    }
    expect(maxError).toBeLessThan(1e-15);
    for (const y of [0, -0, 1, -1, Infinity, -Infinity]) {
      for (const x of [0, -0, 1, -1, Infinity, -Infinity]) {
        expect(dm.atan2(y, x)).toBe(Math.atan2(y, x));
      }
    }
    expect(dm.hypot(3, 4)).toBe(5);
    expect(dm.hypot(1, 0)).toBe(1);
    expect(dm.hypot(1 + Number.EPSILON, 0)).toBeGreaterThan(1);
  });

  it('preserves signed zero, ties, large values and the integer bit operations', () => {
    for (const x of [-Infinity, -1e12, -1.5, -0.5, -0.001, -0, 0, 0.49999999999999994, 0.5,
      1.49999, 4.5, 4294967295.75, 1e12, Number.MAX_SAFE_INTEGER, Infinity, NaN]) {
      for (const key of ['abs', 'sign', 'round', 'floor', 'ceil', 'clz32'] as const) {
        expect(dm[key](x)).toBe(Math[key](x));
      }
      expect(dm.max(-0, x, 0)).toBe(Math.max(-0, x, 0));
      expect(dm.min(0, x, -0)).toBe(Math.min(0, x, -0));
      expect(dm.imul(x, 0x01000193)).toBe(Math.imul(x, 0x01000193));
    }
    for (let i = 0; i < 32; i++) expect(dm.clz32(1 << i)).toBe(31 - i);
  });

  it('keeps easing and wave multipliers accurate over the playable range', () => {
    for (const x of [0, 14 / 60, 0.25, 0.5, 1, 10, 746]) {
      expect(Math.abs(dm.decay(x) - Math.exp(-x))).toBeLessThan(1e-15);
    }
    for (const base of [1.032, 1.22]) {
      for (let i = 0; i <= 120; i++) expect(Math.abs(dm.powInt(base, i) / Math.pow(base, i) - 1)).toBeLessThan(2e-14);
    }
    expect(() => dm.powInt(2, 0.5)).toThrow();
  });

  it('lint rejects native math, dynamic access, aliases, wall clocks and exponentiation in sim', async () => {
    const lint = new ESLint();
    const issues = async (code: string) => {
      const [result] = await lint.lintText(code, { filePath: 'src/sim/probe.ts' });
      return result.messages.filter(m => m.ruleId === 'simulation/math');
    };
    expect(await issues('Math.sqrt(3 * 3 + 4 * 4)')).toHaveLength(0);
    for (const code of ['Math.random()', 'Math.cos(0)', 'Math.hypot(1,2)', 'Math.floor(3)',
      'Math.tan(1)', 'Math.pow(1,3)', 'Math.exp(1)', 'Math.log(2)', 'Math["sin"](1)',
      'const m = Math', 'const { atan2 } = Math', 'globalThis["Math"].random()', 'Date.now()',
      'performance.now()', 'x ** 2', 'x **= 2']) {
      expect((await issues(code)).length, code).toBeGreaterThan(0);
    }
  });
});
