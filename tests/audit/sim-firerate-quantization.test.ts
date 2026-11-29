/**
 * Audit repro (it.fails = bug present).
 *
 * CombatSystem.update reloads with `tower.cooldownTimer = 1 / stats.fireRate` (src/sim/combatSystem.ts)
 * after the tick that brought it to 0, so the part of the tick that was left over is dropped and
 * every shot interval is rounded UP to whole 60 Hz ticks. Worse, repeated float subtraction of
 * 1/60 leaves a ~1e-16 remainder on exact multiples, so e.g. a 0.5/s mortar reloads in 121 ticks
 * instead of 120. Net: every tower fires 0.5-5 % slower than its tooltip, more with Overcharge /
 * Beacon (higher effective rates lose more), and Workshop +1/+2 % fire-rate ranks act non-linearly.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import { getTowerTierStats } from '../../src/data/towers.ts';
import type { TowerType } from '../../src/core/types.ts';
import { SimWorld } from '../../src/sim/world.ts';

function shotsPerMinute(type: TowerType, tier: 1 | 2 | 3): number {
  const events = new EventBus();
  const world = new SimWorld(LEVELS[0], events);
  world.gold = 10_000;
  const tower = world.placeTower(4, 3, type)!;
  while (tower.tier < tier) world.upgradeTower(tower.id);
  const dummy = world.enemySystem.spawnEnemy('grunt')!;
  dummy.speed = 0;
  dummy.maxHp = dummy.hp = 1e12;
  world.fixedTick(1 / 60); // inserts the dummy into the spatial hash
  // Park the tower next to the dummy (inside range, outside any min range).
  const st = getTowerTierStats(type, tier);
  tower.x = dummy.x + (st.minRange + st.range) / 2;
  tower.z = dummy.z;
  let shots = 0;
  let first = -1;
  let tick = 0;
  events.on('towerFired', () => {
    shots++;
    if (first < 0) first = tick;
  });
  for (tick = 0; tick < 60 * 62; tick++) {
    world.fixedTick(1 / 60);
    if (first >= 0 && tick - first >= 3600) break;
  }
  return shots - 1; // intervals in 60 s after the first shot
}

describe('audit: tower fire-rate tick quantization', () => {
  it.fails('a tier-3 mortar (0.5 shots/s) fires 30 times a minute', () => {
    expect(getTowerTierStats('mortar', 3).fireRate).toBe(0.5);
    expect(shotsPerMinute('mortar', 3)).toBe(30);
  });

  it.fails('a tier-1 archer fires within one shot of its nominal 1.65/s over a minute', () => {
    const nominal = getTowerTierStats('archer', 1).fireRate * 60;
    expect(Math.abs(shotsPerMinute('archer', 1) - nominal)).toBeLessThanOrEqual(1);
  });
});
