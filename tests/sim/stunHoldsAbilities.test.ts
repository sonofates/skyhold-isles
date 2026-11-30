/**
 * A stun (Bran's Shield Bash, Stone Petals, chain stuns) blocks the Blinker's jump and the Burrower's
 * dive for as long as it lasts (audit #3). The charge keeps building, so a jump or dive that came due
 * during the stun happens the moment the stun ends.
 *
 * Heal / ward pulses and the Dreadnought / Tempest tower jams keep their clocks while stunned: that is
 * a design call (docs/audit-logic.md U1). Holding them moved the campaign windows a lot (the boss jam
 * alone took Lanternseed i12 from 9 lives lost to 0), and a defer still put 9 islands out of their
 * windows, so it stays as it was; the codex states the rule on those foes' cards. Boss HP-phase triggers
 * still fire while stunned, and bosses take half the stun duration.
 */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { LEVELS } from '../../src/data/levels/index.ts';
import type { EnemyType } from '../../src/core/types.ts';
import type { EnemyEntity } from '../../src/sim/entities.ts';
import { SimWorld } from '../../src/sim/world.ts';

const DT = 1 / 60;

function setup(): { w: SimWorld; events: EventBus } {
  const events = new EventBus();
  const w = new SimWorld(LEVELS[0], events);
  w.gold = 10_000;
  return { w, events };
}

function spawnStill(w: SimWorld, type: EnemyType): EnemyEntity {
  const e = w.enemySystem.spawnEnemy(type)!;
  e.speed = 0;
  return e;
}

function ticks(w: SimWorld, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) w.fixedTick(DT);
}

describe('stun blocks movement abilities', () => {
  it('a stunned Blinker jumps only once the stun ends', () => {
    const { w } = setup();
    const b = spawnStill(w, 'blinker');
    b.dist = 3;
    w.fixedTick(DT);
    b.abilityTimer = 0.05; // due right now
    w.enemySystem.applyStun(b, 1);
    const before = b.dist;
    ticks(w, 0.9);
    expect(b.stunTimer).toBeGreaterThan(0);
    expect(b.dist).toBe(before);
    ticks(w, 0.2);
    expect(b.stunTimer).toBe(0);
    expect(b.dist).toBeGreaterThan(before + 4);
  });

  it('a stunned Burrower dives only once the stun ends', () => {
    const { w } = setup();
    const e = spawnStill(w, 'burrower');
    e.dist = 3;
    w.fixedTick(DT);
    e.abilityTimer = 0.05;
    w.enemySystem.applyStun(e, 1);
    ticks(w, 0.9);
    expect(e.stunTimer).toBeGreaterThan(0);
    expect(e.burrowed).toBe(false);
    ticks(w, 0.2);
    expect(e.stunTimer).toBe(0);
    expect(e.burrowed).toBe(true);
  });
});

describe('stun leaves pulse and jam clocks running (U1 design call)', () => {
  it('a stunned healer still heals', () => {
    const { w } = setup();
    const healer = spawnStill(w, 'healer');
    const ally = spawnStill(w, 'grunt');
    ally.maxHp = 1000;
    ally.hp = 100;
    w.fixedTick(DT);
    healer.healTimer = 0.05;
    w.enemySystem.applyStun(healer, 3);
    ticks(w, 1);
    expect(healer.stunTimer).toBeGreaterThan(0);
    expect(ally.hp).toBeGreaterThan(100);
  });

  it('a stunned warden still shields its allies', () => {
    const { w } = setup();
    const warden = spawnStill(w, 'warden');
    const ally = spawnStill(w, 'grunt');
    w.fixedTick(DT);
    ally.shield = 0;
    warden.abilityTimer = 0.05;
    w.enemySystem.applyStun(warden, 3);
    ticks(w, 1);
    expect(warden.stunTimer).toBeGreaterThan(0);
    expect(ally.shield).toBeGreaterThan(0);
  });

  it('a stunned Tempest still thunderclaps towers in its last phase', () => {
    const { w, events } = setup();
    const tower = w.placeTower(4, 3, 'archer')!;
    const boss = spawnStill(w, 'tempest');
    w.fixedTick(DT);
    tower.x = boss.x + 1;
    tower.z = boss.z;
    boss.bossPhase = 2;
    boss.hp = Math.floor(boss.maxHp * 0.2);
    let jams = 0;
    events.on('bossPulse', () => {
      jams++;
    });
    boss.abilityTimer = 0.05;
    w.enemySystem.applyStun(boss, 4);
    ticks(w, 0.5);
    expect(boss.stunTimer).toBeGreaterThan(0);
    expect(jams).toBe(1);
  });

  it('a stunned Dreadnought still jams towers on its clock', () => {
    const { w, events } = setup();
    const tower = w.placeTower(4, 3, 'archer')!;
    const boss = spawnStill(w, 'boss');
    w.fixedTick(DT);
    tower.x = boss.x + 1;
    tower.z = boss.z;
    let jams = 0;
    events.on('bossPulse', () => {
      jams++;
    });
    boss.bossPulseTimer = 0.05;
    w.enemySystem.applyStun(boss, 4); // bosses take half: 2 s
    expect(boss.stunTimer).toBeCloseTo(2, 6);
    ticks(w, 0.5);
    expect(jams).toBe(1);
  });

  it('boss HP-phase triggers still fire while stunned (Dreadnought escorts)', () => {
    const { w } = setup();
    const boss = spawnStill(w, 'boss');
    w.fixedTick(DT);
    w.enemySystem.applyStun(boss, 4);
    const before = w.enemyPool.getActiveCount();
    boss.hp = Math.floor(boss.maxHp * 0.45);
    w.fixedTick(DT);
    expect(boss.stunTimer).toBeGreaterThan(0);
    expect(boss.bossSummonedEscorts).toBe(true);
    expect(w.enemyPool.getActiveCount()).toBe(before + 2);
  });
});
