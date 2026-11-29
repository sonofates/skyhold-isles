/**
 * A stun (Bran's Shield Bash) holds every timed foe ability, not just movement: the healer's heal
 * pulse, the Aegis Warden's ward pulse and the Dreadnought / Tempest tower jams wait until the stun
 * ends. Boss HP-phase triggers (Dreadnought escorts at 50 %) still fire while stunned, and bosses
 * keep taking half the stun duration.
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

describe('stun holds timed foe abilities', () => {
  it('a stunned healer does not heal until the stun ends', () => {
    for (const stunned of [false, true]) {
      const { w } = setup();
      const healer = spawnStill(w, 'healer');
      const ally = spawnStill(w, 'grunt');
      ally.maxHp = 1000;
      ally.hp = 100;
      w.fixedTick(DT);
      healer.healTimer = 0.05;
      if (stunned) w.enemySystem.applyStun(healer, 3);
      ticks(w, 1);
      if (stunned) {
        expect(healer.stunTimer).toBeGreaterThan(0);
        expect(ally.hp).toBe(100);
      } else {
        expect(ally.hp).toBeGreaterThan(100);
      }
    }
  });

  it('the heal clock resumes after the stun', () => {
    const { w } = setup();
    const healer = spawnStill(w, 'healer');
    const ally = spawnStill(w, 'grunt');
    ally.maxHp = 1000;
    ally.hp = 100;
    w.fixedTick(DT);
    healer.healTimer = 0.05;
    w.enemySystem.applyStun(healer, 0.5);
    ticks(w, 0.75);
    expect(healer.stunTimer).toBe(0);
    expect(ally.hp).toBeGreaterThan(100);
  });

  it('a stunned Aegis Warden does not ward its allies', () => {
    for (const stunned of [false, true]) {
      const { w } = setup();
      const warden = spawnStill(w, 'warden');
      const ally = spawnStill(w, 'grunt');
      w.fixedTick(DT);
      warden.abilityTimer = 0.05;
      ally.shield = 0;
      if (stunned) w.enemySystem.applyStun(warden, 3);
      ticks(w, 1);
      expect(ally.shield > 0).toBe(!stunned);
    }
  });

  function jamSetup(type: 'boss' | 'tempest'): { w: SimWorld; boss: EnemyEntity; jams: () => number } {
    const { w, events } = setup();
    const tower = w.placeTower(4, 3, 'archer')!;
    const boss = spawnStill(w, type);
    w.fixedTick(DT);
    tower.x = boss.x + 1;
    tower.z = boss.z;
    let jams = 0;
    events.on('bossPulse', () => {
      jams++;
    });
    if (type === 'tempest') {
      boss.bossPhase = 2; // enraged: thunderclaps on its ability clock
      boss.abilityTimer = 0.05;
    } else {
      boss.bossPulseTimer = 0.05;
    }
    return { w, boss, jams: () => jams };
  }

  for (const type of ['boss', 'tempest'] as const) {
    it(`a stunned ${type === 'boss' ? 'Dreadnought' : 'Tempest Colossus'} does not jam towers`, () => {
      const control = jamSetup(type);
      ticks(control.w, 0.5);
      expect(control.jams()).toBe(1);

      const held = jamSetup(type);
      held.w.enemySystem.applyStun(held.boss, 4); // bosses take half: 2 s
      expect(held.boss.stunTimer).toBeCloseTo(2, 6);
      ticks(held.w, 1.5);
      expect(held.jams()).toBe(0);
      ticks(held.w, 1);
      expect(held.boss.stunTimer).toBe(0);
      expect(held.jams()).toBe(1);
    });
  }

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
