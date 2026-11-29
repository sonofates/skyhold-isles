/**
 * Audit probe: does a stunned Blinker blink / a stunned Burrower dive?
 * Run: node --import tsx scripts/audit/probeStunAbilities.ts  (exit 1 = yes, bug present)
 */
import { EventBus } from '../../src/core/eventBus.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import { SimWorld } from '../../src/sim/world.ts';

const w = new SimWorld(LEVELS[0], new EventBus());
const b = w.enemySystem.spawnEnemy('blinker')!;
w.fixedTick(1 / 60);
b.abilityTimer = 0.05;
w.enemySystem.applyStun(b, 2);
const before = b.dist;
for (let i = 0; i < 60; i++) w.fixedTick(1 / 60);
process.stdout.write(`blinker: stun left ${b.stunTimer.toFixed(2)} s, dist ${before.toFixed(2)} -> ${b.dist.toFixed(2)}\n`);

const w2 = new SimWorld(LEVELS[0], new EventBus());
const e = w2.enemySystem.spawnEnemy('burrower')!;
e.dist = 3;
w2.fixedTick(1 / 60);
e.abilityTimer = 0.05;
w2.enemySystem.applyStun(e, 2);
for (let i = 0; i < 30; i++) w2.fixedTick(1 / 60);
process.stdout.write(`burrower: stun left ${e.stunTimer.toFixed(2)} s, burrowed=${e.burrowed}\n`);
process.exit(b.dist !== before || e.burrowed ? 1 : 0);
