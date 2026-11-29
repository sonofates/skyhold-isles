/**
 * Audit probe: measured shots per minute vs nominal fire rate for every attacking tower tier.
 * Run: node --import tsx scripts/audit/probeFireRate.ts  (exit 1 = some tower is >1 % slow)
 */
import { EventBus } from '../../src/core/eventBus.ts';
import type { TowerType } from '../../src/core/types.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import { getTowerTierStats, TOWER_DEFS } from '../../src/data/towers.ts';
import { SimWorld } from '../../src/sim/world.ts';

function measure(type: TowerType, tier: 1 | 2 | 3): number {
  const events = new EventBus();
  const world = new SimWorld(LEVELS[0], events);
  world.gold = 10_000;
  const tower = world.placeTower(4, 3, type);
  if (!tower) return NaN;
  while (tower.tier < tier) world.upgradeTower(tower.id);
  const dummy = world.enemySystem.spawnEnemy('grunt')!;
  dummy.speed = 0;
  dummy.maxHp = dummy.hp = 1e12;
  world.fixedTick(1 / 60);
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
  return shots - 1;
}

let worst = 0;
for (const type of Object.keys(TOWER_DEFS) as TowerType[]) {
  if (TOWER_DEFS[type].role !== 'attack') continue;
  for (const tier of [1, 2, 3] as const) {
    const nominal = getTowerTierStats(type, tier).fireRate * 60;
    const got = measure(type, tier);
    const loss = (1 - got / nominal) * 100;
    worst = Math.max(worst, loss);
    process.stdout.write(`${type} T${tier}: nominal ${nominal.toFixed(1)}/min, measured ${got}/min (${loss.toFixed(1)} % slow)\n`);
  }
}
process.exit(worst > 1 ? 1 : 0);
