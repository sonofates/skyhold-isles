import { describe, expect, it, vi } from 'vitest';
import { SoundManager } from '../../src/audio/soundManager.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { bindAudio2D } from '../../src/render2d/audio2d.ts';
import { HeroDangerCue } from '../../src/render2d/fx/heroCue.ts';

describe('hero danger warning trigger (fx/heroCue.ts)', () => {
  it('fires once on the hit that crosses into the low band, not while it stays low', () => {
    const c = new HeroDangerCue();
    expect(c.hit(80, 100, 20)).toBe(false);
    expect(c.hit(40, 100, 40)).toBe(false);
    expect(c.hit(25, 100, 15)).toBe(true);
    expect(c.hit(15, 100, 10)).toBe(false);
    expect(c.fired).toBe(1);
  });

  it('re-arms only after the hero was back above the safe mark before a blow (regen emits no event)', () => {
    const c = new HeroDangerCue();
    expect(c.hit(20, 100, 30)).toBe(true);
    // Healed a little (to 45) and hit again: still within the hysteresis gap, no second warning.
    expect(c.hit(25, 100, 20)).toBe(false);
    // Regen back to 70, then one big blow straight into the low band: warns again.
    expect(c.hit(20, 100, 50)).toBe(true);
    expect(c.fired).toBe(2);
  });

  it('stays quiet on the killing blow and re-arms on respawn', () => {
    const c = new HeroDangerCue();
    expect(c.hit(0, 100, 100)).toBe(false);
    expect(c.hit(10, 100, 15)).toBe(true);
    c.reset();
    expect(c.hit(20, 100, 5)).toBe(true);
    expect(c.hit(10, 0, 5)).toBe(false);
  });
});

describe('hero cues routed by bindAudio2D', () => {
  it('voices blows, shots, skills, fall, return and the danger warning, panned at the event', () => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const bus = new EventBus();
    const pan = vi.spyOn(sound, 'setScreenPan');
    const strike = vi.spyOn(sound, 'playHeroStrike');
    const skill = vi.spyOn(sound, 'playHeroSkill');
    const down = vi.spyOn(sound, 'playHeroDown');
    const back = vi.spyOn(sound, 'playHeroBack');
    const danger = vi.spyOn(sound, 'playHeroDanger');
    const stop = bindAudio2D(bus, sound, (x) => (x > 10 ? 1 : -1), () => undefined);
    const atk = {
      heroId: 'bran' as const, mode: 'melee' as const, x: 2, z: 2, targetX: 20, targetZ: 2,
      targetEnemyId: 4, yaw: 0, damage: 12, crit: false, cleave: false,
    };
    bus.emit('heroAttack', atk);
    bus.emit('heroAttack', { ...atk, cleave: true });
    bus.emit('heroAttack', { ...atk, mode: 'ranged', crit: true });
    expect(strike.mock.calls).toEqual([['melee', false], ['ranged', true]]);
    expect(pan).toHaveBeenLastCalledWith(1);
    bus.emit('heroSkillCast', {
      heroId: 'bran', slot: 1, skillId: 'x', x: 2, z: 2, targetX: 3, targetZ: 3, radius: 2, duration: 4,
    });
    expect(skill).toHaveBeenCalledWith(1);
    expect(pan).toHaveBeenLastCalledWith(-1);
    const hurt = { heroId: 'bran' as const, enemyId: 4, x: 2, z: 2, maxHp: 100 };
    bus.emit('heroHit', { ...hurt, hp: 50, damage: 30 });
    bus.emit('heroHit', { ...hurt, hp: 20, damage: 30 });
    bus.emit('heroHit', { ...hurt, hp: 10, damage: 10 });
    expect(danger).toHaveBeenCalledOnce();
    bus.emit('heroDied', { heroId: 'bran', x: 2, z: 2, respawnSec: 10 });
    bus.emit('heroRespawn', { heroId: 'bran', x: 0, z: 0, hp: 100, maxHp: 100 });
    expect(down).toHaveBeenCalledOnce();
    expect(back).toHaveBeenCalledOnce();
    bus.emit('heroHit', { ...hurt, hp: 25, damage: 5 });
    expect(danger).toHaveBeenCalledTimes(2);
    stop();
    bus.emit('heroDied', { heroId: 'bran', x: 2, z: 2, respawnSec: 10 });
    expect(down).toHaveBeenCalledOnce();
    sound.dispose();
  });

  it('acknowledges the move order and voices soldier falls and soaked blows', () => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const bus = new EventBus();
    const order = vi.spyOn(sound, 'playOrder');
    const fall = vi.spyOn(sound, 'playSoldierDown');
    const soak = vi.spyOn(sound, 'playShieldAbsorb');
    const stop = bindAudio2D(bus, sound, () => 0, () => undefined);
    bus.emit('heroMoved', { heroId: 'bran', x: 1, z: 1, targetX: 5, targetZ: 5, waypoints: [] });
    bus.emit('soldierDied', { soldierId: 3, towerId: 1, x: 1, z: 1, respawnSec: 8 });
    bus.emit('shieldAbsorb', { enemyId: 9, amount: 4, x: 1, y: 0, z: 1 });
    expect(order).toHaveBeenCalledOnce();
    expect(fall).toHaveBeenCalledOnce();
    expect(soak).toHaveBeenCalledOnce();
    stop();
    sound.dispose();
  });
});
