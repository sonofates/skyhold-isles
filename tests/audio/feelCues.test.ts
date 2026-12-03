import { describe, expect, it, vi } from 'vitest';
import { SoundManager } from '../../src/audio/soundManager.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import type { GameSettings } from '../../src/core/types.ts';

const SETTINGS = { masterVolume: 0.65, muted: false, cameraShake: true, damageNumbers: true, quality: 'high' } as GameSettings;

describe('sky6-feel audio cues', () => {
  it('blows the war horn on the island’s last wave only (not in endless, not on one-wave islands)', () => {
    const sm = new SoundManager({ ...SETTINGS });
    const horn = vi.spyOn(sm, 'playFinalWaveHorn');
    const bus = new EventBus();
    sm.bindEvents(bus);
    bus.emit('waveStarted', { waveIndex: 0, totalWaves: 5, earlyBonus: 0 });
    bus.emit('waveStarted', { waveIndex: 3, totalWaves: 5, earlyBonus: 0 });
    expect(horn).not.toHaveBeenCalled();
    bus.emit('waveStarted', { waveIndex: 4, totalWaves: 5, earlyBonus: 0 });
    expect(horn).toHaveBeenCalledTimes(1);
    bus.emit('waveStarted', { waveIndex: 9, totalWaves: 10, earlyBonus: 0, endless: true });
    bus.emit('waveStarted', { waveIndex: 0, totalWaves: 1, earlyBonus: 0 });
    expect(horn).toHaveBeenCalledTimes(1);
  });

  it('the feel cues are safe before audio is unlocked', () => {
    const sm = new SoundManager({ ...SETTINGS });
    expect(() => {
      sm.playWaveClear();
      sm.playCastleHit(true);
      sm.playBossArrive();
      sm.playArmorClink();
      sm.playMultiKill();
      sm.playFinalBlow();
      sm.playFinalWaveHorn();
      sm.playCoinLand(0);
      sm.playCoinLand(99);
      sm.playGateAlarm();
      sm.playBossStep();
      sm.playCountdownTick(3);
      sm.playCountdownTick(1);
    }).not.toThrow();
  });
});
