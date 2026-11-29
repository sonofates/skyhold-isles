/**
 * Audit repro (it.fails = bug present).
 *
 * EnemySystem.update gates the Blinker teleport and the Burrower dive only on `frozenTimer`
 * (Frost Lantern), not on `stunTimer` (src/sim/enemySystem.ts, `updateBurrow` / `updateBlink`
 * calls in the movement pass). A foe stunned by Bran's Shield Bash (heroSystem `applyStun`) stops
 * walking but keeps its ability clock running: a stunned Blinker still jumps 4.5 units down the
 * road, a stunned Burrower still dives (and is immune while under). Every other caster holds or is
 * interrupted while stunned (hexer, reedpiper, veilcaster).
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import { SimWorld } from '../../src/sim/world.ts';

function world(): SimWorld {
  return new SimWorld(LEVELS[0], new EventBus());
}

describe('audit: stunned foes keep using movement abilities', () => {
  it.fails('a stunned Blinker does not teleport while the stun lasts', () => {
    const w = world();
    const b = w.enemySystem.spawnEnemy('blinker')!;
    w.fixedTick(1 / 60);
    b.abilityTimer = 0.05; // its next blink is due right now
    w.enemySystem.applyStun(b, 2);
    const before = b.dist;
    for (let i = 0; i < 60; i++) w.fixedTick(1 / 60); // 1 s, still stunned
    expect(b.stunTimer).toBeGreaterThan(0);
    expect(b.dist).toBe(before);
  });

  it.fails('a stunned Burrower does not dive underground while the stun lasts', () => {
    const w = world();
    const e = w.enemySystem.spawnEnemy('burrower')!;
    e.dist = 3; // well clear of the goal margin
    w.fixedTick(1 / 60);
    e.abilityTimer = 0.05;
    w.enemySystem.applyStun(e, 2);
    for (let i = 0; i < 30; i++) w.fixedTick(1 / 60);
    expect(e.stunTimer).toBeGreaterThan(0);
    expect(e.burrowed).toBe(false);
  });
});
