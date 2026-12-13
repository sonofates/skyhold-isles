import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { combineRunModifiers } from '../../src/data/runModifiers.ts';
import { battleHash, battleState } from '../../src/sim/battleState.ts';
import { captureRescue, restoreRescue } from '../../src/sim/rescue.ts';
import { SimWorld, SimReplayPlayer, computeSimStateHash } from '../../src/sim/world.ts';
import { runFingerprint, sameFingerprint } from '../../src/render2d/ui/replay2d.ts';

const level = getLevelById('i04')!;
const setup = {
  heroId: 'wren', seed: 911, heroLevel: 12, itemBelt: { skyPurse: 1 },
  modifiers: combineRunModifiers({ startGoldBonus: 5000 }),
} as const;
const revision = 'test-1';

function advance(w: SimWorld, n: number) {
  for (let i = 0; i < n; i++) w.fixedTick(BALANCE.fixedDt);
}

describe('rescue handoff', () => {
  it('continues a live battle without a command prefix, sharing squad and tier identity', () => {
    const w = new SimWorld(level, new EventBus(), { ...setup, recordCommands: true });
    expect(w.placeTowerOnPlot(0, 'barracks')).toBeTruthy();
    expect(w.startNextWave()).toBe(true);
    advance(w, 210);
    expect(w.enemyPool.getActiveCount()).toBeGreaterThan(0);
    const snapshot = JSON.parse(JSON.stringify(captureRescue(w, revision)));
    const restored = restoreRescue(level, setup, revision, snapshot);
    expect(restored.getRecordedCommands()).toHaveLength(0);
    expect(restored.tick).toBe(210);
    expect(restored.soldierSystem.barracks[0].squad[0]).toBe(restored.soldierSystem.soldiers[0]);
    expect(battleState(restored) === battleState(w)).toBe(true);
    for (const world of [restored, w]) {
      expect(world.placeTowerOnPlot(1, 'barracks')).toBeTruthy();
      expect(world.soldierSystem.barracks[1].stats).toBe(world.soldierSystem.barracks[0].stats);
      advance(world, 600);
    }
    expect(restored.getRecordedCommands()[0]).toMatchObject({ tick: 210, seq: 0 });
    expect(battleState(restored) === battleState(w)).toBe(true);
    restored.dispose();
    w.dispose();
  });

  it('rejects damaged data, wrong versions, wrong seed and a forged tick', () => {
    const w = new SimWorld(level, new EventBus(), setup);
    const snapshot = captureRescue(w, revision);
    for (const change of [{ stateHash: '' }, { state: snapshot.state + ' ' }, { revision: 'old' }, { tick: 5 }]) {
      expect(() => restoreRescue(level, setup, revision, { ...snapshot, ...change })).toThrow();
    }
    expect(() => restoreRescue(level, { ...setup, seed: 1 }, revision, snapshot)).toThrow();
    w.dispose();
  });

  it('hashes even one bit of a heading and fails closed on missing hashes', () => {
    const w = new SimWorld(level, new EventBus(), setup);
    w.hero!.yaw = 0;
    const positive = battleHash(battleState(w));
    w.hero!.yaw = -0;
    expect(battleHash(battleState(w))).not.toBe(positive);
    w.outcome = 'lost';
    const hash = computeSimStateHash(w);
    const end = runFingerprint(w, w.tick);
    expect(end.stateHash).toBe(hash);
    w.hero!.yaw = Number.MIN_VALUE;
    expect(sameFingerprint(end, runFingerprint(w, w.tick))).toBe(false);
    expect(() => captureRescue(w, revision)).toThrow();
    const replay = w.exportReplay();
    const player = new SimReplayPlayer(level, { ...replay, summary: { ...replay.summary, stateHash: '' } });
    expect(player.verifyState().matchesHash).toBe(false);
    player.dispose();
    w.dispose();
  });
});
