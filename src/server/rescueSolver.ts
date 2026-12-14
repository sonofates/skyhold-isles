import { BALANCE } from '../data/balance.ts';
import { captureRescue, restoreRescue, type RescueSnapshot } from '../sim/rescue.ts';
import type { SimWorld } from '../sim/world.ts';
import { verifyBattle, type ChallengeRules } from './verifyBattle.ts';

const offsets = [15, 20, 25, 30] as const;
const ticksPerSecond = Math.round(1 / BALANCE.fixedDt);
// Count simulation work rather than host milliseconds. Each candidate gets the
// same opportunity even on a cold function instance.
const searchTicks = 36_000;

export function sceneFor(world: SimWorld) {
  const actor = ({ type, x, z }: { type: string; x: number; z: number }) => ({ type, x, z });
  return {
    wave: Math.max(1, world.waveSystem.waveReachedOneBased),
    lives: world.lives,
    gold: world.gold,
    enemies: world.enemyPool.items.filter((e) => e.active && e.hp > 0).map(actor),
    towers: world.towers.map((t) => ({ ...actor(t), tier: t.tier })),
  };
}
export type Scene = ReturnType<typeof sceneFor>;

// The server can only play recorded moves. No stat changes, grants or skips.
function tryLine(rules: ChallengeRules, snapshot: RescueSnapshot, aggressive: boolean) {
  const w = restoreRescue(rules.level, rules.setup, rules.revision, snapshot);
  try {
    const plan = rules.level.scriptedBuildOrder ?? [];
    let next = 0;
    const goal = rules.level.layout2d!.goal;
    const deadline = Math.min(rules.maxTick, snapshot.tick + searchTicks);
    while (w.outcome === 'ongoing' && w.tick < deadline) {
      if ((w.tick - snapshot.tick) % 60 === 0) {
        while (next < plan.length) {
          const a = plan[next];
          const id = w.grid.getTowerIdAt(a.col, 0);
          if (a.action === 'build') {
            if (id === -1 && a.towerType && !w.placeTowerOnPlot(a.col, a.towerType, a.targetingMode)) break;
          } else if (id !== -1 && (w.getTowerById(id)?.tier ?? 3) < 3 && !w.upgradeTower(id)) break;
          next++;
        }
        if (aggressive || next === plan.length) {
          for (const t of w.towers) if (t.tier < 3) w.upgradeTower(t.id);
          for (let p = 0; p < w.grid.plotCount && w.gold >= 50; p++)
            if (w.grid.canPlaceTower(p, 0)) w.placeTowerOnPlot(p, 'archer');
        }
        let target;
        let nearest = Infinity;
        for (const e of w.enemyPool.items) {
          if (!e.active || e.hp <= 0) continue;
          const dx = e.x - goal.x,
            dz = e.z - goal.z;
          const rank = aggressive ? -e.hp : dx * dx + dz * dz;
          if (rank < nearest) {
            nearest = rank;
            target = e;
          }
        }
        if (target) {
          w.castOvercharge();
          w.castMeteor(target.x, target.z);
          w.castHeroSkill(0, target.x, target.z);
          w.castHeroSkill(1);
        }
        if (w.waveSystem.state === 'preFirstWave' || (aggressive && w.waveSystem.state === 'betweenWaves'))
          w.startNextWave();
        if (w.getRecordedCommands().length > rules.maxInputs) return null;
      }
      w.fixedTick(BALANCE.fixedDt);
    }
    if (w.outcome !== 'won') return null;
    const log = w.exportReplay();
    const proof = { revision: rules.revision, inputs: log.commands, stateHash: log.summary.stateHash };
    // Require the standard score verifier to reproduce the winning line,
    // including validation of input bounds, canonical order and final hash.
    const check = verifyBattle({ ...rules, handoff: snapshot }, proof);
    return check.ok && check.result.outcome === 'won' ? proof : null;
  } finally {
    w.dispose();
  }
}

export function chooseRescue(rules: ChallengeRules, body: unknown, terminalTick: number) {
  const first = rules.handoff?.tick ?? 0;
  const ticks = new Set(offsets.map((s) => terminalTick - s * ticksPerSecond).filter((t) => t >= first));
  if (!ticks.size) return null;
  const choices: { snapshot: RescueSnapshot; scene: Scene }[] = [];
  // Capture all requested boundaries in one verified replay. No seek is
  // permitted before a previous handoff, even on a chained invitation.
  const replay = verifyBattle(rules, body, (w) => {
    if (ticks.has(w.tick)) choices.push({ snapshot: captureRescue(w, rules.revision), scene: sceneFor(w) });
  });
  if (!replay.ok || replay.result.outcome !== 'lost' || replay.result.totalTicks !== terminalTick)
    return null;
  for (const { snapshot, scene } of choices.reverse()) {
    // A break between waves can be solvable yet show an empty road on the
    // invite. Step back to an active attack, keeping the same search budget.
    if (!scene.enemies.length) continue;
    for (const aggressive of [false, true]) {
      const proof = tryLine(rules, snapshot, aggressive);
      if (proof) return { snapshot, scene, seconds: (terminalTick - snapshot.tick) / ticksPerSecond, proof };
    }
  }
  return null;
}
