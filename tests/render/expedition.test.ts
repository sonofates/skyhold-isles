import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import { AIR_GOLD, CHARTS, STOPS, abandon, choose, crossing, destinations, finishStop, launch,
  mergeExpeditions, readExpedition, ticket, voyageModifiers, type Expedition } from '../../src/data/expedition.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { storyPressureCount } from '../../src/data/levels/types.ts';
import { earnedSteamAchievementIds, syncAchievementsFromProgress } from '../../src/platform/achievements.ts';
import { createPlatformAdapter } from '../../src/platform/platform.ts';
import { mergeProgress } from '../../src/platform/saveCode.ts';
import { createDefaultProgress, migrateProgress } from '../../src/platform/storage.ts';

import { decodeSaveCode2D, encodeSaveCode2D, isCampaignComplete, remapProgress } from '../../src/render2d/ui/progress2d.ts';

const ids = LEVELS_2D.map(l => l.id);
const open = () => true;
const start = (id = 'a') => launch(undefined, id, open)!;
function won(e: Expedition, option = 0, stars = 3): Expedition {
  const dest = destinations(e.last);
  const id = dest[option] ?? dest[0];
  const selected = choose(e, id)!;
  return finishStop(selected, ticket(selected.last), id, stars)!;
}
function run(e: Expedition, count: number, branch = 0, stars = 3): Expedition {
  for (let i = 0; i < count; i++) e = won(e, branch, stars);
  return e;
}
function progress(expedition?: Expedition) {
  const p = createDefaultProgress(ids.length);
  p.clears[ids.indexOf('i45')] = 1;
  p.unlockedLevelIndex = ids.indexOf('i46');
  if (expedition) p.expedition = expedition;
  return p;
}

describe('Long Voyage', () => {
  it('only uses accessible stops, with two real air crossings per chart and a finale', () => {
    expect(launch(undefined, 'locked', id => id < 'i11')).toBeNull();
    expect(launch(undefined, 'skip', id => id !== 'i05')!.last.chart).toBe(1);
    const flyers = (id: string) => LEVELS_2D[ids.indexOf(id)].waves.flatMap(w => w.groups)
      .reduce((n, g) => n + (ENEMY_DEFS[g.enemyType].flying ? g.count : 0), 0);
    for (const chart of CHARTS) {
      expect(chart).toHaveLength(STOPS);
      expect(chart.flat().every(id => ids.includes(id) && ids.indexOf(id) <= ids.indexOf('i45'))).toBe(true);
      for (const i of [1, 3]) {
        const [safe, air] = chart[i];
        expect(flyers(air!)).toBeGreaterThan(flyers(safe));
      }
    }
  });

  it('three-stop pilot: identical first island, one extra Tesla on the shared third island, then no carry', () => {
    const one = won(start());
    const safe = won(one);
    const air = won(one, 1);
    expect(safe.last.route).toEqual(['i03', 'i12']);
    expect(air.last.route).toEqual(['i03', 'i05']);
    expect(crossing(one.last, 'i05').hp).toBeGreaterThan(crossing(one.last, 'i12').hp);
    const island = destinations(safe.last)[0];
    expect(destinations(air.last)[0]).toBe(island);
    const build = (e: Expedition, islandId: string, type: 'archer' | 'tesla') => {
      const world = new SimWorld(LEVELS_2D[ids.indexOf(islandId)], new EventBus(), voyageModifiers(e.last, islandId));
      const gold = world.gold;
      const purchases = [0, 1, 2, 3, 4].map(plot => !!world.placeTowerOnPlot(plot, type));
      return { gold, purchases };
    };
    expect(build(start('safe'), 'i03', 'archer')).toEqual(build(start('air'), 'i03', 'archer'));
    expect(build(safe, island, 'tesla')).toEqual({ gold: 385, purchases: [true, true, true, true, false] });
    expect(build(air, island, 'tesla')).toEqual({ gold: 485, purchases: [true, true, true, true, true] });
    const pilot = won(air);
    expect(crossing(pilot.last, 'i11').bonus).toBe(0);
    expect(crossing(won(pilot, 1).last, 'i31').bonus).toBe(AIR_GOLD);
    expect(earnedSteamAchievementIds(progress(pilot), LEVELS_2D)).not.toContain('EXP_FIRST_CLEAR');
  });

  it('migrates old progress, pins the destination across defeat and save codes, and rejects stale results', () => {
    expect(isCampaignComplete(progress())).toBe(true);
    expect(migrateProgress(progress(), ids.length).expedition).toBeUndefined();
    const one = won(start());
    const e = choose(one, 'i05')!;
    const code = decodeSaveCode2D(encodeSaveCode2D(progress(e)));
    expect(code.ok && code.progress.expedition).toEqual(e);
    expect(remapProgress(progress(e), ids, [...LEVELS_2D].reverse()).expedition).toEqual(e);
    expect(choose(e, 'i05')).toEqual(e);
    expect(choose(e, 'i12')).toBeNull();
    expect(finishStop(e, ticket(e.last), 'i05', 0)).toBeNull();
    const next = won(e);
    expect(next.last.route).toEqual(e.last.route);
    expect(ticket(next.last)).not.toBe(ticket(e.last));
    expect(ticket(readExpedition(e)!.last)).toBe(ticket(e.last));
    expect(finishStop(next, ticket(e.last), 'i05', 3)).toBeNull();
    const closed = abandon(e);
    expect(mergeExpeditions(e, closed)).toEqual(closed);
    expect(finishStop(closed, ticket(e.last), 'i05', 3)).toBeNull();
    expect(launch(closed, 'b', open)!.last.chart).not.toBe(e.last.chart);
  });

  it('keeps disjoint cloud attempts whole, unions completed routes and only improves a repeat score', () => {
    const old = run(start('a'), 2);
    const branch = run(start('b'), 2, 1, 1);
    const mixed = mergeExpeditions(old, branch);
    expect([old, branch]).toContainEqual(mixed);
    expect(mergeExpeditions(branch, old)).toEqual(mixed);
    const first = run(start(), STOPS, 0, 1);
    const replay = run(start('again'), STOPS, 0);
    const second = run(start('other'), STOPS, 1);
    const single = mergeProgress(progress(first), progress(replay), ids.length);
    expect(Object.values(single.expedition!.records)).toEqual([18]);
    expect(earnedSteamAchievementIds(single, LEVELS_2D)).toContain('EXP_FIRST_CLEAR');
    expect(earnedSteamAchievementIds(single, LEVELS_2D)).not.toContain('EXP_TWO_ROUTES');
    const both = mergeProgress(single, progress(second), ids.length);
    expect(earnedSteamAchievementIds(both, LEVELS_2D)).toContain('EXP_TWO_ROUTES');
    expect(mergeExpeditions(first, old)).toEqual(first);
    const next = launch(first, 'new', open)!;
    expect(mergeExpeditions(old, next)).toEqual(next);
    expect(mergeExpeditions(next, first)).toEqual(next);
  });

  it('does not grant progress for invalid or partial saved routes', () => {
    const e = start();
    for (const bad of [null, { ...e, version: 2 }, { ...e, last: { ...e.last, route: ['i54'] } },
      { ...e, last: { ...e.last, stars: [3] } }, { ...e, last: { ...e.last, chart: -1 } }]) {
      expect(readExpedition(bad)).toBeUndefined();
    }
    expect(readExpedition({ ...e, records: { 'i03.i05.i15': 9, 'i03.i05.i15.i11.i31.i36': 19 } })?.records).toEqual({});
  });

  it('recognizes each i09 badge pair separately and counts completed endless waves only', () => {
    const p = progress();
    const i = ids.indexOf('i09');
    const earned = () => earnedSteamAchievementIds(p, LEVELS_2D);
    p.bestStars[i] = 3;
    p.challengeClears[i] = ['silentSkies', 'championHost'];
    expect(earned()).not.toContain('EXP_I09_MASTERY');
    for (const other of ['silentSkies', 'championHost']) {
      p.challengeClears[i] = ['ironTide', other];
      expect(earned()).toContain('EXP_I09_MASTERY');
    }
    p.bestStars[i] = 2;
    expect(earned()).not.toContain('EXP_I09_MASTERY');
    p.bestEndlessWaves[i] = storyPressureCount(LEVELS_2D[i]) + 3;
    expect(earned()).not.toContain('ENDLESS_BRONZE_MEDAL');
    p.bestEndlessWaves[i]++;
    expect(earned()).toContain('ENDLESS_BRONZE_MEDAL');
  });

  it('reconciles an offline completion once on reconnect, including concurrent syncs', async () => {
    const p = progress(run(start(), STOPS));
    const sent: string[] = [];
    const web = createPlatformAdapter({ bridge: null });
    await syncAchievementsFromProgress(p, web, LEVELS_2D);
    const online = createPlatformAdapter({ bridge: {
      isSteam: true, cloudRead: async () => null, cloudWrite: async () => true,
      unlockAchievement: async id => { sent.push(id); return true; },
    } });
    const loaded = migrateProgress(JSON.parse(JSON.stringify(p)), ids.length);
    await Promise.all([1, 2].map(() => syncAchievementsFromProgress(loaded, online, LEVELS_2D)));
    expect(sent.filter(id => id.startsWith('EXP_'))).toEqual(['EXP_FIRST_CLEAR']);
  });
});
