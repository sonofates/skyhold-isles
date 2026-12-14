import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { challengesForLevel } from '../../src/data/challenges.ts';
import { CAMPAIGN_RATES, withCampaignTuning, withDifficulty } from '../../src/data/difficulty.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { isNeutralRun, NEUTRAL_RUN_MODIFIERS } from '../../src/data/runModifiers.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';
import { briefingStartGold2D, composeRunModifiers2D, resolveQueryRun2D } from '../../src/render2d/ui/modes2d.ts';
import { parseSimReplay, serializeSimReplay, SimReplayPlayer } from '../../src/sim/replay.ts';
import { SimWorld } from '../../src/sim/world.ts';

const island = (id: string) => LEVELS_2D.find(level => level.id === id)!;
const workshop = { treasury: 2, bastion: 1 };

function run(id: string, options = '') {
  const progress = createDefaultProgress(LEVELS_2D.length);
  progress.clears[LEVELS_2D.indexOf(island(id))] = 1;
  progress.workshop = workshop;
  return resolveQueryRun2D(new URLSearchParams(`level=${id}${options}`), progress, { nowMs: Date.UTC(2026, 11, 12, 12) });
}

describe('opening campaign balance', () => {
  it('keeps the starting purse and eases formations starting at wave five on i03', () => {
    const level = island('i03');
    const gold = briefingStartGold2D(level.startingGold, workshop, [], 'normal');
    const { modifiers } = run(level.id);
    expect(modifiers.formationHp).toEqual({ fromWave: 5, mul: 0.68 });
    expect(new SimWorld(level, new EventBus(), modifiers).gold).toBe(gold);
    expect(run(level.id, '&diff=easy').modifiers.formationHp).toBeUndefined();
    expect(run('i26', '&diff=easy').modifiers.formationHp).toEqual({ fromWave: 6, mul: 0.6 });
  });

  it('keeps global tuning, competitive modes and the rest of the campaign intact', () => {
    const lateOffsets: Record<string, number> = { i17: 11, i18: 10, i29: 13, i33: 13 };
    for (const [index, level] of LEVELS_2D.entries()) {
      const id = level.id;
      expect(run(id, '&diff=hard').modifiers).toEqual(composeRunModifiers2D(workshop, [], 'hard'));
      for (const difficulty of ['easy', 'normal'] as const) {
        const base = withDifficulty(NEUTRAL_RUN_MODIFIERS, difficulty);
        const mods = withCampaignTuning(base, id);
        if (index >= 19) {
          if (difficulty === 'normal' && ['i30', 'i35', 'i36'].includes(id)) {
            expect(mods.formationHp?.fromWave).toBe(level.waves.length);
          } else if (difficulty === 'normal' && lateOffsets[id]) {
            expect(mods.formationHp?.fromWave).toBe(lateOffsets[id]);
          } else if (difficulty === 'normal') {
            expect(mods).toEqual({ ...base, towerFireRateMul: CAMPAIGN_RATES });
          } else expect(mods).toBe(base);
        }
        if (!mods.formationHp) continue;
        expect(isNeutralRun(mods)).toBe(false);
        expect(mods.formationHp.fromWave).toBeGreaterThan(1);
        expect(mods.formationHp.fromWave).toBeLessThanOrEqual(level.waves.length);
        expect(run(id, '&diff=' + difficulty).modifiers.formationHp).toEqual(mods.formationHp);
      }
    }
    for (const id of ['i03', 'i11', 'i16', 'i30', 'i35', 'i36']) {
      const daily = run(id, '&daily=1');
      expect(daily.runConfig.daily).not.toBeNull();
      const challenge = challengesForLevel(island(id))[0];
      const custom = run(id, '&challenge=' + challenge);
      expect(custom.runConfig.challenges).toEqual([challenge]);
      for (const resolved of [daily, custom, run(id, '&endless=1')]) {
        expect(resolved.modifiers).toEqual({
          ...composeRunModifiers2D(workshop, resolved.runConfig.challenges), itemsDisabled: true,
        });
      }
    }
  });

  it('changes only the affected pre-finale packs in Normal Frostveil battles', () => {
    for (const id of ['i35', 'i36']) {
      const original = island(id);
      const before = JSON.stringify(original);
      const resolved = run(id);
      const waves = resolved.level!.waves;
      expect(waves).toHaveLength(original.waves.length);
      const adjusted = id === 'i35' ? [11, 12, 13] : [17];
      for (const [k, wave] of original.waves.entries()) {
        if (!adjusted.includes(k + 1)) {
          expect(waves[k]).toBe(wave);
          continue;
        }
        expect(waves[k]).toEqual({
          ...wave,
          clearBonus: wave.clearBonus + (id === 'i35' ? 150 : 0),
          groups: wave.groups.map(g => ({ ...g, hpScale: (g.hpScale ?? 1) * (id === 'i35' ? 0.78 : 0.55) })),
        });
      }
      expect(waves.at(-1)).toBe(original.waves.at(-1));
      expect(resolved.modifiers.formationHp).toEqual({ fromWave: waves.length, mul: 0.5 });
      for (const suffix of ['&diff=easy', '&diff=hard', '&endless=1', '&challenge=' + challengesForLevel(original)[0]]) {
        expect(run(id, suffix).level).toBe(original);
      }
      expect(JSON.stringify(original)).toBe(before);
    }
  });

  it('replays old and new runs with the recorded formation scale and no shared level edits', () => {
    const source = island('i11');
    const wave = { groups: [{ enemyType: 'grunt' as const, count: 1, spawnInterval: 1, startDelay: 0, hpScale: 2 }], clearBonus: 0 };
    const level = { ...source, waves: Array.from({ length: 12 }, () => wave) };
    const tuned = withCampaignTuning(NEUTRAL_RUN_MODIFIERS, level.id);
    expect(tuned.formationHp).toEqual({ fromWave: 12, mul: 0.82 });
    const sample = (mods: typeof tuned) => {
      const events = new EventBus();
      const world = new SimWorld(level, events, mods);
      world.setCommandRecording(true);
      const health: number[] = [];
      world.startNextWave();
      for (let i = 0; i < 60 * 600 && health.length < 12; i++) {
        world.fixedTick(BALANCE.fixedDt);
        if (world.enemyPool.getActiveCount() && world.waveSystem.currentWaveOneBased > health.length) {
          health.push(world.enemyPool.items[world.enemyPool.getActiveIndex(0)].maxHp);
        }
      }
      expect(health).toHaveLength(12);
      const replay = parseSimReplay(serializeSimReplay(world.exportReplay()))!;
      expect(replay.modifiers.formationHp).toEqual(mods.formationHp);
      const player = new SimReplayPlayer(level, replay);
      expect(player.runToEnd()).toMatchObject({ matchesHash: true, matchesOutcome: true });
      player.dispose();
      world.dispose();
      return health;
    };
    const before = sample(NEUTRAL_RUN_MODIFIERS);
    const after = sample(tuned);
    expect(after.slice(0, 11)).toEqual(before.slice(0, 11));
    expect(Math.abs(after[11] - before[11] * 0.82)).toBeLessThanOrEqual(1);
    expect(after[11]).toBeLessThan(before[11]);
    expect(wave.groups[0].hpScale).toBe(2);
  });
});
