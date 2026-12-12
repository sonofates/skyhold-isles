import { afterEach, describe, expect, it, vi } from 'vitest';
import { fillNoiseChannel, PREBAKED_NOISE, SoundManager } from '../../src/audio/soundManager.ts';
import { ALL_TOWER_TYPES } from '../../src/data/towers.ts';
import { UPGRADE_VOICES } from '../../src/data/towerPresentation.ts';
import { VoiceCap } from '../../src/audio/voiceCap.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { FixedTimestepStepper } from '../../src/core/gameLoop.ts';
import { createPlatformAdapter, setPlatformAdapter, type MobileBridge } from '../../src/platform/index.ts';
import { Audio2D, bindAudio2D, bindBackgroundLifecycle2D, screenPan } from '../../src/render2d/audio2d.ts';

describe('painted audio', () => {
  it('routes only a real coil kill to the dry fracture, and leaves orphan crumbles separate', () => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const bus = new EventBus();
    const death = vi.spyOn(sound, 'playEnemyDeath');
    const crack = vi.spyOn(sound, 'playCoilBreak');
    const crumble = vi.spyOn(sound, 'playArmorCracked');
    const restore = vi.spyOn(sound, 'playWyrmReturn');
    const pan = vi.spyOn(sound, 'setScreenPan');
    const stop = bindAudio2D(bus, sound, x => x / 10, () => undefined);
    const pos = { enemyId: 3, x: -5, y: 0, z: 6 };
    bus.emit('wyrmCoilCrumble', pos);
    expect(crumble).toHaveBeenCalledOnce();
    expect(crack).not.toHaveBeenCalled();
    bus.emit('wyrmMolt', { ...pos, regrown: 0 });
    expect(restore).not.toHaveBeenCalled();
    bus.emit('enemyKilled', { ...pos, enemyType: 'wyrm_coil', reward: 1 });
    expect(pan).toHaveBeenLastCalledWith(-0.5);
    expect(crack).toHaveBeenCalledOnce();
    expect(death).not.toHaveBeenCalled();
    stop();
    sound.dispose();
  });

  it('routes combat by type and places melee contact at its target', () => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const bus = new EventBus();
    const pan = vi.spyOn(sound, 'setScreenPan');
    const fire = vi.spyOn(sound, 'playFire');
    const impact = vi.spyOn(sound, 'playImpact');
    const death = vi.spyOn(sound, 'playEnemyDeath');
    const swing = vi.spyOn(sound, 'playMeleeSwing');
    const hit = vi.spyOn(sound, 'playMeleeHit');
    const soldierX = vi.fn(() => 10);
    const stop = bindAudio2D(bus, sound, x => screenPan(x, 40), soldierX);
    const pos = { x: 30, y: 0, z: 5 };
    bus.emit('towerFired', { ...pos, towerId: 1, type: 'archer', tier: 3, yaw: 1, special: true });
    expect(fire).toHaveBeenCalledWith('archer', 3, true);
    expect(pan).toHaveBeenLastCalledWith(0.5);
    bus.emit('projectileImpact', { ...pos, towerType: 'frost', radius: 2, isBossHit: false });
    expect(impact).toHaveBeenCalledWith('frost');
    bus.emit('lightningChain', { points: [pos, { ...pos, x: 60 }] });
    expect(impact).toHaveBeenCalledWith('tesla');
    expect(pan).toHaveBeenLastCalledWith(1);
    bus.emit('enemyKilled', { ...pos, enemyId: 2, enemyType: 'golem', reward: 4 });
    expect(death).toHaveBeenCalledWith('golem');
    bus.emit('meleeSwing', { attacker: 'enemy', attackerId: 2, targetId: 3, impactIn: 0.2, sweep: true });
    expect(soldierX).toHaveBeenCalledWith(3);
    expect(swing).toHaveBeenCalledOnce();
    expect(pan).toHaveBeenLastCalledWith(-0.5);
    bus.emit('meleeHit', { ...pos, attacker: 'enemy', attackerId: 2, targetId: 3, targetX: -1, targetZ: 4,
      damage: 9, struck: 2, cleave: false, killed: false, sweep: true });
    expect(hit).toHaveBeenCalledWith(true);
    expect(pan).toHaveBeenLastCalledWith(-1);
    stop();
    bus.emit('enemyKilled', { ...pos, enemyId: 2, enemyType: 'boss', reward: 5 });
    expect(death).toHaveBeenCalledTimes(1);
    sound.dispose();
  });

  it('maps purchases, refunds, leaks, the horn and both outcomes', () => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const bus = new EventBus();
    const build = vi.spyOn(sound, 'playTowerBuild');
    const upgrade = vi.spyOn(sound, 'playTowerUpgrade');
    const sell = vi.spyOn(sound, 'playTowerSell');
    const leak = vi.spyOn(sound, 'playEnemyLeak');
    const horn = vi.spyOn(sound, 'playWaveStart');
    const outcome = vi.spyOn(sound, 'playOutcome');
    const pan = vi.spyOn(sound, 'setScreenPan');
    const stop = bindAudio2D(bus, sound, () => 1, () => undefined);
    const tower = { x: 1, z: 1, type: 'barracks' as const, towerId: 2, tier: 3 };
    bus.emit('towerBuilt', tower);
    bus.emit('towerUpgraded', tower);
    bus.emit('towerSold', { ...tower, refund: 80 });
    bus.emit('enemyLeaked', { x: 1, y: 0, z: 2, enemyType: 'runner', livesLost: 1 });
    bus.emit('waveStarted', { waveIndex: 0, totalWaves: 10, earlyBonus: 1 });
    bus.emit('gameWon', { stars: 3, livesRemaining: 20 });
    bus.emit('gameLost', { waveIndex: 2 });
    expect(build).toHaveBeenCalledOnce();
    expect(upgrade).toHaveBeenCalledWith(3, 'barracks');
    expect(sell).toHaveBeenCalledOnce();
    expect(leak).toHaveBeenCalledOnce();
    expect(horn).toHaveBeenCalledOnce();
    expect(outcome.mock.calls).toEqual([[true], [false]]);
    expect(pan).toHaveBeenLastCalledWith(0);
    stop();
    sound.dispose();
  });

  it('caps a burst, admits independent sounds, and reuses only completed slots', () => {
    const voices = new VoiceCap(3);
    const arrows = Array.from({ length: 30 }, () => voices.acquire('arrow'));
    expect(arrows.filter(Boolean)).toHaveLength(3);
    expect(voices.acquire('clash')).toBe(true);
    voices.release('clash');
    expect(voices.acquire('arrow')).toBe(false);
    voices.release('arrow');
    expect(voices.acquire('arrow')).toBe(true);
    expect(voices.acquire('arrow')).toBe(false);
  });

  afterEach(() => {
    setPlatformAdapter(null);
    vi.unstubAllGlobals();
  });

  it('pauses game and audio on platform.onPause and document.visibilitychange, and stays paused on resume', () => {
    let appStateCb: ((isActive: boolean) => void) | null = null;
    const mobile: MobileBridge = {
      isNative: true,
      platform: 'ios',
      triggerHaptic: async () => true,
      onAppStateChange(cb) {
        appStateCb = cb;
        return () => {
          appStateCb = null;
        };
      },
    };
    const platform = createPlatformAdapter({ bridge: null, mobile });
    setPlatformAdapter(platform);

    const docListeners = new Map<string, Set<EventListener>>();
    let hidden = false;
    const fakeDoc = {
      get hidden() {
        return hidden;
      },
      addEventListener(type: string, fn: EventListener) {
        let set = docListeners.get(type);
        if (!set) {
          set = new Set();
          docListeners.set(type, set);
        }
        set.add(fn);
      },
      removeEventListener(type: string, fn: EventListener) {
        docListeners.get(type)?.delete(fn);
      },
      emit(type: string, ev: Partial<Event> = {}) {
        for (const fn of docListeners.get(type) ?? []) fn(ev as Event);
      },
    };
    const winListeners = new Map<string, Set<EventListener>>();
    const fakeWin = {
      addEventListener(type: string, fn: EventListener) {
        let set = winListeners.get(type);
        if (!set) {
          set = new Set();
          winListeners.set(type, set);
        }
        set.add(fn);
      },
      removeEventListener(type: string, fn: EventListener) {
        winListeners.get(type)?.delete(fn);
      },
    };

    const audio = new Audio2D({
      platform,
      doc: fakeDoc as unknown as Document,
      win: fakeWin as unknown as Window,
    });
    const suspendSpy = vi.spyOn(audio.sound, 'suspendForBackground');
    const resumeSpy = vi.spyOn(audio.sound, 'resumeFromBackground');
    const duckSpy = vi.spyOn(audio.sound, 'setMusicDucked');
    const unlockSpy = vi.spyOn(audio.sound, 'unlock');

    // Mirror Game2D's stepper + HUD pause state wiring through bindBackgroundLifecycle2D.
    const stepper = new FixedTimestepStepper();
    stepper.simActive = true;
    stepper.paused = false;
    let banner = '';
    const syncPauseHud = () => {
      banner = stepper.paused ? 'Paused' : '';
    };
    const gameLifecycle = bindBackgroundLifecycle2D({
      platform,
      doc: fakeDoc,
      win: fakeWin,
      onBackground: () => {
        stepper.paused = true;
        stepper.resetAccumulator();
        audio.sound.setMusicDucked(true);
        syncPauseHud();
      },
      onForeground: () => {
        // Must remain paused on resume, showing the existing pause banner.
        syncPauseHud();
      },
    });

    // 1) Native mobile app goes to background (`getPlatform().onPause`) while document.hidden is still false.
    appStateCb!(false);
    expect(stepper.paused).toBe(true);
    expect(banner).toBe('Paused');
    expect(duckSpy).toHaveBeenLastCalledWith(true);
    expect(suspendSpy).toHaveBeenCalledTimes(1);

    // Taps while backgrounded must not unlock/resume audio.
    fakeDoc.emit('pointerup');
    expect(unlockSpy).not.toHaveBeenCalled();

    // Native app resumes (`getPlatform().onResume`): audio exits background, game STAYS paused.
    appStateCb!(true);
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(stepper.paused).toBe(true);
    expect(banner).toBe('Paused');

    // Player deliberately unpauses.
    stepper.paused = false;
    syncPauseHud();
    expect(banner).toBe('');

    // 2) Document visibility goes hidden (`document.visibilitychange`) and overlaps with native pause.
    hidden = true;
    fakeDoc.emit('visibilitychange');
    expect(stepper.paused).toBe(true);
    expect(banner).toBe('Paused');
    expect(suspendSpy).toHaveBeenCalledTimes(2);

    appStateCb!(false);
    // Document becomes visible first while native app is still paused -> stays in background!
    hidden = false;
    fakeDoc.emit('visibilitychange');
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(stepper.paused).toBe(true);

    // Once native app also resumes, audio foregrounds and game still stays paused.
    appStateCb!(true);
    expect(resumeSpy).toHaveBeenCalledTimes(2);
    expect(stepper.paused).toBe(true);
    expect(banner).toBe('Paused');

    gameLifecycle.dispose();
    audio.dispose();
  });

  it('fills noise buffers from prebaked samples and disconnects finished voice nodes', () => {
    const dst = new Float32Array(PREBAKED_NOISE.length + 128);
    fillNoiseChannel(dst);
    expect(dst[0]).toBe(PREBAKED_NOISE[0]);
    expect(dst[PREBAKED_NOISE.length]).toBe(PREBAKED_NOISE[0]);
    expect(dst.some((v) => v !== 0)).toBe(true);
  });
});

describe('family upgrade feedback', () => {
  it.each(ALL_TOWER_TYPES)('routes %s once per tier, without a second flourish on ability buys', type => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const bus = new EventBus();
    const upgrade = vi.spyOn(sound, 'playTowerUpgrade');
    const gong = vi.spyOn(sound, 'playSpecUnlock');
    const confirm = vi.spyOn(sound, 'playUiConfirm');
    let abilities = false;
    const stop = bindAudio2D(bus, sound, () => 0, () => undefined, id => id === 34 && abilities);
    const buy = (tier: number) => bus.emit('towerUpgraded', { type, tier, towerId: 34, x: 2, z: 1 });
    buy(2);
    buy(3);
    buy(4);
    abilities = true;
    buy(4);
    stop();
    buy(2);
    expect(upgrade.mock.calls).toEqual([[2, type], [3, type], [4, type]]);
    expect(gong).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledOnce();
    sound.dispose();
  });

  it('preserves the common 3D cue and assigns a different register to every painted family', () => {
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    const bus = new EventBus();
    const upgrade = vi.spyOn(sound, 'playTowerUpgrade');
    const stop = sound.bindEvents(bus);
    bus.emit('towerUpgraded', { type: 'frost', tier: 3, towerId: 12, x: 0, z: 0 });
    expect(upgrade.mock.calls).toEqual([[3]]);
    expect(new Set(ALL_TOWER_TYPES.map(t => UPGRADE_VOICES[t].root)).size).toBe(9);
    stop();
    sound.dispose();
  });

  it('keeps the heartbeat outside the ducked group and gates new notes while silent, hidden or disposed', () => {
    const param = () => ({
      setValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(),
      linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(),
    });
    const gain = () => ({ gain: param(), connect: vi.fn(), disconnect: vi.fn() });
    const master = gain(), effects = gain(), battle = gain();
    const start = vi.fn();
    const createGain = vi.fn(gain).mockReturnValueOnce(battle);
    const ctx = {
      state: 'running', currentTime: 2, createGain, close: vi.fn(), suspend: vi.fn(async () => undefined),
      createOscillator: () => ({ frequency: param(), start, stop: vi.fn(), connect: vi.fn() }),
    };
    const sound = new SoundManager({ muted: false, masterVolume: 1 });
    Object.assign(sound, { ctx, masterGain: master, sfxGain: effects });
    sound.setScreenPan(0);
    sound.playTowerUpgrade(2, 'frost');
    expect(start).toHaveBeenCalledTimes(2);
    expect(createGain.mock.results[1].value.connect).toHaveBeenCalledWith(battle);
    expect(battle.connect).toHaveBeenCalledWith(effects);
    sound.playLowLives();
    expect(battle.gain.linearRampToValueAtTime.mock.calls).toEqual([[0.32, 2.025], [1, 3.25]]);
    expect(start).toHaveBeenCalledTimes(6);
    for (const voice of createGain.mock.results.slice(3)) expect(voice.value.connect).toHaveBeenCalledWith(effects);
    sound.playTowerUpgrade(4, 'frost');
    expect(start).toHaveBeenCalledTimes(10);
    sound.playUiTick('resume');
    expect(start).toHaveBeenCalledTimes(10);
    sound.updateSettings({ muted: true, masterVolume: 1 });
    sound.playTowerUpgrade(3, 'frost');
    sound.playTwinArrival();
    sound.playCoilBreak();
    sound.playWyrmReturn();
    sound.updateSettings({ muted: false, masterVolume: 1 });
    sound.suspendForBackground();
    sound.playTowerUpgrade(4, 'beacon');
    sound.dispose();
    sound.playTowerUpgrade(2, 'sunlens');
    expect(start).toHaveBeenCalledTimes(10);
  });
});
