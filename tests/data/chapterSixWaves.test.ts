import { afterEach, describe, expect, it } from 'vitest';
import { CHAPTER6_ISLANDS } from '../../src/data/levels2d/chapter6.ts';
import { CAMPAIGN_RHYTHMS } from '../../src/data/levels2d/campaignRhythm.ts';
import { getLevelById, LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { compositionSignature } from '../../src/data/levels2d/waveRhythm.ts';
import type { LevelDef } from '../../src/data/levels/types.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import { DATA_TR } from '../../src/i18n/dataTr.ts';
import { islandWaveTitle } from '../../src/i18n/data.ts';
import { setLocale } from '../../src/i18n/index.ts';

afterEach(() => setLocale('en'));

// [sky6-ch6bal] Chapter 6 waves: the new foes enter where docs/sky6/sky6-foes.md §4 asks, the
// rhythm layer stretches 18 → 22 waves, and the Dune Wyrm closes the chapter.
const compiled = (id: string): LevelDef => getLevelById(id)!;
const NEW_FOES = ['mirage', 'glasswing', 'dune_wyrm'] as const;
const firstWave = (level: LevelDef, type: string) => level.waves.findIndex(w => w.groups.some(g => g.enemyType === type));
const before = (id: string) => LEVELS_2D.slice(0, LEVELS_2D.findIndex(l => l.id === id));

describe('Sunspire waves', () => {
  it('introduces the Mirage Dancer on i47 wave 4: two dancers behind a grunt file', () => {
    for (const l of before('i47')) expect(firstWave(l, 'mirage')).toBe(-1);
    const i47 = compiled('i47');
    expect(firstWave(i47, 'mirage')).toBe(3);
    const intro = i47.waves[3].groups;
    const dancers = intro.find(g => g.enemyType === 'mirage')!;
    expect(dancers).toMatchObject({ count: 2 });
    expect(dancers.spawnInterval).toBeGreaterThanOrEqual(2.5);
    expect(intro.some(g => g.enemyType === 'grunt' && g.startDelay < dancers.startDelay && g.lane === dancers.lane)).toBe(true);
    // Later dancers come in pairs and trios, never a hound pack's worth.
    for (const l of CHAPTER6_ISLANDS.map(i => compiled(i.id))) {
      for (const w of l.waves) {
        const n = w.groups.filter(g => g.enemyType === 'mirage').reduce((s, g) => s + g.count, 0);
        expect(n).toBeLessThanOrEqual(4);
      }
    }
  });

  it('introduces the Glasswing on i50 wave 5 as a flight of four, later flights stay at four to seven', () => {
    for (const l of before('i50')) expect(firstWave(l, 'glasswing')).toBe(-1);
    const i50 = compiled('i50');
    expect(firstWave(i50, 'glasswing')).toBe(4);
    expect(i50.waves[4].groups.find(g => g.enemyType === 'glasswing')).toMatchObject({ count: 4, spawnInterval: 0.8 });
    for (const l of CHAPTER6_ISLANDS.map(i => compiled(i.id))) {
      for (const w of l.waves) {
        const n = w.groups.filter(g => g.enemyType === 'glasswing').reduce((s, g) => s + g.count, 0);
        expect(n).toBeLessThanOrEqual(7);
      }
    }
  });

  it('ends the chapter on the Dune Wyrm: once, main road, glass escort, defeat on leak', () => {
    for (const l of LEVELS_2D.filter(x => x.id !== 'i54')) expect(firstWave(l, 'dune_wyrm')).toBe(-1);
    const i54 = compiled('i54');
    expect(i54.defeatOnStoryLeak).toEqual(['dune_wyrm']);
    const wyrmWaves = i54.waves.filter(w => w.groups.some(g => g.enemyType === 'dune_wyrm'));
    expect(wyrmWaves).toEqual([i54.waves.at(-1)]);
    const groups = i54.waves.at(-1)!.groups;
    const wyrm = groups.filter(g => g.enemyType === 'dune_wyrm');
    expect(wyrm).toMatchObject([{ count: 1, lane: 0 }]);
    // The escort takes off after the wyrm and catches up with it on the main road.
    expect(groups.some(g => g.enemyType === 'glasswing' && g.startDelay > wyrm[0].startDelay)).toBe(true);
  });

  it('gives every island its own featured foe and a rising 18–22 wave rhythm with distinct neighbours', () => {
    const featured = CHAPTER6_ISLANDS.map(l => CAMPAIGN_RHYTHMS[l.id]?.featured);
    expect(new Set(featured).size).toBe(CHAPTER6_ISLANDS.length);
    const counts = CHAPTER6_ISLANDS.map(l => compiled(l.id).waves.length);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(counts[0]).toBe(18);
    expect(counts.at(-1)).toBe(22);
    for (const { id } of CHAPTER6_ISLANDS) {
      const l = compiled(id);
      const kinds = new Set(l.waves.map(w => w.rhythm?.kind));
      for (const kind of ['breather', 'captain', 'elite', 'finale'] as const) expect(kinds.has(kind), `${id} ${kind}`).toBe(true);
      expect(kinds.has('rush') || kinds.has('air'), id).toBe(true);
      for (let i = 1; i < l.waves.length; i++) {
        expect(compositionSignature(l.waves[i])).not.toBe(compositionSignature(l.waves[i - 1]));
      }
    }
    // Every island after the first fields at least one new Sunspire foe.
    for (const { id } of CHAPTER6_ISLANDS.slice(1)) {
      expect(compiled(id).waves.some(w => w.groups.some(g => (NEW_FOES as readonly string[]).includes(g.enemyType))), id).toBe(true);
    }
  });

  it('titles every authored wave in English and Turkish', () => {
    for (const raw of CHAPTER6_ISLANDS) {
      const tr = DATA_TR.islands[raw.id];
      expect(tr.waves).toHaveLength(raw.waves.length);
      expect(new Set(tr.waves).size).toBe(raw.waves.length);
      expect(new Set(raw.waves.map(w => w.name)).size).toBe(raw.waves.length);
      const l = compiled(raw.id);
      setLocale('tr');
      l.waves.forEach((w, i) => {
        if (w.rhythm?.sourceIndex !== undefined) expect(islandWaveTitle(l, i)).toBe(tr.waves![w.rhythm.sourceIndex]);
      });
      setLocale('en');
    }
  });

  it('keeps every group on a real road and every foe registered', () => {
    for (const { id } of CHAPTER6_ISLANDS) {
      const l = compiled(id);
      for (const w of l.waves) {
        for (const g of w.groups) {
          expect(ENEMY_DEFS[g.enemyType]).toBeDefined();
          expect(g.lane ?? 0).toBeLessThan(l.layout2d!.paths.length);
        }
      }
    }
  });
});
