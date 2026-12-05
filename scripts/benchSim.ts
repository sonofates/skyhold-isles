/**
 * Headless Node simulation benchmark (`npm run bench:sim`).
 *
 * Runs the heaviest campaign islands and Endless to wave 40 using a fixed deterministic bot
 * strategy (scripted builds, tier-IV specializations, L20 heroes, Meteor/Overcharge) and reports
 * per-tick latency (mean/p50/p95/p99/max ms), GC & heap allocation metrics, peak live entities
 * (foes, projectiles, burn zones, frost patches), and final deterministic state hashes.
 *
 * Usage:
 *   npm run bench:sim
 *   npm run bench:sim -- --json
 *   npm run bench:sim -- --filter=endless
 *   npm run bench:sim -- --muted
 */
import { PerformanceObserver, performance } from 'node:perf_hooks';
import { EventBus } from '../src/core/eventBus.ts';
import type { HeroId, TowerType } from '../src/core/types.ts';
import { BALANCE } from '../src/data/balance.ts';
import { defaultLevel20Skills } from '../src/data/heroes.ts';
import { getLevelById } from '../src/data/levels2d/index.ts';
import { getTowerTierStats, specializationsFor } from '../src/data/towers.ts';
import { maxedWorkshopRanks, workshopModifiers } from '../src/data/workshop.ts';
import { findMergePoint } from '../src/sim/groundGraph.ts';
import { computeSimStateHash, SimWorld } from '../src/sim/world.ts';
import { driveScriptedHero } from './heroBalance.ts';
import { driveGlobalAbilities, type CampaignKit } from './lib/campaignKit.ts';
import { balanceBuildOrder, type BalanceBuildAction } from './lib/specializationBuilds.ts';

interface BenchScenario {
  readonly id: string;
  readonly levelId: string;
  readonly mode: 'story' | 'endless' | 'overlap';
  readonly targetWave?: number;
  readonly startWave?: number;
  readonly heroId: HeroId;
  readonly seed: number;
}

interface BenchScenarioResult {
  readonly id: string;
  readonly levelId: string;
  readonly mode: string;
  readonly heroId: HeroId;
  readonly waveReached: number;
  readonly outcome: 'ongoing' | 'won' | 'lost';
  readonly ticks: number;
  readonly totalTickMs: number;
  readonly meanMs: number;
  readonly p50Ms: number;
  readonly p95Ms: number;
  readonly p99Ms: number;
  readonly maxMs: number;
  readonly peakEnemies: number;
  readonly peakProjectiles: number;
  readonly peakBurnZones: number;
  readonly peakFrostPatches: number;
  readonly totalSpawned: number;
  readonly totalKilled: number;
  readonly gcCount: number;
  readonly gcMinorCount: number;
  readonly gcMajorCount: number;
  readonly gcTotalMs: number;
  readonly allocMB: number;
  readonly allocBytesPerTick: number;
  readonly stateHash: string;
}

const DT = BALANCE.fixedDt;
const ENDLESS_FALLBACK_TOWERS: readonly TowerType[] = [
  'archer',
  'mortar',
  'tesla',
  'cannon',
  'frost',
  'ballista',
  'barracks',
  'beacon',
];

function parseArgs(argv: readonly string[]): {
  json: boolean;
  muted: boolean;
  filter: string;
  endlessWave: number;
} {
  let json = false;
  let muted = false;
  let filter = '';
  let endlessWave = 40;
  for (const arg of argv) {
    if (arg === '--json') json = true;
    else if (arg === '--muted') muted = true;
    else if (arg.startsWith('--filter=')) filter = arg.slice('--filter='.length);
    else if (arg.startsWith('--endless-wave=')) {
      const n = Number(arg.slice('--endless-wave='.length));
      if (Number.isFinite(n) && n >= 1) endlessWave = Math.floor(n);
    }
  }
  return { json, muted, filter, endlessWave };
}

function buildScenarios(endlessWave: number): readonly BenchScenario[] {
  return [
    { id: 'i13-story', levelId: 'i13', mode: 'story', heroId: 'mira', seed: 1013 },
    { id: 'i16-story', levelId: 'i16', mode: 'story', heroId: 'bran', seed: 1016 },
    { id: 'i24-story', levelId: 'i24', mode: 'story', heroId: 'sela', seed: 1024 },
    { id: 'i36-story', levelId: 'i36', mode: 'story', heroId: 'tobb', seed: 1036 },
    { id: 'i45-story', levelId: 'i45', mode: 'story', heroId: 'wren', seed: 1045 },
    {
      id: `i16-endless-w${endlessWave}`,
      levelId: 'i16',
      mode: 'endless',
      targetWave: endlessWave,
      heroId: 'bran',
      seed: 2016,
    },
    {
      id: `i45-endless-w${endlessWave}`,
      levelId: 'i45',
      mode: 'endless',
      targetWave: endlessWave,
      heroId: 'mira',
      seed: 2045,
    },
    {
      id: `i16-overlap-w${endlessWave}`,
      levelId: 'i16',
      mode: 'overlap',
      startWave: Math.max(15, endlessWave - 15),
      targetWave: endlessWave,
      heroId: 'tobb',
      seed: 3016,
    },
  ];
}

function tryAction(world: SimWorld, act: BalanceBuildAction): 'done' | 'wait' | 'invalid' {
  if (act.action === 'build') {
    if (!act.towerType || !world.grid.canPlaceTower(act.col, act.row)) return 'invalid';
    const cost = getTowerTierStats(act.towerType, 1).upgradeCost;
    if (world.gold < cost) return 'wait';
    return world.placeTower(act.col, act.row, act.towerType, act.targetingMode ?? 'first')
      ? 'done'
      : 'invalid';
  }
  const tid = world.grid.getTowerIdAt(act.col, act.row);
  if (tid === -1) return 'invalid';
  const tower = world.getTowerById(tid);
  if (!tower) return 'invalid';
  if (act.action === 'specialize' || act.action === 'buyAbility') {
    const branches = specializationsFor(tower);
    const branchId = act.action === 'specialize' ? act.id : tower.specialization?.id;
    const branch = branches.find((b) => b.id === branchId);
    const item =
      act.action === 'specialize' ? branch : branch?.abilities.find((a) => a.id === act.id);
    if (!item) return 'invalid';
    if (world.gold < item.cost) return 'wait';
    const ok =
      act.action === 'specialize'
        ? world.specializeTower(tid, act.id)
        : world.buyTowerAbility(tid, act.id);
    return ok ? 'done' : 'invalid';
  }
  if (tower.tier >= 3) return 'invalid';
  const nextTier = (tower.tier + 1) as 2 | 3;
  const cost = getTowerTierStats(tower.type, nextTier).upgradeCost;
  if (world.gold < cost) return 'wait';
  return world.upgradeTower(tid) ? 'done' : 'invalid';
}

/** Deterministic endless spender: upgrades to T3, fills empty plots with a varied mix, then buys T4 branches. */
function spendBotGold(world: SimWorld): void {
  for (let guard = 0; guard < 32; guard++) {
    let upgraded = false;
    for (let i = 0; i < world.towers.length; i++) {
      const t = world.towers[i];
      if (t.tier >= 3) continue;
      const nextTier = (t.tier + 1) as 2 | 3;
      const cost = getTowerTierStats(t.type, nextTier).upgradeCost;
      if (world.gold >= cost && world.upgradeTower(t.id)) {
        upgraded = true;
        break;
      }
    }
    if (upgraded) continue;

    let placed = false;
    if (world.grid.isPlotMode) {
      for (let p = 0; p < world.grid.plotCount; p++) {
        if (!world.grid.canPlaceTower(p, 0)) continue;
        const primaryType = ENDLESS_FALLBACK_TOWERS[p % ENDLESS_FALLBACK_TOWERS.length];
        const fallbackType: TowerType = primaryType === 'barracks' ? 'archer' : primaryType;
        const chosen = world.canPlaceTowerAt(p, 0, primaryType) ? primaryType : fallbackType;
        if (world.gold < getTowerTierStats(chosen, 1).upgradeCost) return;
        if (world.placeTowerOnPlot(p, chosen)) {
          placed = true;
          break;
        }
      }
    }
    if (placed) continue;

    let specialized = false;
    for (let i = 0; i < world.towers.length; i++) {
      const t = world.towers[i];
      if (t.tier !== 3) continue;
      if (!t.specialization) {
        const branches = specializationsFor(t);
        const branch = branches[t.id % branches.length];
        if (branch && world.gold >= branch.cost && world.specializeTower(t.id, branch.id)) {
          specialized = true;
          break;
        }
      } else if (t.specialization.abilities.length === 0) {
        const branches = specializationsFor(t);
        const branch = branches.find((b) => b.id === t.specialization?.id);
        const ability = branch?.abilities[0];
        if (ability && world.gold >= ability.cost && world.buyTowerAbility(t.id, ability.id)) {
          specialized = true;
          break;
        }
      }
    }
    if (!specialized) return;
  }
}

/** Attaches lightweight listeners mimicking live 2D battle subscriptions so EventBus paths are exercised. */
function attachLiveLikeListeners(events: EventBus): { readonly getSpawned: () => number } {
  let spawned = 0;
  let sink = 0;
  events.on('enemySpawned', () => {
    spawned++;
  });
  events.on('enemyHit', (e) => {
    sink += e.damage;
  });
  events.on('enemyKilled', (e) => {
    sink += e.reward;
  });
  events.on('projectileImpact', (e) => {
    sink += e.radius;
  });
  events.on('towerFired', (e) => {
    sink += e.towerId;
  });
  events.on('lightningChain', (e) => {
    sink += e.points.length;
  });
  events.on('economyChanged', (e) => {
    sink += e.gold;
  });
  events.on('meleeHit', (e) => {
    sink += e.damage;
  });
  events.on('meleeSwing', (e) => {
    sink += e.attackerId;
  });
  events.on('soldierAttack', (e) => {
    sink += e.damage;
  });
  events.on('heroAttack', (e) => {
    sink += e.damage;
  });
  events.on('shieldAbsorb', (e) => {
    sink += e.amount;
  });
  return {
    getSpawned: () => {
      if (sink < 0) throw new Error('unreachable');
      return spawned;
    },
  };
}

function quantile(sorted: Float64Array, len: number, q: number): number {
  if (len <= 0) return 0;
  const idx = Math.min(len - 1, Math.max(0, Math.ceil(len * q) - 1));
  return sorted[idx];
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

async function runScenario(
  scenario: BenchScenario,
  muted: boolean,
  tickScratch: Float64Array,
): Promise<BenchScenarioResult> {
  const level = getLevelById(scenario.levelId);
  if (!level) throw new Error(`Unknown level ${scenario.levelId}`);

  const ranks = maxedWorkshopRanks();
  const baseMods = workshopModifiers(ranks);
  const mods =
    scenario.mode === 'story'
      ? baseMods
      : {
          ...baseMods,
          // Keep endless/overlap runs alive all the way to wave 40 so late waves are always measured.
          maxLives: 50_000,
        };
  const heroSkills = defaultLevel20Skills(scenario.heroId);
  const kit: CampaignKit = {
    heroId: scenario.heroId,
    heroLevel: 20,
    heroSkills,
    modifiers: mods,
    ranks,
    meteor: true,
    overcharge: true,
  };

  const events = new EventBus();
  let liveHandle: { readonly getSpawned: () => number } | null = null;
  if (muted) {
    events.muted = true;
  } else {
    liveHandle = attachLiveLikeListeners(events);
  }

  const world = new SimWorld(level, events, {
    modifiers: mods,
    heroId: scenario.heroId,
    heroLevel: 20,
    heroSkills,
    seed: scenario.seed,
  });

  const post = findMergePoint([world.groundPath, ...world.extraGroundPaths]);
  const buildQueue: BalanceBuildAction[] = [...balanceBuildOrder(level, 'greedy')];
  const runBuildQueue = (): void => {
    while (buildQueue.length > 0) {
      const res = tryAction(world, buildQueue[0]);
      if (res === 'invalid') {
        buildQueue.shift();
        continue;
      }
      if (res === 'wait') return;
      buildQueue.shift();
    }
  };

  if (scenario.mode === 'overlap') {
    world.gold = 40_000;
    runBuildQueue();
    spendBotGold(world);
    world.startEndlessFromStart();
    world.debugSkipToWave(scenario.startWave ?? 25);
  } else {
    runBuildQueue();
    if (scenario.mode === 'endless') {
      world.startEndlessFromStart();
    }
    world.setAutoWave(scenario.mode !== 'story');
    world.commandHeroMove(post.x, post.z);
    for (let i = 0; i < 600 && world.hero?.state === 'moving'; i++) {
      world.fixedTick(DT);
    }
    world.startNextWave();
  }

  const gcGlobal = (globalThis as { gc?: () => void }).gc;
  if (typeof gcGlobal === 'function') {
    gcGlobal();
    await new Promise<void>((resolve) => setImmediate(resolve));
  }

  let gcCount = 0;
  let gcMinorCount = 0;
  let gcMajorCount = 0;
  let gcTotalMs = 0;
  const recordGcEntries = (entries: readonly PerformanceEntry[]): void => {
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i] as PerformanceEntry & { detail?: { kind?: number } };
      gcCount++;
      gcTotalMs += entry.duration;
      const kind = entry.detail?.kind ?? 0;
      if (kind === 1) gcMinorCount++;
      else gcMajorCount++;
    }
  };
  const gcObs = new PerformanceObserver((list) => {
    recordGcEntries(list.getEntries());
  });
  gcObs.observe({ entryTypes: ['gc'] });

  let prevHeap = process.memoryUsage().heapUsed;
  let allocBytes = 0;
  let peakEnemies = 0;
  let peakProjectiles = 0;
  let peakBurnZones = 0;
  let peakFrostPatches = 0;
  let ticks = 0;
  let totalTickMs = 0;
  let maxMs = 0;

  const targetWave = scenario.targetWave ?? level.waves.length;
  const maxTicks =
    scenario.mode === 'story'
      ? 60 * 1200
      : scenario.mode === 'overlap'
        ? 60 * 500
        : 60 * 3200;
  let buildCooldown = 0;

  for (let step = 0; step < maxTicks && world.outcome === 'ongoing'; step++) {
    const ws = world.waveSystem;
    if (scenario.mode !== 'story') {
      if (
        ws.currentWaveOneBased > targetWave ||
        (ws.currentWaveOneBased === targetWave &&
          (ws.state === 'betweenWaves' ||
            (ws.state === 'allSpawned' && world.enemyPool.getActiveCount() === 0)))
      ) {
        break;
      }
    }

    if (scenario.mode === 'overlap') {
      if (
        ws.currentWaveOneBased < targetWave &&
        (ws.state === 'clearing' || ws.state === 'allSpawned' || ws.state === 'betweenWaves')
      ) {
        world.startNextWave();
      }
    } else if (ws.state === 'betweenWaves') {
      runBuildQueue();
      if (scenario.mode === 'endless' && buildQueue.length === 0) {
        spendBotGold(world);
      }
      if (scenario.mode === 'story') {
        world.startNextWave();
      }
    } else {
      buildCooldown -= DT;
      if (buildCooldown <= 0) {
        if (buildQueue.length > 0) {
          const res = tryAction(world, buildQueue[0]);
          if (res === 'done') {
            buildQueue.shift();
            buildCooldown = 6.0;
          } else if (res === 'invalid') {
            buildQueue.shift();
          }
        } else if (scenario.mode === 'endless') {
          spendBotGold(world);
          buildCooldown = 4.0;
        }
      }
    }

    if (step % 30 === 0) {
      driveScriptedHero(world, post.x, post.z);
      driveGlobalAbilities(world, kit);
    }

    const t0 = performance.now();
    world.fixedTick(DT);
    const dtMs = performance.now() - t0;

    if (ticks < tickScratch.length) {
      tickScratch[ticks] = dtMs;
    }
    ticks++;
    totalTickMs += dtMs;
    if (dtMs > maxMs) maxMs = dtMs;

    const eCount = world.enemyPool.getActiveCount();
    if (eCount > peakEnemies) peakEnemies = eCount;
    const pCount = world.projectilePool.getActiveCount();
    if (pCount > peakProjectiles) peakProjectiles = pCount;
    const bCount = world.projectileSystem.getActiveBurnZoneCount();
    if (bCount > peakBurnZones) peakBurnZones = bCount;
    const fCount = world.enemySystem.frostPatchCount;
    if (fCount > peakFrostPatches) peakFrostPatches = fCount;

    if (step % 15 === 14) {
      const curHeap = process.memoryUsage().heapUsed;
      if (curHeap > prevHeap) allocBytes += curHeap - prevHeap;
      prevHeap = curHeap;
    }
  }

  const finalHeap = process.memoryUsage().heapUsed;
  if (finalHeap > prevHeap) allocBytes += finalHeap - prevHeap;
  await new Promise<void>((resolve) => setImmediate(resolve));
  recordGcEntries(gcObs.takeRecords());
  gcObs.disconnect();

  const totalSpawned = liveHandle ? liveHandle.getSpawned() : world.enemiesKilledTotal;
  const stateHash = computeSimStateHash(world);
  const sampleLen = Math.min(ticks, tickScratch.length);
  const sampleView = tickScratch.subarray(0, sampleLen);
  sampleView.sort();

  const result: BenchScenarioResult = {
    id: scenario.id,
    levelId: scenario.levelId,
    mode: scenario.mode,
    heroId: scenario.heroId,
    waveReached: world.waveSystem.currentWaveOneBased,
    outcome: world.outcome,
    ticks,
    totalTickMs: round3(totalTickMs),
    meanMs: round3(ticks > 0 ? totalTickMs / ticks : 0),
    p50Ms: round3(quantile(sampleView, sampleLen, 0.5)),
    p95Ms: round3(quantile(sampleView, sampleLen, 0.95)),
    p99Ms: round3(quantile(sampleView, sampleLen, 0.99)),
    maxMs: round3(maxMs),
    peakEnemies,
    peakProjectiles,
    peakBurnZones,
    peakFrostPatches,
    totalSpawned,
    totalKilled: world.enemiesKilledTotal,
    gcCount,
    gcMinorCount,
    gcMajorCount,
    gcTotalMs: round3(gcTotalMs),
    allocMB: round3(allocBytes / (1024 * 1024)),
    allocBytesPerTick: ticks > 0 ? Math.round(allocBytes / ticks) : 0,
    stateHash,
  };

  world.dispose();
  return result;
}

async function warmup(tickScratch: Float64Array, muted: boolean): Promise<void> {
  const warm: BenchScenario = {
    id: 'warmup',
    levelId: 'i16',
    mode: 'overlap',
    startWave: 15,
    targetWave: 18,
    heroId: 'bran',
    seed: 99,
  };
  await runScenario(warm, muted, tickScratch);
}

function formatTable(results: readonly BenchScenarioResult[]): string {
  const header = [
    'scenario'.padEnd(20),
    'wave'.padStart(4),
    'ticks'.padStart(7),
    'totMs'.padStart(8),
    'mean'.padStart(7),
    'p50'.padStart(7),
    'p95'.padStart(7),
    'p99'.padStart(7),
    'max'.padStart(7),
    'pkFoe'.padStart(6),
    'pkPrj'.padStart(6),
    'gc#'.padStart(4),
    'gcMs'.padStart(7),
    'allocMB'.padStart(8),
    'B/tk'.padStart(6),
    'hash',
  ].join(' ');

  const lines = [header, '-'.repeat(header.length + 12)];
  for (const r of results) {
    lines.push(
      [
        r.id.padEnd(20),
        String(r.waveReached).padStart(4),
        String(r.ticks).padStart(7),
        r.totalTickMs.toFixed(1).padStart(8),
        r.meanMs.toFixed(3).padStart(7),
        r.p50Ms.toFixed(3).padStart(7),
        r.p95Ms.toFixed(3).padStart(7),
        r.p99Ms.toFixed(3).padStart(7),
        r.maxMs.toFixed(2).padStart(7),
        String(r.peakEnemies).padStart(6),
        String(r.peakProjectiles).padStart(6),
        String(r.gcCount).padStart(4),
        r.gcTotalMs.toFixed(1).padStart(7),
        r.allocMB.toFixed(1).padStart(8),
        String(r.allocBytesPerTick).padStart(6),
        r.stateHash,
      ].join(' '),
    );
  }
  return lines.join('\n');
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const all = buildScenarios(opts.endlessWave);
  const scenarios = opts.filter
    ? all.filter((s) => s.id.includes(opts.filter) || s.levelId.includes(opts.filter))
    : all;
  if (scenarios.length === 0) {
    throw new Error(`No scenarios matched --filter=${opts.filter}`);
  }

  const tickScratch = new Float64Array(200_000);
  await warmup(tickScratch, opts.muted);

  const results: BenchScenarioResult[] = [];
  for (const sc of scenarios) {
    results.push(await runScenario(sc, opts.muted, tickScratch));
  }

  const totalTicks = results.reduce((s, r) => s + r.ticks, 0);
  const totalTickMs = round3(results.reduce((s, r) => s + r.totalTickMs, 0));
  const totalGcMs = round3(results.reduce((s, r) => s + r.gcTotalMs, 0));
  const totalAllocMB = round3(results.reduce((s, r) => s + r.allocMB, 0));
  const worstP95 = round3(Math.max(...results.map((r) => r.p95Ms)));
  const maxPeakFoes = Math.max(...results.map((r) => r.peakEnemies));
  const maxPeakProjs = Math.max(...results.map((r) => r.peakProjectiles));

  if (opts.json) {
    console.log(
      JSON.stringify(
        {
          node: process.version,
          muted: opts.muted,
          summary: {
            totalTicks,
            totalTickMs,
            meanMs: round3(totalTicks > 0 ? totalTickMs / totalTicks : 0),
            worstP95Ms: worstP95,
            totalGcMs,
            totalAllocMB,
            maxPeakEnemies: maxPeakFoes,
            maxPeakProjectiles: maxPeakProjs,
          },
          scenarios: results,
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log(
    `Skyhold Sim Benchmark (node ${process.version}, events=${opts.muted ? 'muted' : 'live-like'}, pools=${BALANCE.pools.maxEnemies} foes / ${BALANCE.pools.maxProjectiles} projs)`,
  );
  console.log(formatTable(results));
  console.log(
    `TOTAL: ${totalTicks} ticks in ${totalTickMs.toFixed(1)} ms (avg ${(totalTickMs / Math.max(1, totalTicks)).toFixed(4)} ms/tick, worst p95 ${worstP95.toFixed(3)} ms, GC ${totalGcMs.toFixed(1)} ms, alloc ~${totalAllocMB.toFixed(1)} MB, peak ${maxPeakFoes} foes / ${maxPeakProjs} projs)`,
  );
}

void main();
