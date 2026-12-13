import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { combineRunModifiers } from '../../src/data/runModifiers.ts';
import { verifyBattle, type ChallengeRules } from '../../src/server/verifyBattle.ts';
import { restoreRescue } from '../../src/sim/rescue.ts';
import { SimWorld } from '../../src/sim/world.ts';

const rules: ChallengeRules = {
  revision: 'unit-v1', level: LEVEL_L1C,
  setup: { seed: 93, modifiers: combineRunModifiers({ maxLives: 1 }) },
  maxTick: 30000, maxInputs: 100, rescueTick: 90,
  score: result => result.enemiesKilled,
};

function play(w: SimWorld) {
  while (w.outcome === 'ongoing' && w.tick < rules.maxTick) w.fixedTick(BALANCE.fixedDt);
  expect(w.outcome).toBe('lost');
  const { summary, commands } = w.exportReplay();
  w.dispose();
  return { revision: rules.revision, stateHash: summary.stateHash, inputs: commands };
}

function loss() {
  const w = new SimWorld(rules.level, new EventBus(), { ...rules.setup, recordCommands: true });
  const before = w.gold;
  const tower = w.placeTowerOnPlot(0, 'archer')!;
  const cost = before - w.gold;
  w.sellTower(tower.id);
  w.setAutoWave(true);
  w.startNextWave();
  return { cost, submission: play(w) };
}

describe('authoritative headless battle verification', () => {
  it('scores the replay, preserves gross spending and accepts a rescue suffix alone', () => {
    const { cost, submission } = loss();
    const verdict = verifyBattle(rules, submission);
    expect(verdict.ok).toBe(true);
    if (!verdict.ok) throw new Error(verdict.reason);
    expect(verdict.spent).toBe(cost);
    expect(verdict.score).toBe(verdict.result.enemiesKilled);
    expect(verdict.rescue?.tick).toBe(90);
    const handoff = JSON.parse(JSON.stringify(verdict.rescue));
    const w = restoreRescue(rules.level, rules.setup, rules.revision, handoff);
    const suffix = play(w);
    expect(suffix.inputs).toHaveLength(0);
    expect(suffix.stateHash).toBe(submission.stateHash);
    expect(verifyBattle({ ...rules, handoff }, suffix)).toMatchObject({ ok: true, spent: 0 });
  });

  it('rejects even a one-bit difference, empty hash, fabricated score or client-owned rules', () => {
    const { submission } = loss();
    const altered = (BigInt('0x' + submission.stateHash) ^ 1n).toString(16).padStart(16, '0');
    const score = vi.fn(() => 999);
    const trusted = { ...rules, score };
    expect(verifyBattle(trusted, { ...submission, stateHash: altered })).toEqual({ ok: false, reason: 'hash' });
    for (const patch of [{ stateHash: '' }, { score: 999 }, { revision: 'old' }, { seed: 1 },
      { handoff: {} }, { totalTicks: 10 }, { summary: { lives: 5 } }]) {
      expect(verifyBattle(trusted, { ...submission, ...patch }).ok).toBe(false);
    }
    expect(score).not.toHaveBeenCalled();
  });

  it('rejects malformed, misordered, prohibited, trailing and impossible commands', () => {
    const { submission } = loss();
    const { inputs } = submission;
    const replace = (command: unknown) => [{ ...inputs[0], command }, ...inputs.slice(1)];
    for (const changes of [
      [...inputs].reverse(), inputs.slice(1), [...inputs, { ...inputs[0], seq: inputs.length, tick: 29999 }],
      replace({ kind: 'moveHero', x: NaN, z: 0 }), replace({ kind: 'setRally', towerId: 1, x: 1e30, z: 0 }),
      replace({ kind: 'placeTowerOnPlot', plotIndex: 0.5, towerType: 'archer' }),
      replace({ kind: 'startEndlessFromStart' }), replace({ kind: 'sellTower', towerId: 999 }),
    ]) expect(verifyBattle(rules, { ...submission, inputs: changes }).ok).toBe(false);
    expect(verifyBattle({ ...rules, maxInputs: 1 }, submission).ok).toBe(false);
    expect(verifyBattle({ ...rules, maxTick: 10 }, submission)).toMatchObject({ ok: false, reason: 'deadline' });
  });
});
