import { EventBus } from '../core/eventBus.ts';
import { BALANCE } from '../data/balance.ts';
import type { LevelDef } from '../data/levels/types.ts';
import { parseSimCommand, type SimCommand, type SimReplaySummary, type StampedSimCommand } from '../sim/replay.ts';
import { captureRescue, restoreRescue, type RescueSnapshot } from '../sim/rescue.ts';
import { SimWorld, type SimWorldOptions } from '../sim/world.ts';

/** Resolved by the server from a pinned challenge, never merged with a submission. */
export interface ChallengeRules {
  readonly revision: string;
  readonly level: LevelDef;
  readonly setup: Omit<SimWorldOptions, 'recordCommands' | 'spendItem'> & { seed: number };
  readonly handoff?: RescueSnapshot;
  readonly endless?: boolean;
  /** Trusted, pre-command boundary for generating a rescue after a verified loss. */
  readonly rescueTick?: number;
  /** Absolute simulation deadline, including any ticks before handoff. */
  readonly maxTick: number;
  readonly maxInputs: number;
  readonly score: (result: SimReplaySummary, spent: number) => number;
}

type Verification =
  | { ok: true; result: SimReplaySummary; spent: number; score: number; rescue?: RescueSnapshot }
  | { ok: false; reason: 'submission' | 'input' | 'deadline' | 'hash' };

function record(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// The local replay importer tolerates e.g. fractional tower IDs. Challenges
// only accept the canonical values emitted by the world, in their original order.
function sameFields(a: object, b: object): boolean {
  return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(
    key => Object.hasOwn(b, key) && Object.is(Reflect.get(a, key), Reflect.get(b, key)),
  );
}

function onMap(c: SimCommand, level: LevelDef): boolean {
  if ('towerId' in c && (!Number.isSafeInteger(c.towerId) || c.towerId <= 0)) return false;
  if (c.kind === 'placeTowerOnPlot') {
    return Number.isInteger(c.plotIndex) && c.plotIndex >= 0 && c.plotIndex < (level.layout2d?.plots.length ?? 0);
  }
  if (c.kind === 'placeTower') {
    return !level.layout2d && c.col >= 0 && c.row >= 0 && c.col < level.cols && c.row < level.rows;
  }
  if (!('x' in c) || c.x === undefined || c.z === undefined) return true;
  const layout = level.layout2d;
  const width = layout ? layout.imageSize[0] / layout.pxPerUnit : level.cols * BALANCE.tileSize;
  const depth = layout ? layout.imageSize[1] / layout.pxPerUnit : level.rows * BALANCE.tileSize;
  return c.x >= -width / 2 && c.x <= width / 2 && c.z >= -depth / 2 && c.z <= depth / 2;
}

function validate(inputs: unknown[], rules: ChallengeRules): StampedSimCommand[] | null {
  let previous = rules.handoff?.tick ?? 0;
  const output: StampedSimCommand[] = [];
  for (const raw of inputs) {
    if (!record(raw) || !record(raw.command) || Object.keys(raw).length !== 3 ||
        raw.seq !== output.length || typeof raw.tick !== 'number' || !Number.isSafeInteger(raw.tick) ||
        raw.tick < previous || raw.tick >= rules.maxTick) return null;
    const command = parseSimCommand(raw.command);
    if (!command || !sameFields(raw.command, command) || !onMap(command, rules.level)) return null;
    if (command.kind === 'enterEndless') return null;
    const startEndless = !!rules.endless && !rules.handoff && output.length === 0;
    if ((command.kind === 'startEndlessFromStart') !== startEndless || (startEndless && raw.tick !== 0)) return null;
    previous = raw.tick;
    output.push({ tick: previous, seq: output.length, command });
  }
  if (rules.endless && !rules.handoff && !output.length) return null;
  return output;
}

/** Input is a decoded JSON body. A score, client-selected setup, snapshot or
 * finish time is never a valid submission. Stop only at the engine's outcome. */
export function verifyBattle(rules: ChallengeRules, body: unknown, beforeInputs?: (world: SimWorld) => void): Verification {
  if (!record(body) || Object.keys(body).length !== 3 || !rules.revision || body.revision !== rules.revision ||
      !Array.isArray(body.inputs) || body.inputs.length > rules.maxInputs ||
      typeof body.stateHash !== 'string' || !/^[0-9a-f]{16}$/.test(body.stateHash) ||
      !Number.isSafeInteger(rules.maxTick) || rules.maxTick <= 0 ||
      !Number.isSafeInteger(rules.maxInputs) || rules.maxInputs < 0) {
    return { ok: false, reason: 'submission' };
  }
  const inputs = validate(body.inputs, rules);
  if (!inputs) return { ok: false, reason: 'input' };
  const w = rules.handoff
    ? restoreRescue(rules.level, rules.setup, rules.revision, rules.handoff)
    : new SimWorld(rules.level, new EventBus(), { ...rules.setup, recordCommands: true, spendItem: undefined });
  try {
    let n = 0;
    let spent = 0;
    let handoff: RescueSnapshot | undefined;
    while (w.outcome === 'ongoing' && w.tick < rules.maxTick) {
      beforeInputs?.(w);
      if (rules.rescueTick === w.tick) handoff = captureRescue(w, rules.revision);
      while (n < inputs.length && inputs[n].tick === w.tick) {
        const { command } = inputs[n];
        const before = w.gold;
        if (!w.applyCommand(command)) return { ok: false, reason: 'input' };
        const applied = w.getRecordedCommands()[n++];
        if (!applied || !sameFields(command, applied.command)) return { ok: false, reason: 'input' };
        if (w.gold < before) spent += before - w.gold;
      }
      w.fixedTick(BALANCE.fixedDt);
    }
    if (w.outcome === 'ongoing') return { ok: false, reason: 'deadline' };
    if (n !== inputs.length || w.getRecordedCommands().length !== n) return { ok: false, reason: 'input' };
    const result = w.exportReplay().summary;
    if (result.stateHash !== body.stateHash) return { ok: false, reason: 'hash' };
    const score = rules.score(result, spent);
    if (!Number.isFinite(score)) throw new Error('Invalid server scoring rule');
    return { ok: true, result, spent, score, rescue: result.outcome === 'lost' ? handoff : undefined };
  } finally {
    w.dispose();
  }
}
