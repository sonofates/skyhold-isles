import type { TowerType } from '../core/types.ts';

/** A single release switch covers the art, feedback and 2D mixer. */
export const TOWER_PRESENTATION_2D = true;

/** First note, reply, and a short attack transient. Each family has its own
 * register and material. No samples, loading, or timers on the input path. */
interface UpgradeVoice {
  readonly wave: OscillatorType;
  readonly root: number;
  readonly glide: number;
  readonly reply: number;
  readonly decay: number;
  readonly gain: number;
  readonly noiseHz: number;
}

export const UPGRADE_VOICES: Readonly<Record<TowerType, UpgradeVoice>> = {
  archer:   { wave: 'triangle', root: 740, glide: 494, reply: 988, decay: 0.14, gain: 0.22, noiseHz: 3600 },
  cannon:   { wave: 'sine', root: 196, glide: 82, reply: 392, decay: 0.28, gain: 0.36, noiseHz: 900 },
  frost:    { wave: 'sine', root: 1175, glide: 1245, reply: 1760, decay: 0.31, gain: 0.16, noiseHz: 0 },
  tesla:    { wave: 'sawtooth', root: 185, glide: 988, reply: 1480, decay: 0.15, gain: 0.095, noiseHz: 4400 },
  mortar:   { wave: 'triangle', root: 131, glide: 65, reply: 196, decay: 0.36, gain: 0.34, noiseHz: 540 },
  ballista: { wave: 'triangle', root: 392, glide: 165, reply: 587, decay: 0.19, gain: 0.26, noiseHz: 2100 },
  beacon:   { wave: 'sine', root: 523, glide: 523, reply: 784, decay: 0.44, gain: 0.21, noiseHz: 0 },
  barracks: { wave: 'triangle', root: 220, glide: 196, reply: 330, decay: 0.18, gain: 0.26, noiseHz: 1350 },
  sunlens:  { wave: 'sine', root: 659, glide: 988, reply: 1318, decay: 0.38, gain: 0.18, noiseHz: 0 },
};

/** Keyed by the same complete family list as the upgrade instruments. */
export const TOWER_ACCENT: Readonly<Record<TowerType, number>> = {
  archer: 0x86e3ac, cannon: 0xffb362, frost: 0xa6eeff, tesla: 0x74cbff,
  mortar: 0xff8850, ballista: 0xffce87, beacon: 0xffed96, barracks: 0xb4c5ff,
  sunlens: 0xffdb65,
};
