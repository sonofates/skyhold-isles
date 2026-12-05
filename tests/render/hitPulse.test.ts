import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_FEEL_PREFS, setFeelPrefs } from '../../src/render2d/fx/feelPrefs.ts';
import { HIT_FLASH_SEC, HIT_PULSE_SHORT, HIT_PULSE_WIDE, hitPulseK, hitPulseX, hitPulseY } from '../../src/render2d/fx/hitPulse.ts';
import { BALANCE } from '../../src/data/balance.ts';

afterEach(() => setFeelPrefs(DEFAULT_FEEL_PREFS));

describe('hit pulse (fx/hitPulse.ts)', () => {
  it('peaks on the hit and eases out over the flash window', () => {
    expect(hitPulseK(HIT_FLASH_SEC)).toBe(1);
    expect(hitPulseK(HIT_FLASH_SEC / 2)).toBeCloseTo(0.25, 5);
    expect(hitPulseK(0)).toBe(0);
    expect(hitPulseK(-1)).toBe(0);
    expect(hitPulseK(Number.NaN)).toBe(0);
    // Never past the peak, whatever the timer says.
    expect(hitPulseK(1)).toBe(1);
    let prev = 2;
    for (let t = HIT_FLASH_SEC; t > 0; t -= BALANCE.fixedDt) {
      const k = hitPulseK(t);
      expect(k).toBeLessThan(prev);
      prev = k;
    }
  });

  it('squashes wider and shorter by a few percent at most; bosses half', () => {
    expect(hitPulseX(1)).toBeCloseTo(1 + HIT_PULSE_WIDE, 6);
    expect(hitPulseY(1)).toBeCloseTo(1 - HIT_PULSE_SHORT, 6);
    expect(hitPulseX(0)).toBe(1);
    expect(hitPulseY(0)).toBe(1);
    expect(HIT_PULSE_WIDE).toBeLessThanOrEqual(0.08);
    expect(HIT_PULSE_SHORT).toBeLessThanOrEqual(0.08);
    expect(hitPulseK(HIT_FLASH_SEC, true)).toBe(0.5);
  });

  it('none with Reduced motion', () => {
    setFeelPrefs({ reducedMotion: true });
    expect(hitPulseK(HIT_FLASH_SEC)).toBe(0);
    setFeelPrefs({ reducedMotion: false });
    expect(hitPulseK(HIT_FLASH_SEC)).toBe(1);
  });

  it('matches the sim hit-flash length', async () => {
    const src = await import('node:fs').then((fs) => fs.readFileSync('src/sim/enemySystem.ts', 'utf8'));
    expect(src).toContain(`hitFlashTimer = ${HIT_FLASH_SEC}`);
  });
});
