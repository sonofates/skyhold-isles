import { afterEach, describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { computeMeteorDamage } from '../../src/data/abilities.ts';
import { ELITE_MODIFIERS, ENEMY_DEFS } from '../../src/data/enemies.ts';
import type { WaveDef } from '../../src/data/levels/types.ts';
import { I01 } from '../../src/data/levels2d/i01.ts';
import { I38 } from '../../src/data/levels2d/i38.ts';
import { I31 } from '../../src/data/levels2d/i31.ts';
import { CAMPAIGN_RHYTHMS, withCampaignRhythm } from '../../src/data/levels2d/campaignRhythm.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { arrangeWaveRhythm, compositionSignature } from '../../src/data/levels2d/waveRhythm.ts';
import { WaveSystem, buildEndlessWaveDef, buildWaveSpawnQueue } from '../../src/sim/waveSystem.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { ITEMS } from '../../src/data/market.ts';
import { islandWaveTitle } from '../../src/i18n/data.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { meteorDamageNow } from '../../src/render2d/ui/abilities2d.ts';

afterEach(() => setLocale('en'));

const waves = arrangeWaveRhythm(I01.waves, CAMPAIGN_RHYTHMS.i01);
const level = { ...I01, waves };
const bounty = (ws: readonly WaveDef[]) => ws.reduce((n, w) => n + w.clearBonus + w.groups.reduce((m, g) =>
  m + g.count * (g.elite ? Math.round(ENEMY_DEFS[g.enemyType].reward * ELITE_MODIFIERS.rewardMul) : ENEMY_DEFS[g.enemyType].reward), 0), 0);

describe('campaign rhythm', () => {
  it('avoids identical half-waves and rejects duplicate protected introductions', () => {
    const source: WaveDef[] = [1, 2, 8, 9].map(count => ({
      clearBonus: 24, groups: [{ enemyType: 'grunt', count, startDelay: 0, spawnInterval: 1 }],
    }));
    const plan = { count: 5, featured: 'grunt' as const, beats: ['breather'] as const };
    const arranged = arrangeWaveRhythm(source, plan);
    expect(arranged.map(w => w.groups[0].count)).toEqual([1, 2, 5, 3, 9]);
    expect(() => arrangeWaveRhythm([source[0], source[0], ...source.slice(2)], plan)).toThrow('distinct preview compositions');
  });

  it('supports authored middle anchors without splitting the neighbouring frost encounter', () => {
    const plan = { ...CAMPAIGN_RHYTHMS.i31, anchors: [3, 8] };
    const arranged = arrangeWaveRhythm(I31.waves, plan);
    const captain = arranged.find(w => w.rhythm?.kind === 'captain')!;
    expect(captain.rhythm?.pressureIndex).toBe(3);
    expect(captain.groups[0]).toMatchObject({ enemyType: 'sledguard', count: 1, elite: true });
    expect(arranged.find(w => w.rhythm?.sourceIndex === 4)?.groups).toEqual(I31.waves[4].groups);
    expect(() => arrangeWaveRhythm(I31.waves, { ...plan, anchors: [1, 8] })).toThrow('Rhythm anchors');
    expect(() => arrangeWaveRhythm(I31.waves, { ...plan, anchors: [3] })).toThrow('Rhythm anchors');
  });

  it('redistributes encounters deterministically without mutating source or inflating income', () => {
    const before = JSON.stringify(I01.waves);
    expect(arrangeWaveRhythm(I01.waves, CAMPAIGN_RHYTHMS.i01)).toEqual(waves);
    expect(JSON.stringify(I01.waves)).toBe(before);
    expect(waves).toHaveLength(12);
    expect(bounty(waves)).toBe(bounty(I01.waves));
    expect(waves[0].groups).toEqual(I01.waves[0].groups);
    expect(waves[1].groups).toEqual(I01.waves[1].groups);
    expect(waves.at(-1)?.groups).toEqual(I01.waves.at(-1)?.groups);
    for (let i = 1; i < waves.length; i++) expect(compositionSignature(waves[i])).not.toBe(compositionSignature(waves[i - 1]));
  });

  it('rejects an unfunded promotion without partially mutating the source', () => {
    const source: WaveDef[] = Array.from({ length: 5 }, () => ({
      clearBonus: 0,
      groups: [
        { enemyType: 'grunt', count: 8, spawnInterval: 1, startDelay: 0 },
        { enemyType: 'brute', count: 4, spawnInterval: 1, startDelay: 1 },
      ],
    }));
    const before = JSON.stringify(source);
    expect(() => arrangeWaveRhythm(source, { count: 7, featured: 'brute', beats: ['breather', 'captain'] }))
      .toThrow('No captain formation');
    expect(JSON.stringify(source)).toBe(before);
  });

  it('keeps original HP pressure, including Endless entry, despite the extra wave numbers', () => {
    const old = new WaveSystem(I01, new EventBus());
    const next = new WaveSystem(level, new EventBus());
    for (const [i, w] of waves.entries()) {
      old.currentWaveIndex = w.rhythm!.pressureIndex;
      next.currentWaveIndex = i;
      expect(next.getCurrentWaveHpScale()).toBe(old.getCurrentWaveHpScale());
      expect(next.currentCombatWaveOneBased).toBe(old.currentWaveOneBased);
      expect(buildWaveSpawnQueue(level, i)).toHaveLength(w.groups.reduce((n, g) => n + g.count, 0));
    }
    old.enterEndlessMode();
    next.enterEndlessMode();
    old.startNextWave(() => {});
    next.startNextWave(() => {});
    expect(next.getCurrentWaveHpScale()).toBe(old.getCurrentWaveHpScale());
    expect(next.currentCombatWaveOneBased).toBe(old.currentWaveOneBased);
    for (let offset = 0; offset < 12; offset++) {
      expect(buildEndlessWaveDef(waves.length + offset, level))
        .toEqual(buildEndlessWaveDef(I01.waves.length + offset, I01));
    }
  });

  it('awards the old clear XP budget across overlapping early calls and previews the extra beat', () => {
    const tiny = waves.map(w => ({ ...w, groups: [{ enemyType: 'grunt' as const, count: 1, spawnInterval: 1, startDelay: 0 }] }));
    const system = new WaveSystem({ ...level, waves: tiny }, new EventBus());
    let xpCredits = 0;
    let bonuses = 0;
    for (const w of tiny) {
      expect(system.getNextWavePreview()?.rhythm).toBe(w.rhythm?.kind);
      expect(system.startNextWave(() => {})).toBe(true);
      system.update(1, () => 1, () => {}, () => {}, () => {});
    }
    system.checkCompletion(() => 0, (gold, credits = 0) => { bonuses += gold; xpCredits += credits; }, () => {});
    expect(system.state).toBe('finished');
    expect(xpCredits).toBe(I01.waves.length);
    expect(bonuses).toBe(tiny.reduce((n, w) => n + w.clearBonus, 0));
  });

  it('leaves a legacy level preview and clear credits unchanged', () => {
    const system = new WaveSystem(I01, new EventBus());
    expect(system.getNextWavePreview()).not.toHaveProperty('rhythm');
    const credits: number[] = [];
    system.startNextWave(() => {});
    system.update(100, () => 0, () => {}, (_gold, count) => credits.push(count!), () => {});
    expect(credits).toEqual([1]);
  });

  it('does not inflate early-call income and resumes the ordinary Endless bonus', () => {
    const before = new WaveSystem(I01, new EventBus());
    const after = new WaveSystem(level, new EventBus());
    before.state = after.state = 'clearing';
    const oldTotal = (I01.waves.length - 1) * before.getEarlyCallBonus();
    const newTotal = (waves.length - 1) * after.getEarlyCallBonus();
    expect(Math.abs(oldTotal - newTotal)).toBeLessThanOrEqual(waves.length / 2);
    after.currentWaveIndex = waves.length - 1;
    after.endlessMode = true;
    expect(after.getEarlyCallBonus()).toBe(before.getEarlyCallBonus());
  });

  it('grants no extra clear XP for an isolated zero-bonus beat', () => {
    const w = { ...waves.find(w => w.rhythm?.extra)!, clearBonus: 0 };
    const system = new WaveSystem({ ...level, waves: [w] }, new EventBus());
    const credits: number[] = [];
    system.startNextWave(() => {});
    system.update(100, () => 0, () => {}, () => {}, () => {}, count => credits.push(count));
    expect(credits).toEqual([0]);
  });

  it('grants zero credits for a between-wave beat and one for the following authored wave', () => {
    const extra = { ...waves.find(w => w.rhythm?.extra)!, clearBonus: 0 };
    const system = new WaveSystem({ ...level, waves: [extra, { ...waves[0], clearBonus: 0 }] }, new EventBus());
    const credits: number[] = [];
    system.startNextWave(() => {});
    system.update(100, () => 0, () => {}, () => {}, () => {}, count => credits.push(count));
    expect(system.state).toBe('betweenWaves');
    expect(credits).toEqual([0]);
    system.startNextWave(() => {});
    system.update(100, () => 0, () => {}, () => {}, () => {}, count => credits.push(count));
    expect(credits).toEqual([0, 1]);
  });

  it('keeps authored translations after insertions and localizes the real resupply bonus', () => {
    const compiled = withCampaignRhythm(I38);
    for (const locale of ['en', 'tr'] as const) {
      setLocale(locale);
      compiled.waves.forEach((w, i) => {
        if (w.rhythm?.sourceIndex !== undefined) {
          expect(islandWaveTitle(compiled, i)).toBe(islandWaveTitle(I38, w.rhythm.sourceIndex));
        }
      });
      const at = compiled.waves.findIndex(w => w.rhythm?.kind === 'breather');
      expect(islandWaveTitle(compiled, at)).toBe(locale === 'en'
        ? `Resupply · +${compiled.waves[at].clearBonus} gold`
        : `İkmal · +${compiled.waves[at].clearBonus} altın`);
    }
  });

  it('uses pressure for live Meteor, its tooltip, Ember Pot and Sky Purse', () => {
    const index = waves.findIndex((w, i) => w.rhythm?.sourceIndex !== undefined && i > w.rhythm.sourceIndex);
    const pressure = waves[index].rhythm!.pressureIndex + 1;
    expect(pressure).toBeLessThan(index + 1);
    const world = new SimWorld(level, new EventBus(), { itemBelt: { emberPot: 1 } });
    world.debugSkipToWave(index + 1);
    expect(world.castMeteor(0, 0)).toBe(true);
    expect(world.abilitySystem.getPendingMeteors()[0].damage).toBe(computeMeteorDamage(pressure));
    expect(meteorDamageNow(world)).toBe(computeMeteorDamage(pressure));
    const enemy = world.enemySystem.spawnEnemy('grunt', 100)!;
    const hp = enemy.hp;
    expect(world.useItem('emberPot', enemy.x, enemy.z)).toBe(true);
    expect(hp - enemy.hp).toBe(Math.round(computeMeteorDamage(pressure) * ITEMS.emberPot.meteorFraction));
    const purse = new SimWorld(level, new EventBus(), { itemBelt: { skyPurse: 1 } });
    purse.debugSkipToWave(index + 1);
    const gold = purse.gold;
    expect(purse.useItem('skyPurse')).toBe(true);
    expect(purse.gold - gold).toBe(Math.round(level.startingGold * ITEMS.skyPurse.startingGoldFraction + pressure * ITEMS.skyPurse.goldPerWave));
  });

  it.each(LEVELS_2D.filter(l => l.id !== 'l1c'))('$id has readable distinct beats and retains its featured foe', source => {
    const compiled = withCampaignRhythm(source);
    const plan = CAMPAIGN_RHYTHMS[source.id];
    if (!plan) return; // Future chapters opt in explicitly.
    expect(compiled.waves).toHaveLength(plan.count);
    expect(withCampaignRhythm(compiled)).toBe(compiled);
    expect(compiled.waves.some(w => w.groups.some(g => g.enemyType === plan.featured))).toBe(true);
    for (const [i, w] of compiled.waves.entries()) {
      expect(w.clearBonus).toBeGreaterThanOrEqual(0);
      expect(w.groups.every(g => g.count > 0 && Number.isInteger(g.count))).toBe(true);
      if (i) expect(compositionSignature(w)).not.toBe(compositionSignature(compiled.waves[i - 1]));
    }
    for (const kind of ['breather', 'captain'] as const) {
      expect(compiled.waves.filter(w => w.rhythm?.kind === kind)).toHaveLength(plan.beats.filter(beat => beat === kind).length);
    }
    expect(compiled.waves.at(-1)?.rhythm?.kind).toBe('finale');
  });
});
