import { describe, expect, it } from 'vitest';
import type { EnemyType } from '../../src/core/types.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { AIR_MIN, HALF_MIN_WAVES, RHYTHM_GAP, halfwayWave, rhythmCallout, rhythmPlan, waveFoeCount, type RhythmWave } from '../../src/render2d/fx/waveRhythm.ts';
import { calloutLines, waveCalloutFor } from '../../src/render2d/ui/waveBanner2d.ts';
import { setLocale } from '../../src/i18n/index.ts';

const flyer = (Object.keys(ENEMY_DEFS) as EnemyType[]).find((k) => ENEMY_DEFS[k].flying && !ENEMY_DEFS[k].isBoss)!;
const walker: EnemyType = 'grunt';

const w = (ground: number, air = 0, boss = false): RhythmWave => ({
  groups: [
    ...(ground > 0 ? [{ enemyType: walker, count: ground }] : []),
    ...(air > 0 ? [{ enemyType: flyer, count: air }] : []),
    ...(boss ? [{ enemyType: 'boss' as EnemyType, count: 1 }] : []),
  ],
});

describe('wave rhythm call-outs', () => {
  it('counts foes and flyers from the groups', () => {
    expect(waveFoeCount(w(10, 6))).toEqual({ total: 16, flyers: 6 });
    expect(waveFoeCount(undefined)).toEqual({ total: 0, flyers: 0 });
  });

  it('a sky wave after two ground waves is "air"; a small or mixed one is not', () => {
    const waves = [w(10), w(12), w(12), w(4, 10), w(12), w(14)];
    expect(rhythmCallout(waves, 3)).toEqual({ kind: 'air' });
    // Fewer than AIR_MIN flyers.
    expect(rhythmCallout([w(10), w(10), w(10), w(2, AIR_MIN - 1), w(10)], 3)).toBeNull();
    // Flyers under half of the wave.
    expect(rhythmCallout([w(10), w(10), w(10), w(12, 10), w(10)], 3)).toBeNull();
    // An air wave two waves before silences the next one.
    expect(rhythmCallout([w(10), w(2, 10), w(10), w(2, 10), w(10)], 3)).toBeNull();
  });

  it('the biggest wave yet by 1.5x (24+, from the fourth wave) is "horde"', () => {
    expect(rhythmCallout([w(10), w(14), w(16), w(30), w(12)], 3)).toEqual({ kind: 'horde' });
    expect(rhythmCallout([w(10), w(14), w(16), w(23), w(12)], 3)).toBeNull();
    expect(rhythmCallout([w(10), w(14), w(16), w(40), w(12)], 2)).toBeNull();
    // Too early: the third wave.
    expect(rhythmCallout([w(8), w(10), w(30), w(12), w(12)], 2)).toBeNull();
    // Small waves never count as a horde.
    expect(rhythmCallout([w(4), w(5), w(6), w(20), w(12)], 3)).toBeNull();
  });

  it('long islands mark the halfway wave with the waves left', () => {
    expect(halfwayWave(HALF_MIN_WAVES - 1)).toBe(-1);
    expect(halfwayWave(20)).toBe(10);
    const waves = Array.from({ length: 20 }, () => w(12));
    expect(rhythmCallout(waves, 10)).toEqual({ kind: 'half', left: 10 });
    expect(rhythmCallout(waves, 9)).toBeNull();
  });

  it('never the first, final or a boss wave; plans keep a quiet wave after a beat or a boss', () => {
    const waves = [w(2, 10), w(10), w(10), w(30, 0, true), w(2, 12), w(10), w(10), w(50)];
    expect(rhythmCallout(waves, 0)).toBeNull();
    expect(rhythmCallout(waves, 7)).toBeNull();
    expect(rhythmCallout(waves, 3)).toBeNull();
    // Wave 5 would be "air" on its own but follows the boss wave.
    expect(rhythmCallout(waves, 4)).toEqual({ kind: 'air' });
    expect(rhythmPlan(waves)[4]).toBeNull();
    const plan = rhythmPlan([w(10), w(10), w(10), w(30), w(60), w(12), w(12)]);
    expect(plan[3]).toEqual({ kind: 'horde' });
    expect(plan[4]).toBeNull();
  });

  it('a long island full of sky waves still gets one beat every RHYTHM_GAP waves at most', () => {
    // Every other wave a sky wave, ever bigger: each would call out on its own.
    const waves = Array.from({ length: 22 }, (_, i) => (i % 3 === 1 ? w(2, 8 + i) : w(10 + 2 * i)));
    const plan = rhythmPlan(waves);
    const beats = plan.flatMap((c, i) => (c ? [i] : []));
    expect(beats.length).toBeGreaterThan(2);
    for (let k = 1; k < beats.length; k++) expect(beats[k] - beats[k - 1]).toBeGreaterThanOrEqual(RHYTHM_GAP);
  });

  it('stays rare on the shipped campaign: one beat per RHYTHM_GAP waves at most, none on wave 1 / last', () => {
    for (const l of LEVELS_2D) {
      const plan = rhythmPlan(l.waves);
      expect(plan.length).toBe(l.waves.length);
      expect(plan.filter(Boolean).length, l.id).toBeLessThanOrEqual(Math.ceil(l.waves.length / RHYTHM_GAP));
      expect(plan[0], l.id).toBeNull();
      expect(plan[plan.length - 1], l.id).toBeNull();
      let last = -RHYTHM_GAP;
      plan.forEach((c, i) => {
        if (!c) return;
        expect(i - last, `${l.id} wave ${i + 1}`).toBeGreaterThanOrEqual(RHYTHM_GAP);
        last = i;
      });
    }
  });

  it('the banner: boss / final first, then the rhythm beat; none in Endless; EN + TR lines', () => {
    setLocale('en');
    const waves = Array.from({ length: 14 }, () => w(12));
    expect(waveCalloutFor(waves, ['grunt'], 7, false)).toEqual({ kind: 'half', left: 7 });
    expect(waveCalloutFor(waves, ['grunt'], 7, true)).toBeNull();
    expect(waveCalloutFor(waves, ['grunt', 'boss'], 7, false)?.kind).toBe('boss');
    expect(waveCalloutFor(waves, ['grunt'], 13, false)?.kind).toBe('final');
    expect(calloutLines({ kind: 'half', left: 7 })).toEqual({ head: 'Halfway there!', sub: '7 waves left to hold' });
    expect(calloutLines({ kind: 'air' }).head).toBe('Flyers overhead!');
    setLocale('tr');
    expect(calloutLines({ kind: 'horde' }).head).toBe('Büyük bir akın geliyor!');
    expect(calloutLines({ kind: 'half', left: 3 }).sub).toBe('Savunulacak 3 dalga kaldı');
    setLocale('en');
  });
});
