import type { EventBus } from '../core/eventBus.ts';
import type { SimWorld } from '../sim/world.ts';
import type { BattleEvent, Build } from './model.ts';
import { MAX_BUILDS } from './model.ts';

export type BattleSample = Omit<BattleEvent, 'edition' | 'mode' | 'device' | 'revision' | 'session' | 'id'>;
export type WatchBattle = (world: SimWorld, bus: EventBus) => (seconds: number) => void;

// One observer per live run. Restored defenses are inherited, not purchases by the rescuer.
export function observeBattle(world: SimWorld, bus: EventBus, send: (sample: BattleSample) => void) {
  const towers = new Map<number, Build>();
  const leaks: BattleSample['leaks'] = {};
  let firstLeak: BattleSample['firstLeak'] = null;
  let elapsed = 0;
  let ended = false;
  bus.on('towerBuilt', e => {
    const tower = world.getTowerById(e.towerId);
    if (tower && towers.size < MAX_BUILDS)
      towers.set(e.towerId, { type: e.type, tier: e.tier, plot: tower.col });
  });
  bus.on('towerUpgraded', e => {
    const build = towers.get(e.towerId);
    if (build) build.tier = world.getTowerById(e.towerId)?.specialization ? 4 : e.tier;
  });
  bus.on('enemyLeaked', ({ enemyType }) => {
    firstLeak ??= enemyType;
    leaks[enemyType] = (leaks[enemyType] ?? 0) + 1;
  });
  return (seconds: number) => {
    if (ended) return;
    if (Number.isFinite(seconds) && seconds > 0) elapsed += seconds;
    if (world.outcome === 'ongoing') return;
    ended = true;
    const sample: BattleSample = {
      island: world.level.id, outcome: world.outcome,
      wave: world.waveSystem.currentWaveOneBased, lives: Math.max(0, world.lives),
      towers: [...towers.values()], firstLeak, leaks, seconds: Math.round(elapsed),
    };
    // No I/O or persistence in simulation ticks or the end panel.
    queueMicrotask(() => { try { send(sample); } catch { /* Browser storage or crypto unavailable. */ } });
  };
}
