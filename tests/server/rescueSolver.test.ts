import { it, expect } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { setupFor, REVISION } from '../../src/challenge/setup.ts';
import { chooseRescue } from '../../src/server/rescueSolver.ts';
import { verifyBattle } from '../../src/server/verifyBattle.ts';

it.each([
  ['i01', 15],
  // Under demo-2 the 15s point is winnable but between waves. The active raid is at 30s.
  ['i05', 30],
  ['i06', null],
] as const)(
  'gates rescue on a verified continuation for %s',
  (id, seconds) => {
    const level = getLevelById(id)!;
    const setup = setupFor(id, 12345);
    const w = new SimWorld(level, new EventBus(), { ...setup, recordCommands: true });
    try {
      w.startNextWave();
      while (w.outcome === 'ongoing' && w.tick < 9000) w.fixedTick(1 / 60);
      expect(w.outcome).toBe('lost');
      const log = w.exportReplay();
      const rules = { level, setup, revision: REVISION, maxTick: 144000, maxInputs: 2000, score: () => 0 };
      const body = { revision: REVISION, inputs: log.commands, stateHash: log.summary.stateHash };
      const result = chooseRescue(rules, body, w.tick);
      expect(result?.seconds ?? null).toBe(seconds);
      if (!result) return;
      expect(result.snapshot.tick).toBe(w.tick - result.seconds * 60);
      const verified = verifyBattle({ ...rules, handoff: result.snapshot }, result.proof);
      expect(verified.ok && verified.result.outcome).toBe('won');
      expect(result.scene.lives).toBeGreaterThan(0);
      expect(result.scene.enemies.length).toBeGreaterThan(0);
    } finally {
      w.dispose();
    }
  },
  12000,
);
