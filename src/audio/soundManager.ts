import { TOWER_PRESENTATION_2D, UPGRADE_VOICES } from '../data/towerPresentation.ts';
import type { EventBus, GameEventMap } from '../core/eventBus.ts';
import type { EnemyType, GameSettings, TowerType } from '../core/types.ts';
import { ENEMY_DEFS } from '../data/enemies.ts';
import { MusicEngine } from './music/musicEngine.ts';
import type { MusicScene } from './music/sequencer.ts';
import { getMusicVolume, getSfxVolume, onMusicVolumeChange, onSfxVolumeChange } from './musicPrefs.ts';
import { VoiceCap } from './voiceCap.ts';

type MixerSettings = Pick<GameSettings, 'muted' | 'masterVolume'>;

// Pitch of the falling death note for each painted enemy, in Hz.
const DEATH_PITCH: Record<EnemyType, number> = {
  grunt: 230, runner: 330, brute: 125, flyer: 490, healer: 620,
  splitter: 400, warden: 175, burrower: 145, carrier: 270, blinker: 720,
  golem: 100, mite: 570, hexer: 370, tempest: 82, boss: 70,
  bellrunner: 440, kilnback: 115, reedpiper: 520, draftwing: 680,
  rimebeetle: 600, sledguard: 140, glacier_warden: 76,
  duskhound: 380, veilcaster: 300, eclipse_sovereign: 62, eclipse_shade: 88,
  mirage: 470, glasswing: 760, dune_wyrm: 58, mirage_double: 940, wyrm_coil: 105,
};

const FIRE_INTERVAL_MS: Partial<Record<TowerType, number>> = {
  archer: 65, cannon: 90, frost: 80, tesla: 85, mortar: 140, ballista: 110,
  // [sky6-tower] Sun Lens: the lock-on hum (one per new target, not per pulse).
  sunlens: 140,
};

/** Pre-baked white-noise samples (xorshift32) copied into AudioBuffers off the gesture hot path. */
export const PREBAKED_NOISE: Float32Array = (() => {
  const out = new Float32Array(48_000);
  let s = 0x6d2b79f5;
  for (let i = 0; i < out.length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    out[i] = ((s >>> 0) / 0x80000000) - 1;
  }
  return out;
})();

export function fillNoiseChannel(dst: Float32Array): void {
  let offset = 0;
  while (offset < dst.length) {
    const chunk = Math.min(PREBAKED_NOISE.length, dst.length - offset);
    dst.set(PREBAKED_NOISE.subarray(0, chunk), offset);
    offset += chunk;
  }
}

/** [sky6-feel] Bonus coin landing ticks: C6 major scale upward (playCoinLand). */
const COIN_LAND_HZ = [1046, 1175, 1318, 1397, 1568, 1760, 1976] as const;

export class SoundManager {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  /** Sound effects only (music bypasses it): Settings → Audio → Effects. */
  private battleGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private settings: MixerSettings;
  private background = false;
  private panBucket: number | null = null;
  private readonly panners: StereoPannerNode[] = [];
  private readonly voices = new VoiceCap(6);
  private voiceTag = '';
  private readonly lastPlayedMs = new Map<string, number>();
  /** Per-call voicing set by playFire/playImpact: random pitch jitter, tier pitch multiplier, tier volume. */
  private jitter = 0;
  private pitchMul = 1;
  private volMul = 1;

  /** Procedural soundtrack + ambience (created with the AudioContext on the first user gesture). */
  private music: MusicEngine | null = null;
  private musicLevelId: string | null = null;
  private musicScene: MusicScene = 'menu';
  private musicDucked = false;
  private readonly unsubMusicVolume: () => void;
  private readonly unsubSfxVolume: () => void;

  constructor(initialSettings: MixerSettings) {
    this.settings = { ...initialSettings };
    this.unsubMusicVolume = onMusicVolumeChange(() => this.syncMusic());
    this.unsubSfxVolume = onSfxVolumeChange(() => this.applySfxVolume());
  }

  unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.applyVolume();
      // Soft limiter so dense late waves (many towers + impacts at once) never clip.
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.knee.value = 12;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.15;
      this.masterGain.connect(limiter);
      limiter.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.applySfxVolume();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.music = new MusicEngine(this.ctx, this.masterGain, this.noiseBuffer);
      this.syncMusic();
    }
    if (this.ctx && !this.background && this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
    }
  }

  /**
   * Which island tune to play and the scene: `menu` (showcase), `build` (calm, between waves), `wave`, `boss`, `end`.
   * Call with `build` when a level loads and `menu` when leaving play, so a scene never outlives its level.
   */
  setMusicContext(levelId: string | null, scene: MusicScene): void {
    this.musicLevelId = levelId ?? this.musicLevelId;
    this.musicScene = scene;
    this.syncMusic();
  }

  /** Pause menu / modals: duck the music under the UI. */
  setMusicDucked(ducked: boolean): void {
    if (ducked === this.musicDucked) return;
    this.musicDucked = ducked;
    this.syncMusic();
  }

  private setMusicScene(scene: MusicScene): void {
    this.musicScene = scene;
    this.syncMusic();
  }

  /** Push level / scene / volume to the engine and start or stop it (silent = no timer, no nodes ticking). */
  private syncMusic(): void {
    const m = this.music;
    if (!m) return;
    const audible = !this.background && !this.settings.muted && this.settings.masterVolume > 0.01 && getMusicVolume() > 0.005;
    m.setVolume(getMusicVolume());
    m.setDucked(this.musicDucked);
    m.setTarget(this.musicLevelId, this.musicScene);
    m.setActive(audible);
  }

  /** Silence audio while the page is hidden (phone locked / tab switched). */
  suspendForBackground(): void {
    this.background = true;
    this.applyVolume();
    this.music?.pause();
    if (this.ctx) void this.ctx.suspend().catch(() => {});
  }

  resumeFromBackground(): void {
    this.background = false;
    this.applyVolume();
    if (this.ctx) void this.ctx.resume().catch(() => {});
    this.syncMusic();
    this.music?.resume();
  }

  updateSettings(next: MixerSettings): void {
    this.settings = { ...next };
    this.applyVolume();
    this.syncMusic();
  }

  private applyVolume(): void {
    if (!this.masterGain || !this.ctx) return;
    const gain = this.background || this.settings.muted ? 0 : Math.max(0, Math.min(1, this.settings.masterVolume)) * 0.45;
    this.masterGain.gain.setValueAtTime(gain, this.ctx.currentTime);
  }

  private applySfxVolume(): void {
    if (!this.sfxGain || !this.ctx) return;
    this.sfxGain.gain.setValueAtTime(getSfxVolume(), this.ctx.currentTime);
  }

  private canPlay(tag: string, minIntervalMs: number): boolean {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return false;
    if (this.background || this.settings.muted || this.settings.masterVolume <= 0.01 || getSfxVolume() <= 0.005) return false;
    const now = performance.now();
    const prev = this.lastPlayedMs.get(tag) ?? -Infinity;
    if (now - prev < minIntervalMs) return false;
    this.lastPlayedMs.set(tag, now);
    this.voiceTag = tag;
    return true;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    fillNoiseChannel(buffer.getChannelData(0));
    return buffer;
  }

  /** Fixed stereo buses keep each ringing voice at its launch position. Music bypasses these. */
  setScreenPan(pan: number): void {
    this.panBucket = Math.round((Math.max(-1, Math.min(1, pan)) + 1) * 4);
  }

  // Keep the warning centered and outside the group it briefly attenuates.
  // Both paths still pass through the player's SFX and master controls.
  private battleBus(): GainNode | null {
    if (!this.ctx || !this.sfxGain || this.panBucket === null || !TOWER_PRESENTATION_2D) return null;
    if (!this.battleGain) {
      this.battleGain = this.ctx.createGain();
      this.battleGain.connect(this.sfxGain);
    }
    return this.battleGain;
  }

  private voiceOutput(): AudioNode | null {
    const sfx = this.sfxGain ?? this.masterGain;
    if (this.panBucket === null) return sfx; // 3D mixer
    if (!this.voices.acquire(this.voiceTag)) return null;
    if (TOWER_PRESENTATION_2D && this.voiceTag === 'low_lives') return sfx;
    const output = this.battleBus() ?? sfx;
    if (this.panBucket === 4 || !this.ctx?.createStereoPanner) return output;
    let bus = this.panners[this.panBucket];
    if (!bus) {
      bus = this.ctx.createStereoPanner();
      bus.pan.value = this.panBucket / 4 - 1;
      bus.connect(output!);
      this.panners[this.panBucket] = bus;
    }
    return bus;
  }

  private releaseOnEnd(source: AudioScheduledSourceNode, tailNode?: AudioNode): void {
    const hasVoice = this.panBucket !== null;
    if (!hasVoice && !tailNode) return;
    const tag = this.voiceTag;
    source.onended = () => {
      if (hasVoice) this.voices.release(tag);
      tailNode?.disconnect();
    };
  }

  private tone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    volume: number,
    delaySec = 0,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const output = this.voiceOutput();
    if (!output) return;
    const now = this.ctx.currentTime + delaySec;
    const pm = this.pitchMul * (this.jitter > 0 ? 1 + (Math.random() * 2 - 1) * this.jitter : 1);
    startFreq *= pm;
    endFreq *= pm;
    volume *= this.volMul;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(g);
    g.connect(output);
    this.releaseOnEnd(osc, g);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private noiseBurst(filterFreq: number, durationSec: number, volume: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const output = this.voiceOutput();
    if (!output) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreq * 0.2), now + durationSec);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(g);
    g.connect(output);
    this.releaseOnEnd(src, g);
    src.start(now);
    src.stop(now + durationSec + 0.02);
  }

  playTowerBuild(): void {
    if (!this.canPlay('build', 40)) return;
    this.tone('triangle', 150, 85, 0.14, 0.32);
    this.tone('sine', 330, 495, 0.12, 0.16, 0.04);
  }

  playTowerUpgrade(tier = 2, family?: TowerType): void {
    if (family && TOWER_PRESENTATION_2D) {
      if (!this.canPlay(`upgrade_${family}_${tier}`, 35)) return;
      if (tier === 4) this.lastPlayedMs.set('spec_purchase', performance.now());
      const v = UPGRADE_VOICES[family];
      const pitch = tier >= 4 ? 1.5 : tier === 3 ? 1.25 : 1;
      this.tone(v.wave, v.root, v.glide, v.decay, v.gain);
      if (v.noiseHz) this.noiseBurst(v.noiseHz, 0.045, v.gain * 0.32);
      this.tone('sine', v.reply * pitch, v.reply * pitch, v.decay + 0.06, 0.14, 0.055);
      if (tier >= 3) this.tone('triangle', v.reply / 2, v.reply / 2, v.decay, 0.09, 0.105);
      if (tier >= 4) this.tone('sine', v.reply, v.reply, v.decay + 0.16, 0.12, 0.16);
      return;
    }
    if (!this.canPlay('upgrade', 50)) return;
    this.tone('triangle', 392, 523, 0.11, 0.22, 0);
    this.tone('triangle', 523, 659, 0.12, 0.22, 0.07);
    this.tone('sine', 659, 784, 0.18, 0.2, 0.14);
    if (tier >= 3) {
      // Final tier: extra rising sparkle on top of the chime.
      this.tone('sine', 784, 1046, 0.16, 0.16, 0.2);
      this.tone('triangle', 1046, 1318, 0.28, 0.14, 0.26);
      this.noiseBurst(5200, 0.12, 0.05);
    }
  }

  playBrittleCrack(): void {
    if (!this.canPlay('brittle', 60)) return;
    this.tone('triangle', 2100, 1500, 0.05, 0.1, 0);
    this.noiseBurst(6500, 0.05, 0.07);
  }

  playTowerSell(): void {
    if (!this.canPlay('sell', 50)) return;
    this.tone('sine', 980, 1280, 0.08, 0.18, 0);
    this.tone('sine', 740, 880, 0.11, 0.16, 0.06);
  }

  /** Voices a tower sound: +-jitter random detune, higher tiers sound deeper and slightly louder. */
  private voice(tier: number, jitter: number): void {
    this.jitter = jitter;
    this.pitchMul = 1 - (tier - 1) * 0.07;
    this.volMul = 1 + (tier - 1) * 0.1;
  }

  private resetVoice(): void {
    this.jitter = 0;
    this.pitchMul = 1;
    this.volMul = 1;
  }

  playFire(type: TowerType, tier = 1, special = false): void {
    const interval = FIRE_INTERVAL_MS[type];
    if (interval === undefined || !this.canPlay(`fire_${type}`, interval)) return;
    this.voice(tier, 0.07);
    this.fireSound(type);
    if (special) this.specialLayer(type);
    this.resetVoice();
  }

  /** Extra layer on tier-signature shots (archer volley, tesla overload). */
  private specialLayer(type: TowerType): void {
    if (type === 'archer') {
      this.tone('triangle', 600, 230, 0.07, 0.12, 0.045);
      this.tone('triangle', 660, 250, 0.07, 0.1, 0.09);
    } else if (type === 'tesla') {
      this.tone('sawtooth', 220, 90, 0.2, 0.16);
      this.tone('sine', 1500, 400, 0.14, 0.1, 0.02);
      this.noiseBurst(4200, 0.14, 0.14);
    }
  }

  private fireSound(type: TowerType): void {
    const painted = TOWER_PRESENTATION_2D && this.panBucket !== null;
    switch (type) {
      case 'archer':
        this.tone('triangle', 540, 210, 0.07, 0.14);
        if (painted) this.noiseBurst(4100, 0.03, 0.045);
        break;
      case 'cannon':
        this.tone('sine', 160, 46, 0.22, 0.34);
        if (painted) this.tone('triangle', 420, 140, 0.05, 0.11);
        this.noiseBurst(900, 0.16, 0.22);
        break;
      case 'frost':
        this.tone('sine', 920, 1340, 0.11, 0.12);
        if (painted) this.tone('sine', 1840, 1960, 0.17, 0.04, 0.025);
        break;
      case 'tesla':
        this.tone('sawtooth', 780, 240, 0.11, 0.14);
        if (painted) this.tone('sine', 310, 1430, 0.045, 0.09);
        this.noiseBurst(2800, 0.08, 0.12);
        break;
      case 'mortar':
        this.tone('sine', 110, 38, 0.28, 0.36);
        if (painted) this.tone('sine', 205, 90, 0.16, 0.13, 0.045);
        this.noiseBurst(620, 0.22, 0.25);
        break;
      case 'ballista':
        this.tone('triangle', 300, 90, 0.16, 0.26);
        if (painted) this.tone('triangle', 740, 340, 0.09, 0.08, 0.04);
        this.tone('sawtooth', 1400, 500, 0.06, 0.07);
        this.noiseBurst(3200, 0.07, 0.1);
        break;
      case 'beacon':
        break;
      case 'sunlens':
        this.tone('sine', 520, 880, 0.18, 0.09);
        if (painted) this.tone('sine', 780, 1320, 0.21, 0.045, 0.015);
        this.tone('triangle', 1040, 1480, 0.12, 0.045, 0.03);
        break;
    }
  }

  playImpact(type: TowerType): void {
    this.jitter = 0.08;
    this.impactSound(type);
    this.resetVoice();
  }

  private impactSound(type: TowerType): void {
    if (type === 'cannon' || type === 'mortar') {
      if (!this.canPlay(`impact_${type}`, 90)) return;
      this.tone('sine', type === 'mortar' ? 105 : 130, 34, type === 'mortar' ? 0.34 : 0.22, 0.36);
      this.noiseBurst(type === 'mortar' ? 560 : 820, type === 'mortar' ? 0.3 : 0.2, 0.3);
    } else if (type === 'frost') {
      if (!this.canPlay('impact_frost', 110)) return;
      this.tone('sine', 1180, 1560, 0.09, 0.09);
    } else if (type === 'ballista') {
      if (!this.canPlay('impact_ballista', 90)) return;
      this.tone('square', 220, 70, 0.07, 0.12);
      this.noiseBurst(1800, 0.06, 0.12);
    } else if (this.panBucket !== null && (type === 'archer' || type === 'tesla')) {
      if (!this.canPlay(`impact_${type}`, 85)) return;
      this.noiseBurst(type === 'archer' ? 1200 : 3600, 0.05, 0.08);
    }
  }

  playEnemyDeath(type: EnemyType): void {
    if (!this.canPlay(`death_${type}`, 100)) return;
    const hz = DEATH_PITCH[type];
    this.tone('triangle', hz, hz * 0.4, hz < 150 ? 0.25 : 0.12, 0.15);
  }

  playMeleeSwing(): void {
    if (!this.canPlay('melee_swing', 80)) return;
    this.noiseBurst(1900, 0.06, 0.08);
    if (TOWER_PRESENTATION_2D && this.panBucket !== null) this.tone('triangle', 460, 175, 0.075, 0.06);
  }

  playMeleeHit(heavy: boolean): void {
    if (!this.canPlay('melee_hit', 85)) return;
    this.noiseBurst(heavy ? 800 : 3200, 0.09, 0.12);
    this.tone('triangle', heavy ? 150 : 740, heavy ? 50 : 420, 0.12, 0.14);
  }

  playIgnite(): void {
    if (!this.canPlay('ignite', 150)) return;
    this.jitter = 0.08;
    this.noiseBurst(2400, 0.28, 0.1);
    this.tone('sawtooth', 180, 90, 0.18, 0.06);
    this.resetVoice();
  }

  playBeaconPulse(): void {
    if (!this.canPlay('beacon_pulse', 700)) return;
    this.tone('sine', 880, 1175, 0.18, 0.05);
    this.tone('sine', 1320, 1568, 0.2, 0.03, 0.06);
    if (TOWER_PRESENTATION_2D && this.panBucket !== null) this.tone('sine', 440, 587, 0.3, 0.055);
  }

  playGoldCoin(): void {
    if (!this.canPlay('coin', 95)) return;
    this.jitter = 0.06;
    this.tone('sine', 1046, 1396, 0.08, 0.12);
    this.resetVoice();
  }

  playWaveStart(): void {
    if (!this.canPlay('wave', 200)) return;
    this.tone('triangle', 261, 261, 0.15, 0.2, 0);
    this.tone('triangle', 329, 329, 0.15, 0.2, 0.09);
    this.tone('triangle', 392, 523, 0.26, 0.22, 0.18);
  }

  playEnemyLeak(): void {
    if (!this.canPlay('leak', 120)) return;
    this.tone('sawtooth', 190, 95, 0.2, 0.2);
  }

  playOutcome(won: boolean): void {
    if (!this.canPlay('outcome', 400)) return;
    if (won) {
      this.tone('triangle', 392, 392, 0.14, 0.22, 0);
      this.tone('triangle', 494, 494, 0.14, 0.22, 0.1);
      this.tone('triangle', 587, 587, 0.14, 0.22, 0.2);
      this.tone('triangle', 784, 784, 0.36, 0.25, 0.3);
    } else {
      this.tone('sawtooth', 260, 220, 0.2, 0.18, 0);
      this.tone('sawtooth', 200, 140, 0.36, 0.2, 0.18);
    }
  }

  playAbilityTarget(): void {
    if (!this.canPlay('ability_target', 80)) return;
    this.tone('triangle', 640, 220, 0.24, 0.16, 0);
    this.noiseBurst(1600, 0.2, 0.12);
  }

  playMeteorImpact(): void {
    if (!this.canPlay('meteor_impact', 150)) return;
    this.tone('sine', 125, 32, 0.42, 0.4, 0);
    this.tone('triangle', 220, 55, 0.28, 0.22, 0.02);
    this.noiseBurst(850, 0.36, 0.32);
  }

  playOvercharge(): void {
    if (!this.canPlay('overcharge', 200)) return;
    this.tone('triangle', 330, 660, 0.16, 0.18, 0);
    this.tone('sine', 495, 990, 0.2, 0.16, 0.05);
    this.tone('sine', 660, 1320, 0.24, 0.15, 0.1);
  }

  playBossPulse(): void {
    if (!this.canPlay('boss_pulse', 200)) return;
    this.tone('sawtooth', 320, 72, 0.32, 0.18, 0);
    this.tone('sine', 160, 48, 0.36, 0.24, 0.03);
    this.noiseBurst(1200, 0.16, 0.14);
  }

  playBossSummon(): void {
    if (!this.canPlay('boss_summon', 200)) return;
    this.tone('sawtooth', 146, 196, 0.22, 0.16, 0);
    this.tone('triangle', 220, 293, 0.28, 0.18, 0.1);
  }

  playEnemySplit(): void {
    if (!this.canPlay('enemy_split', 75)) return;
    this.tone('triangle', 480, 760, 0.08, 0.13, 0);
    this.tone('sine', 720, 1080, 0.09, 0.11, 0.04);
  }

  // ---- Enemy archetype cues (quiet, throttled: these fire often in late waves) ----

  /** Aegis Warden barrier pulse: soft rising shimmer. */
  playWardPulse(): void {
    if (!this.canPlay('ward_pulse', 350)) return;
    this.tone('sine', 660, 990, 0.18, 0.07, 0);
    this.tone('sine', 990, 1320, 0.16, 0.04, 0.05);
  }

  /** A barrier shattered: short glassy crack. */
  playShieldBroken(): void {
    if (!this.canPlay('shield_broken', 90)) return;
    this.tone('triangle', 1800, 900, 0.08, 0.1, 0);
    this.noiseBurst(5000, 0.06, 0.06);
  }

  /** Loam Burrower digs in (low thump) or pops back out (dirt spray). */
  playBurrow(burrowed: boolean): void {
    if (burrowed) {
      if (!this.canPlay('burrow_in', 140)) return;
      this.tone('sine', 120, 55, 0.16, 0.14, 0);
      this.noiseBurst(420, 0.16, 0.1);
    } else {
      if (!this.canPlay('burrow_out', 140)) return;
      this.tone('sine', 90, 160, 0.12, 0.12, 0);
      this.noiseBurst(760, 0.12, 0.1);
    }
  }

  /** Rift Blinker teleport: quick up-down zip. */
  playBlink(): void {
    if (!this.canPlay('blink', 110)) return;
    this.tone('sine', 400, 1600, 0.07, 0.08, 0);
    this.tone('sine', 1600, 600, 0.08, 0.06, 0.05);
  }

  /** Cloud Hauler goes down and drops its raiders: falling whoosh. */
  playCarrierDrop(): void {
    if (!this.canPlay('carrier_drop', 200)) return;
    this.tone('triangle', 700, 250, 0.25, 0.12, 0);
    this.noiseBurst(1500, 0.2, 0.08);
  }

  /** A heavy hit glances off a Glasswing's wings: short, high glass ting. */
  playGlassGlance(): void {
    if (!this.canPlay('glass_glance', 140)) return;
    this.tone('sine', 2600, 1900, 0.06, 0.05, 0);
    this.tone('triangle', 3900, 3100, 0.04, 0.025, 0.01);
  }

  /** Basalt Golem armor cracked by chill: stony crunch (lower than the frost brittle tick). */
  playArmorCracked(): void {
    if (!this.canPlay('armor_cracked', 120)) return;
    this.noiseBurst(900, 0.14, 0.16);
    this.tone('square', 260, 120, 0.08, 0.07, 0);
  }

  /** Tempest Colossus phase change: 1 = Stormwall (rising swell), 2 = enrage (heavy roar). */
  playBossPhase(phase: number): void {
    // One slot per phase: a single burst tick can cross both thresholds, and the enrage roar must not be dropped.
    if (!this.canPlay(phase >= 2 ? 'boss_phase_2' : 'boss_phase_1', 400)) return;
    if (phase >= 2) {
      this.tone('sawtooth', 260, 60, 0.5, 0.2, 0);
      this.tone('sine', 130, 40, 0.55, 0.24, 0.04);
      this.noiseBurst(1000, 0.4, 0.18);
    } else {
      this.tone('sawtooth', 110, 220, 0.5, 0.14, 0);
      this.tone('sine', 220, 440, 0.5, 0.12, 0.08);
      this.tone('sine', 330, 660, 0.45, 0.08, 0.16);
    }
  }

  /** Gloam Hexer starts channelling: eerie wobble so the player can react. */
  playHexCharge(): void {
    if (!this.canPlay('hex_charge', 250)) return;
    this.tone('sine', 520, 780, 0.5, 0.07, 0);
    this.tone('triangle', 780, 520, 0.5, 0.05, 0.1);
  }

  /** The hex landed and a tower is silenced: descending zap. */
  playTowerHexed(): void {
    if (!this.canPlay('tower_hexed', 150)) return;
    this.tone('sawtooth', 900, 180, 0.22, 0.12, 0);
    this.tone('sine', 300, 120, 0.26, 0.1, 0.03);
  }

  // ---- Game-feel moments (render2d/fx/feelFx.ts calls these; throttled like the rest) ----

  /**
   * A wave is beaten (not the island's last one: the outcome fanfare has that): two soft bells;
   * `clean` (a leak-free streak is showing) adds a third, higher one.
   */
  playWaveClear(clean = false): void {
    if (!this.canPlay('wave_clear', 600)) return;
    this.tone('triangle', 523, 523, 0.16, 0.15, 0);
    this.tone('triangle', 784, 784, 0.24, 0.15, 0.1);
    this.tone('sine', 1568, 1568, 0.32, 0.05, 0.1);
    if (clean) this.tone('triangle', 1046, 1046, 0.3, 0.12, 0.2);
  }

  /** A foe reached the keep: a low wooden thud under the leak sting (`heavy` = 2+ lives). */
  playCastleHit(heavy: boolean): void {
    if (!this.canPlay('castle_hit', 140)) return;
    this.tone('sine', heavy ? 92 : 120, 40, heavy ? 0.34 : 0.22, 0.3);
    this.noiseBurst(480, heavy ? 0.22 : 0.15, 0.14);
  }

  /** A boss sets foot on the road: a deep rumble and a falling horn. */
  playBossArrive(): void {
    if (!this.canPlay('boss_arrive', 1500)) return;
    this.tone('sine', 72, 36, 0.9, 0.3, 0);
    this.noiseBurst(320, 0.7, 0.2);
    this.tone('sawtooth', 147, 104, 0.6, 0.07, 0.12);
  }

  /** Short, dry fracture. A crumbling orphan keeps the softer armour cue. */
  playCoilBreak(): void {
    if (!this.canPlay('coil_break', 95)) return;
    this.noiseBurst(2050, 0.115, 0.23);
    this.tone('triangle', 510, 125, 0.085, 0.15);
    this.tone('triangle', 310, 98, 0.09, 0.11, 0.044);
  }

  playWyrmReturn(): void {
    if (!this.canPlay('coil_return', 350)) return;
    this.tone('triangle', 492, 494, 0.21, 0.14);
    this.tone('sine', 735, 740, 0.34, 0.18, 0.13);
  }

  /** The second warlord answers the falling horn, even at triple speed. */
  playTwinArrival(): void {
    if (!this.canPlay('twin_arrive', 450)) return;
    this.tone('sine', 98, 55, 0.42, 0.18);
    this.tone('triangle', 218, 220, 0.22, 0.16);
    this.tone('triangle', 326, 330, 0.38, 0.17, 0.14);
  }

  /** The last three seconds before a wave (fx/countdownTicks.ts): a soft wooden tick, the 1 higher. */
  playCountdownTick(n: number): void {
    if (!this.canPlay('count_tick', 250)) return;
    const f = n <= 1 ? 1046 : 784;
    this.tone('triangle', f, f * 0.97, 0.06, 0.06);
    this.tone('sine', f * 2, f * 2, 0.035, 0.018, 0.004);
  }

  /** A boss's heavy footfall (fx/bossSteps.ts, every second step): a soft, low thud. */
  playBossStep(): void {
    if (!this.canPlay('boss_step', 380)) return;
    this.tone('sine', 66, 42, 0.18, 0.13);
    this.noiseBurst(220, 0.09, 0.05);
  }

  /** A blow mostly turned by armour: a short metallic tick. */
  playArmorClink(): void {
    if (!this.canPlay('armor_clink', 90)) return;
    this.jitter = 0.1;
    this.tone('square', 2600, 2100, 0.035, 0.035);
    this.tone('triangle', 3900, 3300, 0.05, 0.03, 0.005);
    this.resetVoice();
  }

  /** Many foes fall at once: one quick rising arpeggio per volley. */
  playMultiKill(): void {
    if (!this.canPlay('multi_kill', 900)) return;
    this.tone('triangle', 659, 659, 0.08, 0.1, 0);
    this.tone('triangle', 784, 784, 0.08, 0.1, 0.05);
    this.tone('triangle', 988, 1046, 0.16, 0.11, 0.1);
  }

  /** The island's last wave marches: a low two-note war horn under the usual triad. */
  playFinalWaveHorn(): void {
    if (!this.canPlay('final_wave', 2000)) return;
    this.tone('sawtooth', 73, 73, 0.55, 0.09, 0.05);
    this.tone('sine', 73, 73, 0.6, 0.2, 0.05);
    this.tone('sawtooth', 110, 104, 0.8, 0.08, 0.55);
    this.tone('sine', 110, 104, 0.85, 0.18, 0.55);
  }

  /** Lives just dropped into the low band: two slow heartbeats ("lub-dub" ×2), once per drop. */
  playLowLives(): void {
    if (!this.canPlay('low_lives', 8000)) return;
    const gain = this.battleBus()?.gain;
    if (gain && this.ctx) {
      const now = this.ctx.currentTime;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(1, now);
      gain.linearRampToValueAtTime(0.32, now + 0.025);
      gain.setValueAtTime(0.32, now + 1);
      gain.linearRampToValueAtTime(1, now + 1.25);
    }
    for (let i = 0; i < 2; i++) {
      const at = i * 0.62;
      this.tone('sine', 62, 44, 0.16, 0.34, at);
      this.tone('sine', 54, 40, 0.18, 0.24, at + 0.17);
    }
  }

  /**
   * A bonus coin dropped into the gold counter (fx/coinFlight.ts): a bright tick that climbs a
   * major scale with the coin's place in the flight (`step` 0 = first), so a payout "counts up".
   */
  playCoinLand(step = 0): void {
    if (!this.canPlay('coin_land', 35)) return;
    const f = COIN_LAND_HZ[Math.max(0, Math.min(COIN_LAND_HZ.length - 1, step))];
    this.tone('sine', f, f * 1.04, 0.07, 0.07);
    this.tone('triangle', f * 2, f * 2, 0.04, 0.025, 0.01);
  }

  /** A foe is about to reach the keep (fx/gateThreat.ts): two quick taps of a watch-bell. */
  playGateAlarm(): void {
    if (!this.canPlay('gate_alarm', 6000)) return;
    for (let i = 0; i < 2; i++) {
      const at = i * 0.17;
      this.tone('triangle', 988, 962, 0.16, 0.09, at);
      this.tone('sine', 1976, 1930, 0.08, 0.03, at + 0.005);
    }
  }

  /** The island's final blow: a low swell under the victory fanfare. */
  playFinalBlow(): void {
    if (!this.canPlay('final_blow', 1000)) return;
    this.tone('sine', 110, 52, 0.7, 0.26, 0);
    this.noiseBurst(1400, 0.5, 0.14);
  }

  // ---- Hero cues (render2d/audio2d.ts binds these; the hero had no sound of its own before) ----

  /** The hero's blow lands (melee thwack) or its shot leaves the bow (string twang); `crit` adds a bright ting. */
  playHeroStrike(mode: 'melee' | 'ranged', crit: boolean): void {
    if (mode === 'melee') {
      if (this.canPlay('hero_strike', 110)) {
        this.jitter = 0.06;
        this.noiseBurst(1100, 0.07, 0.1);
        this.tone('triangle', 210, 90, 0.1, 0.12);
        this.resetVoice();
      }
    } else if (this.canPlay('hero_loose', 120)) {
      this.jitter = 0.05;
      this.tone('triangle', 330, 240, 0.07, 0.08);
      this.noiseBurst(2600, 0.04, 0.05);
      this.resetVoice();
    }
    if (crit && this.canPlay('hero_crit', 200)) {
      this.tone('sine', 1760, 2093, 0.09, 0.07);
      this.tone('triangle', 2637, 2637, 0.12, 0.03, 0.02);
    }
  }

  /** The hero casts a skill: an airy whoosh under a rising call (slot 0 lower, slot 1 higher). */
  playHeroSkill(slot: number): void {
    if (!this.canPlay(slot === 1 ? 'hero_skill_1' : 'hero_skill_0', 250)) return;
    const base = slot === 1 ? 523 : 392;
    this.noiseBurst(1400, 0.22, 0.09);
    this.tone('triangle', base, base * 2, 0.2, 0.13);
    this.tone('sine', base * 1.5, base * 3, 0.24, 0.05, 0.04);
  }

  /** The hero falls: a body-fall thud and a falling minor third. */
  playHeroDown(): void {
    if (!this.canPlay('hero_down', 1500)) return;
    this.tone('sine', 110, 45, 0.3, 0.22);
    this.noiseBurst(520, 0.2, 0.1);
    this.tone('triangle', 330, 330, 0.18, 0.12, 0.12);
    this.tone('triangle', 277, 262, 0.36, 0.12, 0.3);
  }

  /** The hero stands again at the castle: a quick rising major arpeggio. */
  playHeroBack(): void {
    if (!this.canPlay('hero_back', 1500)) return;
    this.tone('triangle', 392, 392, 0.1, 0.12, 0);
    this.tone('triangle', 494, 494, 0.1, 0.12, 0.07);
    this.tone('triangle', 587, 784, 0.22, 0.13, 0.14);
    this.tone('sine', 1568, 1568, 0.26, 0.04, 0.14);
  }

  /** A tier-IV branch is bought (render2d specFlourish): a low gong swell under the upgrade chime. */
  playSpecUnlock(): void {
    if (!this.canPlay('spec_unlock', 800)) return;
    this.tone('sine', 98, 92, 0.9, 0.24, 0.04);
    this.tone('triangle', 196, 185, 0.7, 0.1, 0.04);
    this.tone('sine', 294, 277, 0.6, 0.06, 0.06);
    this.tone('sine', 1568, 2093, 0.5, 0.04, 0.32);
  }

  /** The end board's hero XP bar bursts into a new level: a quick bright run up and a sparkle. */
  playHeroLevelUp(): void {
    if (!this.canPlay('hero_level', 1500)) return;
    const notes = [523, 659, 784, 1046];
    for (let i = 0; i < notes.length; i++) this.tone('triangle', notes[i], notes[i], 0.14, 0.13, i * 0.07);
    this.tone('sine', 2093, 2637, 0.4, 0.05, 0.28);
  }

  /** The hero's health just fell into the low band: two quick low pulses (fx/heroCue.ts decides when). */
  playHeroDanger(): void {
    if (!this.canPlay('hero_danger', 4000)) return;
    this.tone('square', 220, 196, 0.08, 0.06, 0);
    this.tone('sine', 110, 98, 0.1, 0.16, 0);
    this.tone('square', 220, 196, 0.08, 0.06, 0.16);
    this.tone('sine', 110, 98, 0.1, 0.16, 0.16);
  }

  /** A barracks soldier falls: a short dropping grunt and a soft thud (throttled: lines break in bursts). */
  playSoldierDown(): void {
    if (!this.canPlay('soldier_down', 220)) return;
    this.jitter = 0.08;
    this.tone('triangle', 300, 140, 0.12, 0.07);
    this.noiseBurst(600, 0.08, 0.07);
    this.resetVoice();
  }

  /** A blow soaked by a ward / shield: a dull glassy "tunk", quieter than the armour clink. */
  playShieldAbsorb(): void {
    if (!this.canPlay('shield_absorb', 250)) return;
    this.jitter = 0.05;
    this.tone('sine', 880, 700, 0.06, 0.04);
    this.resetVoice();
  }

  /** The player sent the hero or a rally flag somewhere: a quick two-note acknowledgement. */
  playOrder(): void {
    if (!this.canPlay('order', 120)) return;
    this.tone('triangle', 587, 587, 0.05, 0.07, 0);
    this.tone('triangle', 880, 880, 0.07, 0.07, 0.045);
  }

  /**
   * Battle UI ticks (render2d/fx/uiTicks.ts decides when): pause = a falling blip, resume = rising,
   * speed = one blip per step (1×–4×, higher each step), ring open = a soft wooden tick, token
   * preview (first tap) = a lighter tick, refused press (too dear / cooldown / banned) = a short
   * low buzz, an ability or hero skill ready again = a soft high bell.
   */
  playUiTick(kind: 'pause' | 'resume' | 'speed' | 'open' | 'select' | 'deny' | 'ready', speed = 1): void {
    // Choosing a branch also releases the comparison card's temporary pause.
    if (kind === 'resume' && performance.now() - (this.lastPlayedMs.get('spec_purchase') ?? -Infinity) < 350) return;
    if (!this.canPlay(`ui_${kind}`, kind === 'ready' ? 400 : 60)) return;
    if (kind === 'ready') {
      this.tone('sine', 1318, 1318, 0.2, 0.05, 0);
      this.tone('sine', 1976, 1976, 0.26, 0.03, 0.06);
    } else if (kind === 'deny') {
      this.tone('square', 150, 130, 0.07, 0.05, 0);
      this.tone('square', 150, 130, 0.07, 0.05, 0.09);
    } else if (kind === 'select') this.tone('sine', 1500, 1300, 0.03, 0.04);
    else if (kind === 'pause') this.tone('triangle', 660, 440, 0.08, 0.07);
    else if (kind === 'resume') this.tone('triangle', 440, 660, 0.08, 0.07);
    else if (kind === 'speed') {
      const steps = Math.max(1, Math.min(4, Math.round(speed)));
      for (let i = 0; i < steps; i++) this.tone('triangle', 520 + 110 * i, 520 + 110 * i, 0.04, 0.06, i * 0.05);
    } else {
      this.tone('sine', 1250, 900, 0.035, 0.05);
      this.noiseBurst(3200, 0.02, 0.025);
    }
  }

  bindEvents(
    events: Pick<EventBus, 'on'>,
    onDeath: (type: EnemyType) => void = () => this.playGoldCoin(),
    onUpgrade: (e: GameEventMap['towerUpgraded']) => void = e => this.playTowerUpgrade(e.tier),
  ): () => void {
    const unsubs = [
      events.on('towerBuilt', () => this.playTowerBuild()),
      events.on('towerUpgraded', onUpgrade),
      events.on('towerSold', () => this.playTowerSell()),
      events.on('beaconPulse', () => this.playBeaconPulse()),
      events.on('brittleCrack', () => this.playBrittleCrack()),
      events.on('groundZone', () => this.playIgnite()),
      events.on('sunFlare', () => this.playIgnite()),
      events.on('towerFired', (e) => this.playFire(e.type, e.tier, e.special === true)),
      events.on('projectileImpact', (e) => this.playImpact(e.towerType)),
      events.on('enemyKilled', e => onDeath(e.enemyType)),
      events.on('enemyLeaked', () => this.playEnemyLeak()),
      events.on('enemySplit', () => this.playEnemySplit()),
      events.on('bossPulse', () => this.playBossPulse()),
      events.on('bossSummon', () => this.playBossSummon()),
      events.on('wardPulse', () => this.playWardPulse()),
      events.on('shieldBroken', () => this.playShieldBroken()),
      events.on('enemyBurrow', (e) => this.playBurrow(e.burrowed)),
      events.on('enemyBlink', () => this.playBlink()),
      events.on('carrierDrop', () => this.playCarrierDrop()),
      events.on('armorCracked', () => this.playArmorCracked()),
      events.on('bossPhase', (e) => this.playBossPhase(e.phase)),
      events.on('hexCharge', () => this.playHexCharge()),
      events.on('towerHexed', () => this.playTowerHexed()),
      // Chapter four reuses existing cues: frost crack = brittle crack, refreeze = ward, freeze = hex.
      events.on('frostPatch', () => this.playBrittleCrack()),
      events.on('guardShieldRestored', () => this.playWardPulse()),
      events.on('towerFrozen', () => this.playTowerHexed()),
      // Chapter five, likewise: pack howl = blink whoosh, veil = hex charge, split = splitter burst
      // (the eclipse itself plays the boss-phase cue).
      events.on('packEnrage', () => this.playBlink()),
      events.on('towerVeiled', () => this.playHexCharge()),
      events.on('sovereignSplit', () => this.playEnemySplit()),
      // Chapter six: mirage cast = blink shimmer, glancing hit = glass ting, crumbling coil = stony crunch
      // (the molt plays the boss-phase and summon cues).
      events.on('mirageCast', () => this.playBlink()),
      events.on('glassGlance', () => this.playGlassGlance()),
      events.on('wyrmCoilCrumble', () => this.playArmorCracked()),
      events.on('abilityTargeted', () => this.playAbilityTarget()),
      events.on('meteorImpact', () => this.playMeteorImpact()),
      events.on('overchargeActivated', () => this.playOvercharge()),
      events.on('waveStarted', (e) => {
        this.playWaveStart();
        // [sky6-feel] The island's last wave gets a war horn (the call-out banner already names it).
        if (!e.endless && e.totalWaves > 1 && e.waveIndex === e.totalWaves - 1) this.playFinalWaveHorn();
        this.setMusicScene('wave');
      }),
      events.on('waveCompleted', () => this.setMusicScene('build')),
      events.on('enemySpawned', (e) => {
        if (!ENEMY_DEFS[e.enemyType].isBoss || this.musicScene === 'boss') return;
        this.setMusicScene('boss');
        this.music?.stinger();
      }),
      events.on('gameWon', () => {
        this.playOutcome(true);
        this.setMusicScene('end');
      }),
      events.on('gameLost', () => {
        this.playOutcome(false);
        this.setMusicScene('end');
      }),
    ];
    return () => {
      for (let i = 0; i < unsubs.length; i++) unsubs[i]();
    };
  }

  /** Victory star stamp: a rising bell per star (index 0..2), the third one brighter. */
  playStarChime(index: number): void {
    if (!this.canPlay(`star${index}`, 120)) return;
    const base = [659, 784, 988][Math.max(0, Math.min(2, index))];
    this.tone('triangle', base, base * 1.02, 0.22, 0.24);
    this.tone('sine', base * 2, base * 2, 0.32, 0.1, 0.03);
    if (index >= 2) this.tone('sine', base * 1.5, base * 2, 0.4, 0.12, 0.08);
  }

  /** Meta screens (Workshop / challenge toggles): soft confirm blip. */
  playUiConfirm(): void {
    if (!this.canPlay('ui_confirm', 60)) return;
    this.tone('triangle', 523, 784, 0.12, 0.18);
    this.tone('sine', 1046, 1046, 0.14, 0.08, 0.05);
  }

  /** Meta screens: refund / toggle-off. */
  playUiBack(): void {
    if (!this.canPlay('ui_back', 60)) return;
    this.tone('triangle', 523, 349, 0.14, 0.16);
  }

  dispose(): void {
    this.unsubMusicVolume();
    this.unsubSfxVolume();
    this.music?.dispose();
    this.music = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.battleGain = null;
      this.noiseBuffer = null;
    }
  }
}
