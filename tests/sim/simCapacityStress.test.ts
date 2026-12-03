import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import type { EnemyType, TargetingMode, TowerType } from '../../src/core/types.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import { defaultLevel20Skills } from '../../src/data/heroes.ts';
import { getLevelById, LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { getTowerTierStats, specializationsFor, towerStats } from '../../src/data/towers.ts';
import { maxedWorkshopRanks, workshopModifiers } from '../../src/data/workshop.ts';
import type { WaveDef } from '../../src/data/levels/index.ts';
import { createEnemyEntity, type TowerEntity } from '../../src/sim/entities.ts';
import { GroundGraph } from '../../src/sim/groundGraph.ts';
import { SpatialHashGrid } from '../../src/sim/spatialHash.ts';
import { computeSimStateHash, SimWorld } from '../../src/sim/world.ts';

const DT = BALANCE.fixedDt;
const MAX_ENEMIES = BALANCE.pools.maxEnemies;
const MAX_PROJECTILES = BALANCE.pools.maxProjectiles;

function assertAllFinite(world: SimWorld): void {
  const eCount = world.enemyPool.getActiveCount();
  expect(eCount).toBeLessThanOrEqual(MAX_ENEMIES);
  for (let i = 0; i < eCount; i++) {
    const e = world.enemyPool.items[world.enemyPool.getActiveIndex(i)];
    expect(Number.isFinite(e.x + e.y + e.z + e.dist + e.hp + e.shield + e.yaw)).toBe(true);
    expect(e.hp).toBeLessThanOrEqual(e.maxHp);
    expect(e.shield).toBeGreaterThanOrEqual(0);
    expect(e.armor).toBeGreaterThanOrEqual(0);
  }
  const pCount = world.projectilePool.getActiveCount();
  expect(pCount).toBeLessThanOrEqual(MAX_PROJECTILES);
  for (let i = 0; i < pCount; i++) {
    const p = world.projectilePool.items[world.projectilePool.getActiveIndex(i)];
    expect(Number.isFinite(p.x + p.y + p.z + p.progress + p.damage)).toBe(true);
  }
  for (let i = 0; i < world.towers.length; i++) {
    const t = world.towers[i];
    expect(Number.isFinite(t.yaw + t.cooldownTimer + t.stunTimer + t.totalDamageDealt)).toBe(true);
  }
  if (world.hero) {
    expect(Number.isFinite(world.hero.x + world.hero.z + world.hero.hp)).toBe(true);
  }
}

describe('sim pool capacity & dense overlapping wave stress', () => {
  it('never silently loses splitter hatchlings when killed at 360/360 enemy pool capacity', () => {
    const events = new EventBus();
    const world = new SimWorld(LEVEL_L1C, events);
    const splitter = world.enemySystem.spawnEnemy('splitter', 1)!;
    while (world.enemySystem.spawnEnemy('grunt', 10)) {
      // fill all 360 slots
    }
    expect(world.enemyPool.getActiveCount()).toBe(MAX_ENEMIES);

    const spawned: EnemyType[] = [];
    events.on('enemySpawned', (e) => spawned.push(e.enemyType));

    world.enemySystem.applyDamage(splitter, splitter.hp + 10, true);
    world.enemySystem.update(DT, () => {}, () => {});

    // First hatchling immediately occupies the splitter's freed slot; second waits in deferred queue.
    expect(world.enemyPool.getActiveCount()).toBe(MAX_ENEMIES);
    expect(world.enemySystem.pendingSpawnCount).toBe(1);
    expect(spawned).toEqual(['runner']);

    // Kill one grunt -> the second hatchling materializes on the next tick.
    const filler = world.enemyPool.items[world.enemyPool.getActiveIndex(0)];
    world.enemySystem.applyDamage(filler, filler.hp + 10, true);
    world.enemySystem.update(DT, () => {}, () => {});

    expect(world.enemySystem.pendingSpawnCount).toBe(0);
    expect(world.enemyPool.getActiveCount()).toBe(MAX_ENEMIES);
    expect(spawned).toEqual(['runner', 'runner']);
    assertAllFinite(world);
    world.dispose();
  });

  it('never silently loses carrier raiders or Eclipse Sovereign Shadow Halves at 360/360 capacity', () => {
    const events = new EventBus();
    const world = new SimWorld(getLevelById('i45')!, events);
    const sov = world.enemySystem.spawnEnemy('eclipse_sovereign', 1)!;
    const carrier = world.enemySystem.spawnEnemy('carrier', 1)!;
    while (world.enemySystem.spawnEnemy('grunt', 20)) {
      // fill remaining slots
    }
    expect(world.enemyPool.getActiveCount()).toBe(MAX_ENEMIES);

    const spawned: EnemyType[] = [];
    events.on('enemySpawned', (e) => spawned.push(e.enemyType));

    // Trigger Sovereign split + carrier death on the exact same full-pool tick.
    const sovAbility = ENEMY_DEFS.eclipse_sovereign.ability;
    const expectedHounds = sovAbility?.kind === 'sovereign' ? sovAbility.summonCount : 0;
    const expectedRaiders = ENEMY_DEFS.carrier.dropCount ?? 0;

    world.enemySystem.applyDamage(sov, Math.ceil(sov.maxHp * 0.6), true);
    world.enemySystem.applyDamage(carrier, carrier.hp + 10, true);
    world.enemySystem.update(DT, () => {}, () => {}, world.towers, 1);

    // 1 shade + 1 raider took the 2 freed slots; 1 shade + all hounds + remaining raiders are deferred.
    const expectedDeferred = 1 + expectedHounds + Math.max(0, expectedRaiders - 1);
    expect(world.enemySystem.pendingSpawnCount).toBe(expectedDeferred);
    expect(world.enemyPool.getActiveCount()).toBe(MAX_ENEMIES);

    // Kill enough filler grunts to open slots for every deferred child.
    let killedFillers = 0;
    for (let i = 0; i < world.enemyPool.getActiveCount() && killedFillers < expectedDeferred; i++) {
      const e = world.enemyPool.items[world.enemyPool.getActiveIndex(i)];
      if (e.type === 'grunt' && !e.isDropped) {
        world.enemySystem.applyDamage(e, e.hp + 10, true);
        killedFillers++;
      }
    }
    world.enemySystem.update(DT, () => {}, () => {}, world.towers, 1);

    expect(world.enemySystem.pendingSpawnCount).toBe(0);
    expect(spawned.filter((t) => t === 'eclipse_shade')).toHaveLength(2);
    expect(spawned.filter((t) => t === 'duskhound')).toHaveLength(expectedHounds);
    expect(spawned.filter((t) => t === 'grunt')).toHaveLength(expectedRaiders);
    assertAllFinite(world);
    world.dispose();
  });

  it('retains all wave and mid-wave foes across early-called overlapping dense waves without crash or loss', () => {
    const events = new EventBus();
    const base = getLevelById('i16')!;
    const denseWaves = [
      {
        clearBonus: 30,
        groups: [
          { enemyType: 'grunt' as const, count: 160, spawnInterval: 0, startDelay: 0, lane: 0 },
          { enemyType: 'splitter' as const, count: 40, spawnInterval: 0.02, startDelay: 0.1, lane: 1 },
        ],
      },
      {
        clearBonus: 40,
        groups: [
          { enemyType: 'runner' as const, count: 140, spawnInterval: 0, startDelay: 0, lane: 0 },
          { enemyType: 'carrier' as const, count: 10, spawnInterval: 0.05, startDelay: 0.1, lane: 0 },
          { enemyType: 'splitter' as const, count: 30, spawnInterval: 0.02, startDelay: 0.2, lane: 2 },
        ],
      },
      {
        clearBonus: 50,
        groups: [
          { enemyType: 'mite' as const, count: 180, spawnInterval: 0, startDelay: 0, lane: 1 },
          { enemyType: 'flyer' as const, count: 60, spawnInterval: 0.01, startDelay: 0.1, lane: 0 },
        ],
      },
    ];
    // Expected total foes = wave spawns + 70*2 splitter hatchlings + 10*dropCount carrier raiders
    const expectedWaveSpawns = 160 + 40 + 140 + 10 + 30 + 180 + 60;
    const expectedMidWaveSpawns = (40 + 30) * 2 + 10 * (ENEMY_DEFS.carrier.dropCount ?? 0);
    const expectedTotalSpawns = expectedWaveSpawns + expectedMidWaveSpawns;

    const world = new SimWorld(
      { ...base, enemyHpScale: 0.25, waveHpGrowth: 0, waves: denseWaves },
      events,
      { modifiers: { ...workshopModifiers(maxedWorkshopRanks()), maxLives: 5000 }, seed: 42 },
    );
    world.gold = 50_000;
    const towerMix: readonly TowerType[] = ['mortar', 'tesla', 'archer', 'cannon', 'frost', 'ballista', 'barracks', 'beacon'];
    for (let p = 0; p < world.grid.plotCount; p++) {
      const t = world.placeTowerOnPlot(p, towerMix[p % towerMix.length]) ?? world.placeTowerOnPlot(p, 'archer');
      if (t) {
        world.upgradeTower(t.id);
        world.upgradeTower(t.id);
      }
    }

    let totalSpawned = 0;
    let totalLeaked = 0;
    let peakActive = 0;
    let hitCap = false;
    events.on('enemySpawned', () => {
      totalSpawned++;
    });
    events.on('enemyLeaked', () => {
      totalLeaked++;
    });

    world.startNextWave();
    for (let tick = 0; tick < 60 * 180 && world.outcome === 'ongoing'; tick++) {
      // Aggressively early-call every wave as soon as clearing begins to maximize overlap.
      if (world.waveSystem.canStartNextWave() && world.waveSystem.state !== 'preFirstWave') {
        world.startNextWave();
      }
      world.fixedTick(DT);
      const active = world.enemyPool.getActiveCount();
      if (active > peakActive) peakActive = active;
      if (active === MAX_ENEMIES) hitCap = true;
      if (tick % 60 === 0) assertAllFinite(world);
    }

    expect(hitCap).toBe(true);
    expect(peakActive).toBe(MAX_ENEMIES);
    expect(world.outcome).toBe('won');
    expect(world.enemyPool.getActiveCount()).toBe(0);
    expect(world.enemySystem.pendingSpawnCount).toBe(0);
    // Every single wave foe and every single split/dropped child must be spawned & resolved (killed or leaked).
    // (Note: if a splitter or carrier leaked instead of dying, its children don't spawn, so account for that.)
    expect(totalSpawned).toBeLessThanOrEqual(expectedTotalSpawns);
    expect(world.enemiesKilledTotal + totalLeaked).toBe(totalSpawned);
    expect(totalSpawned).toBeGreaterThanOrEqual(expectedWaveSpawns);
    assertAllFinite(world);
    world.dispose();
  });

  it('handles projectile pool (240), burn zone (14), and frost patch (24) saturation cleanly', () => {
    const events = new EventBus();
    const world = new SimWorld(getLevelById('i13')!, events, {
      modifiers: { ...workshopModifiers(maxedWorkshopRanks()), maxLives: 5000 },
      heroId: 'tobb',
      heroLevel: 20,
      heroSkills: defaultLevel20Skills('tobb'),
      seed: 1337,
    });
    world.gold = 100_000;
    for (let p = 0; p < world.grid.plotCount; p++) {
      const type: TowerType = p % 3 === 0 ? 'mortar' : 'archer';
      const t = world.placeTowerOnPlot(p, type);
      if (t) {
        world.upgradeTower(t.id);
        world.upgradeTower(t.id);
        if (type === 'archer') {
          world.specializeTower(t.id, 'swallow');
        }
      }
    }

    world.startNextWave();
    // Spawn 200 high-HP grunts + 40 low-HP rimebeetles to saturate projectiles, burn zones, and frost patches.
    for (let i = 0; i < 40; i++) world.enemySystem.spawnEnemy('rimebeetle', 0.1, false, i % 2);
    for (let i = 0; i < 200; i++) world.enemySystem.spawnEnemy('brute', 15, false, i % 2);

    // Explicitly saturate the projectile pool to 240/240 and verify spawning more returns null cleanly.
    const shooter = world.towers.find((t) => t.type === 'archer')!;
    const target = world.enemyPool.items[world.enemyPool.getActiveIndex(0)];
    let saturated = false;
    for (let k = 0; k < MAX_PROJECTILES + 30; k++) {
      const p = world.projectileSystem.spawnProjectile(shooter, target, 1);
      if (!p) {
        saturated = true;
        break;
      }
    }
    expect(saturated).toBe(true);
    expect(world.projectilePool.getActiveCount()).toBe(MAX_PROJECTILES);

    world.castOvercharge();
    let peakBurns = 0;
    let peakFrost = 0;
    for (let tick = 0; tick < 60 * 12; tick++) {
      world.fixedTick(DT);
      peakBurns = Math.max(peakBurns, world.projectileSystem.getActiveBurnZoneCount());
      peakFrost = Math.max(peakFrost, world.enemySystem.frostPatchCount);
      if (tick % 30 === 0) assertAllFinite(world);
    }

    expect(peakBurns).toBeLessThanOrEqual(14);
    expect(peakFrost).toBeLessThanOrEqual(24);
    expect(peakFrost).toBeGreaterThan(0);
    assertAllFinite(world);
    world.dispose();
  });

  it('produces identical state hashes across two independent Endless wave 40 overlap runs', { timeout: 30_000 }, () => {
    const runOnce = (): { hash: string; wave: number; peakFoes: number } => {
      const events = new EventBus();
      events.muted = true;
      const world = new SimWorld(getLevelById('i45')!, events, {
        modifiers: { ...workshopModifiers(maxedWorkshopRanks()), maxLives: 50_000 },
        heroId: 'mira',
        heroLevel: 20,
        heroSkills: defaultLevel20Skills('mira'),
        seed: 9045,
      });
      world.gold = 30_000;
      const types: readonly TowerType[] = ['archer', 'mortar', 'tesla', 'cannon', 'frost', 'ballista', 'barracks', 'beacon'];
      for (let p = 0; p < world.grid.plotCount; p++) {
        const t = world.placeTowerOnPlot(p, types[p % types.length]) ?? world.placeTowerOnPlot(p, 'archer');
        if (t) {
          world.upgradeTower(t.id);
          world.upgradeTower(t.id);
        }
      }
      world.startEndlessFromStart();
      world.debugSkipToWave(35);
      let peakFoes = 0;
      for (let tick = 0; tick < 60 * 180 && world.waveSystem.currentWaveOneBased < 40; tick++) {
        if (world.waveSystem.canStartNextWave() && world.waveSystem.state !== 'preFirstWave') {
          world.startNextWave();
        }
        if (tick % 60 === 0 && world.enemyPool.getActiveCount() > 0) {
          const lead = world.enemyPool.items[world.enemyPool.getActiveIndex(0)];
          world.castMeteor(lead.x, lead.z);
          world.castOvercharge();
          world.castHeroSkill(0, lead.x, lead.z);
          world.castHeroSkill(1, lead.x, lead.z);
        }
        world.fixedTick(DT);
        const c = world.enemyPool.getActiveCount();
        if (c > peakFoes) peakFoes = c;
      }
      assertAllFinite(world);
      const hash = computeSimStateHash(world);
      const wave = world.waveSystem.currentWaveOneBased;
      world.dispose();
      return { hash, wave, peakFoes };
    };

    const a = runOnce();
    const b = runOnce();
    expect(a.wave).toBe(40);
    expect(a.peakFoes).toBeGreaterThan(200);
    expect(a.hash).toBe(b.hash);
  });

  it('completes a synthetic 22-wave Ch6-scale dense campaign with early-call overlap deterministically', { timeout: 30_000 }, () => {
    const base = getLevelById('i16')!;
    const waves22: WaveDef[] = [];
    let expectedWaveSpawns = 0;
    for (let w = 0; w < 22; w++) {
      const count = 24 + w * 2;
      const laneA = w % 3;
      const laneB = (w + 1) % 3;
      const groups: WaveDef['groups'] = [
        { enemyType: w % 2 === 0 ? 'grunt' : 'runner', count, spawnInterval: 0.02, startDelay: 0, lane: laneA },
        { enemyType: w % 3 === 0 ? 'splitter' : 'duskhound', count: 8 + Math.floor(w / 2), spawnInterval: 0.03, startDelay: 0.05, lane: laneB },
      ];
      if (w >= 4 && w % 3 === 1) {
        groups.push({ enemyType: 'carrier', count: 2, spawnInterval: 0.2, startDelay: 0.2, lane: 0 });
      }
      if (w >= 6 && w % 4 === 2) {
        groups.push({ enemyType: 'rimebeetle', count: 5, spawnInterval: 0.12, startDelay: 0.15, lane: (w + 2) % 3 });
      }
      if (w >= 8 && w % 4 === 3) {
        groups.push({ enemyType: 'veilcaster', count: 2, spawnInterval: 0.3, startDelay: 0.25, lane: laneA });
      }
      if (w === 21) {
        groups.push({ enemyType: 'eclipse_sovereign', count: 1, spawnInterval: 0, startDelay: 0.3, lane: 0 });
      }
      for (const g of groups) expectedWaveSpawns += g.count;
      waves22.push({ clearBonus: 35 + w * 3, groups });
    }

    const run22 = (): { hash: string; totalSpawned: number; totalLeaked: number; peakFoes: number } => {
      const events = new EventBus();
      const world = new SimWorld(
        { ...base, enemyHpScale: 1.6, waveHpGrowth: 0.08, waves: waves22 },
        events,
        {
          modifiers: { ...workshopModifiers(maxedWorkshopRanks()), maxLives: 5000 },
          heroId: 'bran',
          heroLevel: 20,
          heroSkills: defaultLevel20Skills('bran'),
          seed: 6022,
        },
      );
      world.gold = 60_000;
      const mix: readonly TowerType[] = ['archer', 'cannon', 'frost', 'tesla', 'mortar', 'ballista', 'beacon', 'barracks'];
      for (let p = 0; p < world.grid.plotCount; p++) {
        const t = world.placeTowerOnPlot(p, mix[p % mix.length]) ?? world.placeTowerOnPlot(p, 'archer');
        if (t) {
          world.upgradeTower(t.id);
          world.upgradeTower(t.id);
        }
      }

      let totalSpawned = 0;
      let totalLeaked = 0;
      let sovereignSplits = 0;
      let peakFoes = 0;
      events.on('enemySpawned', () => {
        totalSpawned++;
      });
      events.on('enemyLeaked', () => {
        totalLeaked++;
      });
      events.on('sovereignSplit', () => {
        sovereignSplits++;
      });

      world.startNextWave();
      for (let tick = 0; tick < 60 * 300 && world.outcome === 'ongoing'; tick++) {
        if (world.waveSystem.canStartNextWave() && world.waveSystem.state !== 'preFirstWave') {
          world.startNextWave();
        }
        world.fixedTick(DT);
        const c = world.enemyPool.getActiveCount();
        if (c > peakFoes) peakFoes = c;
        if (tick % 120 === 0) assertAllFinite(world);
      }

      expect(world.outcome).toBe('won');
      expect(world.waveSystem.currentWaveOneBased).toBe(22);
      expect(world.enemyPool.getActiveCount()).toBe(0);
      expect(world.enemySystem.pendingSpawnCount).toBe(0);
      expect(sovereignSplits).toBe(1);
      expect(world.enemiesKilledTotal + totalLeaked + sovereignSplits).toBe(totalSpawned);
      expect(totalSpawned).toBeGreaterThanOrEqual(expectedWaveSpawns);
      assertAllFinite(world);
      const hash = computeSimStateHash(world);
      world.dispose();
      return { hash, totalSpawned, totalLeaked, peakFoes };
    };

    const first = run22();
    const second = run22();
    expect(first.peakFoes).toBeGreaterThan(200);
    expect(first.hash).toBe(second.hash);
    expect(first.totalSpawned).toBe(second.totalSpawned);
  });

  it('keeps CompiledPath.nearestPointInto and GroundGraph reachability cache bit-identical across multi-lane paths', () => {
    const level = getLevelById('i16')!;
    const world = new SimWorld(level, new EventBus());
    const paths = [world.groundPath, ...world.extraGroundPaths];
    const graph = new GroundGraph(paths);
    const sampleOut = { x: 0, y: 0, z: 0 };
    const nearestOut = { x: 0, z: 0, dist: 0, distSq: 0, projX: 0, projZ: 0 };

    for (let lane = 0; lane < paths.length; lane++) {
      const path = paths[lane];
      for (let s = 0; s <= 40; s++) {
        const d = (s / 40) * path.totalLength;
        path.sample(d, sampleOut);
        const qx = sampleOut.x + ((s % 5) - 2) * 0.65;
        const qz = sampleOut.z + (((s * 3) % 5) - 2) * 0.65;

        const nd = path.nearestDist(qx, qz);
        path.sample(nd, sampleOut);
        const expectedSq = (qx - sampleOut.x) ** 2 + (qz - sampleOut.z) ** 2;

        nearestOut.x = qx;
        nearestOut.z = qz;
        path.nearestPointInto(nearestOut);
        expect(nearestOut.dist).toBe(nd);
        expect(nearestOut.projX).toBe(sampleOut.x);
        expect(nearestOut.projZ).toBe(sampleOut.z);
        expect(nearestOut.distSq).toBe(expectedSq);
      }
    }

    // Verify repeated reachability queries (cache miss -> cache hit) stay consistent.
    const p0 = { x: 0, y: 0, z: 0 };
    const p1 = { x: 0, y: 0, z: 0 };
    paths[0].sample(paths[0].totalLength * 0.75, p0);
    for (let s = 0; s <= 20; s++) {
      paths[1].sample((s / 20) * paths[1].totalLength, p1);
      const first = graph.isLocallyConnected(p0.x, p0.z, p1.x, p1.z, 7.2);
      const second = graph.isLocallyConnected(p0.x, p0.z, p1.x, p1.z, 7.2);
      expect(second).toBe(first);
    }
    world.dispose();
  });

  it('keeps SpatialHashGrid.pickTarget 2-pass cell-pruning bit-identical across ties, flyers, minRange, borders, and grid sizes', () => {
    const modes: readonly TargetingMode[] = ['first', 'last', 'strongest', 'closest'];
    // Test useRowMask=true (compact 40x40), exact 32-col signed-bit-31 boundary (112x40), and useRowMask=false (wide 160x40).
    for (const [worldW, worldD] of [
      [40, 40],
      [112, 40],
      [160, 40],
    ] as const) {
      const fastHash = new SpatialHashGrid(worldW, worldD, 256);
      const legacyHash = new SpatialHashGrid(worldW, worldD, 256);
      const enemies = Array.from({ length: 140 }, (_, i) => {
        const e = createEnemyEntity(i);
        e.active = true;
        e.uid = i + 1;
        // Include interior points, exact progress ties across cells, same-cell ties, flyers, dead/burrowed, and out-of-bounds clamped points.
        if (i < 12) {
          // Exact progress tie cluster spread across multiple cells and rows
          e.x = -12 + (i % 4) * 5.2;
          e.z = -10 + Math.floor(i / 4) * 5.2;
          e.dist = 42;
          e.totalDist = 100;
          e.hp = 120;
        } else if (i < 20) {
          // Out-of-bounds clamped border enemies
          e.x = i % 2 === 0 ? -worldW : worldW;
          e.z = i % 4 < 2 ? -worldD : worldD;
          e.dist = 95;
          e.totalDist = 100;
          e.hp = 200;
        } else {
          e.x = ((i * 73) % 41) - 20 + ((i % 7) - 3) * 0.13;
          e.z = ((i * 41) % 41) - 20 + ((i % 5) - 2) * 0.17;
          e.dist = (i * 19) % 100;
          e.totalDist = 100;
          e.laneProgressOffset = (i % 3) * 7.5;
          e.hp = 30 + ((i * 37) % 150);
        }
        e.flying = i % 5 === 0;
        // Make some high-progress enemies dead or burrowed to test topBucket fallback
        if (i === 2 || i === 13 || i === 29 || i === 61) e.hp = 0;
        if (i === 5 || i === 31) e.burrowed = true;
        fastHash.insertEnemy(e);
        legacyHash.insert(e.poolIndex, e.x, e.z);
        return e;
      });

      const statsList = [
        getTowerTierStats('archer', 3),
        getTowerTierStats('mortar', 3), // minRange > 0
        getTowerTierStats('cannon', 2),
      ];
      const towerPositions = [
        [0, 0],
        [-10, -8],
        [9.5, 7.5],
        [-worldW * 0.45, -worldD * 0.45],
        [worldW * 0.45, worldD * 0.45],
      ] as const;

      for (const [tx, tz] of towerPositions) {
        for (const stats of statsList) {
          for (const hitsFlyers of [true, false]) {
            for (const mode of modes) {
              const tower: TowerEntity = {
                id: 1,
                col: 0,
                row: 0,
                x: tx,
                z: tz,
                type: 'archer',
                tier: 3,
                totalInvested: 100,
                targetingMode: mode,
                cooldownTimer: 0,
                stunTimer: 0,
                yaw: 0,
                prevYaw: 0,
                targetYaw: 0,
                recoil: 0,
                popAnimTimer: 0,
                totalDamageDealt: 0,
                kills: 0,
                auraRate: 0,
                auraRange: 0,
                shotCount: 0,
              };
              const got = fastHash.pickTarget(tower, stats, enemies, hitsFlyers);
              const want = legacyHash.pickTarget(tower, stats, enemies, hitsFlyers);
              expect(got).toBe(want);
            }
          }
        }
      }
    }
  });

  it('invalidates CombatSystem tower stat cache across upgrades, specializations, rate multipliers, and synthetic IDs', () => {
    const level = getLevelById('i16')!;
    const events = new EventBus();
    events.muted = true;
    const world = new SimWorld(level, events, { seed: 777 });
    world.gold = 10_000;
    const t = world.placeTowerOnPlot(0, 'archer');
    expect(t).not.toBeNull();
    const tower = t!;

    // Warm the cache at T1
    world.fixedTick(DT);
    // Swap towerRateMul reference and verify faster cooldown drain takes effect immediately
    tower.cooldownTimer = 1.0;
    world.combatSystem.towerRateMul = { archer: 2.0 };
    world.combatSystem.update(0.1, world.towers, 1);
    expect(tower.cooldownTimer).toBeCloseTo(0.8, 6);

    // Upgrade T1 -> T2 -> T3 and specialize into T4; verify cached range refreshes immediately
    const t1Range = towerStats(tower).range;
    expect(world.upgradeTower(tower.id)).toBe(true);
    expect(world.upgradeTower(tower.id)).toBe(true);
    const t3Range = towerStats(tower).range;
    expect(t3Range).toBeGreaterThan(t1Range);
    // Place an enemy between T1 and T3 range; T3 must acquire and fire at it right after upgrading
    const foe = world.enemySystem.spawnEnemy('grunt', 1, false, 0);
    expect(foe).not.toBeNull();
    foe!.x = tower.x + (t1Range + t3Range) * 0.5;
    foe!.z = tower.z;
    world.spatialHash.clear();
    world.spatialHash.insertEnemy(foe!);
    tower.cooldownTimer = 0;
    const shotsBefore = tower.shotCount;
    world.combatSystem.update(0.05, world.towers, 1);
    expect(tower.shotCount).toBe(shotsBefore + 1);

    const branch = specializationsFor(tower)[0];
    expect(world.specializeTower(tower.id, branch.id)).toBe(true);
    world.combatSystem.update(0.1, world.towers, 1);

    // Synthetic out-of-range tower IDs (negative and >= 4096) must fall back cleanly without crashing
    const syntheticLow: TowerEntity = { ...tower, id: -5, cooldownTimer: 0.5 };
    const syntheticHigh: TowerEntity = { ...tower, id: 5000, cooldownTimer: 0.5 };
    world.combatSystem.update(0.1, [syntheticLow, syntheticHigh], 1);
    expect(syntheticLow.cooldownTimer).toBeCloseTo(0.3, 6);
    expect(syntheticHigh.cooldownTimer).toBeCloseTo(0.3, 6);
    world.dispose();
  });
});
