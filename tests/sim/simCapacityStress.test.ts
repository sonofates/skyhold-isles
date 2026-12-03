import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import type { EnemyType, TowerType } from '../../src/core/types.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import { defaultLevel20Skills } from '../../src/data/heroes.ts';
import { getLevelById, LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { maxedWorkshopRanks, workshopModifiers } from '../../src/data/workshop.ts';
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
});
