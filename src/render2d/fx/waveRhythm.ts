/**
 * Wave rhythm call-outs (pure, no Pixi / DOM): the waves between the boss and the final one get a
 * small call-out when they break the pattern, so a long campaign reads as a story with beats
 * instead of one wave after another. waveBanner2d.ts draws them (calmer than the boss / final
 * call-outs); battle2d.ts asks for one when a wave marches and a boss / final call-out does not
 * already claim it.
 *
 *  - `air`   — a sky wave: flyers are at least half of it (and at least 6), after two waves that
 *              were not. Actionable: it is the wave where the skyward towers matter.
 *  - `horde` — the biggest wave yet by a margin: at least 1.5x every wave before it, at least 24
 *              foes, from the fourth wave on.
 *  - `half`  — the halfway wave of a long island (12+ story waves): "N waves left to hold".
 *
 * Only one per wave (air > horde > half); never on Endless waves, the first wave (its own
 * wave-start beat already plays), boss waves or the final wave (those have their own call-outs);
 * never right after a boss wave, and at least RHYTHM_GAP waves apart (`rhythmPlan`).
 * Counts are the wave data's group counts (Cloud Hauler cargo comes on top; it is a flyer wave's
 * passenger, so the share is a little low there — the rule stays conservative).
 */
import type { EnemyType } from '../../core/types.ts';
import { ENEMY_DEFS } from '../../data/enemies.ts';

export interface RhythmWaveGroup {
  readonly enemyType: EnemyType;
  readonly count: number;
}

export interface RhythmWave {
  readonly groups: readonly RhythmWaveGroup[];
}

export type RhythmCallout = { readonly kind: 'air' } | { readonly kind: 'horde' } | { readonly kind: 'half'; readonly left: number } | null;

/** Flyers must be at least this share of a wave (and at least AIR_MIN of them) for `air`. */
export const AIR_SHARE = 0.5;
export const AIR_MIN = 6;
/** An air call-out needs this many non-air waves right before it. */
export const AIR_GAP = 2;
/** A wave this many times the largest wave before it (and HORDE_MIN+, from HORDE_FROM on) is `horde`. */
export const HORDE_RATIO = 1.5;
export const HORDE_MIN = 24;
export const HORDE_FROM = 3;
/** Rhythm call-outs are at least this many waves apart (3 = two quiet waves between). */
export const RHYTHM_GAP = 3;
/** Islands with at least this many story waves mark their halfway wave. */
export const HALF_MIN_WAVES = 12;

export interface WaveFoeCount {
  readonly total: number;
  readonly flyers: number;
}

export function waveFoeCount(w: RhythmWave | undefined): WaveFoeCount {
  let total = 0;
  let flyers = 0;
  if (!w) return { total, flyers };
  for (const g of w.groups) {
    const n = Math.max(0, g.count | 0);
    total += n;
    if (ENEMY_DEFS[g.enemyType]?.flying === true) flyers += n;
  }
  return { total, flyers };
}

function isAirWave(c: WaveFoeCount): boolean {
  return c.flyers >= AIR_MIN && c.flyers >= c.total * AIR_SHARE;
}

/** The halfway wave (0-based) of an island with `storyWaves` waves, or -1 when it has none. */
export function halfwayWave(storyWaves: number): number {
  return storyWaves >= HALF_MIN_WAVES ? Math.floor(storyWaves / 2) : -1;
}

function isBossWave(w: RhythmWave | undefined): boolean {
  return !!w && w.groups.some((g) => g.enemyType === 'boss' || ENEMY_DEFS[g.enemyType]?.isBoss === true);
}

/** The call-out wave `waveIndex` (0-based) would get on its own, before the quiet-wave rule. */
export function rhythmCallout(waves: readonly RhythmWave[], waveIndex: number): RhythmCallout {
  const story = waves.length;
  if (waveIndex <= 0 || waveIndex >= story - 1 || isBossWave(waves[waveIndex])) return null;
  const here = waveFoeCount(waves[waveIndex]);
  if (here.total <= 0) return null;
  if (isAirWave(here)) {
    let airBefore = false;
    for (let i = Math.max(0, waveIndex - AIR_GAP); i < waveIndex; i++) airBefore ||= isAirWave(waveFoeCount(waves[i]));
    if (!airBefore) return { kind: 'air' };
  }
  if (waveIndex >= HORDE_FROM && here.total >= HORDE_MIN) {
    let before = 0;
    for (let i = 0; i < waveIndex; i++) before = Math.max(before, waveFoeCount(waves[i]).total);
    if (before > 0 && here.total >= before * HORDE_RATIO) return { kind: 'horde' };
  }
  if (waveIndex === halfwayWave(story)) return { kind: 'half', left: story - waveIndex };
  return null;
}

/**
 * The whole island's rhythm call-outs, one entry per story wave (null = none). A beat needs room:
 * never right after a boss wave, and at least RHYTHM_GAP waves after the previous rhythm call-out
 * (so a long island with many sky waves still gets at most one beat every RHYTHM_GAP waves).
 */
export function rhythmPlan(waves: readonly RhythmWave[]): RhythmCallout[] {
  const out: RhythmCallout[] = [];
  let lastBeat = -Infinity;
  let bossBefore = false;
  for (let i = 0; i < waves.length; i++) {
    const c: RhythmCallout = bossBefore || i - lastBeat < RHYTHM_GAP ? null : rhythmCallout(waves, i);
    out.push(c);
    if (c) lastBeat = i;
    bossBefore = isBossWave(waves[i]);
  }
  return out;
}
