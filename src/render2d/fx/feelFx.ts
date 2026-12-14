/**
 * Game-feel "moments" for the painted battle (render only; the sim never sees any of it).
 *
 * game2d.ts owns one FeelFx and wires it to each run's EventBus. It adds what the battle did not
 * say yet, and keeps busy late waves cheap:
 *
 *  - Kills: the old fixed burst (7 puffs + coin + gold pop) now goes through the FX budget
 *    (feelBudget.ts): full detail in calm play, thinner under load, bosses always full. A volley of
 *    kills becomes one "mass" moment (a gold ring + a rising chime) instead of a cloud; under load
 *    the volley's bounties rise as one summed "+N" (popMerge.ts) instead of a stack of "+4"s.
 *  - Armour clink: a blow mostly turned by armour throws two grey sparks and ticks (rate-limited).
 *  - Castle hit: a red ring + dust at the keep, a red "−N" heart pop, a wooden thud, a small nudge.
 *  - Boss arrival: when a boss steps out of its cave, a dust shock ring, a scorch, a rumble, a nudge.
 *  - Wave start: dust puffs at the cave mouths the wave marches from.
 *  - Wave cleared: two soft bells and a short "Wave N cleared!" lettering; the wave bonus rises
 *    from the horn as a gold "+N". From 3 leak-free waves in a row a second line counts the
 *    streak (cleanStreak.ts) and the bells get a third, higher note.
 *  - Final blow (the island won by a kill): a gold burst at the last foe, a low swell and a short
 *    slow-motion beat; the end board waits for the beat (`holdingEnd`).
 *  - Boss down (not the final blow): a shorter slow-motion beat.
 *  - Boss bar: while a boss is on the road, its name and a wide health bar sit at the top centre
 *    (bossBar.ts), with a pale trail for the last chunk of damage.
 *  - Low lives: two slow heartbeats the moment lives drop into the low band (lowLivesCue.ts),
 *    under the red edge pulse the HUD already shows.
 *  - Bonus coins: a wave bonus or early-call bonus sends 3–7 coins from the horn into the gold
 *    counter on the HUD (coinFlight.ts); each landing bumps the counter and ticks a rising note.
 *  - Last ones: once a wave has marched out and only one or two foes remain, a white ring with a
 *    slow ping marks the ground under each (stragglers.ts) so the player can find them.
 *  - Stunned: three small gold stars circle the head of a stunned (not frozen) foe while the stun
 *    lasts (stunStars.ts; capped per tier, still with Reduced motion).
 *  - Burning: two flame tongues lick up a foe Mira set alight while the burn lasts (burnFlames.ts).
 *  - Castle smoke: at half lives a grey wisp rises from the keep's roof; in the low band the smoke
 *    turns dark, a second plume joins and embers float up (castleSmoke.ts).
 *  - Gate under threat: a red ring pulses at the gate mouth while a foe is ~2 s from getting in,
 *    and a watch-bell rings when such a threat starts after a quiet spell (gateThreat.ts).
 *
 * Settings: shake strength / Moments (Settings → Graphics, feelPrefs.ts); Reduced motion turns
 * moments, nudges and the lettering's pop off. Everything is pooled and allocated up front: no
 * Pixi object is created per event or per frame.
 */
import type { Container, Text, Texture } from 'pixi.js';
import type { SoundManager } from '../../audio/soundManager.ts';
import type { EventBus, GameEventMap } from '../../core/eventBus.ts';
import type { EnemyType } from '../../core/types.ts';
import { BALANCE } from '../../data/balance.ts';
import type { Level2DGate } from '../../data/levels2d/gates.ts';
import type { Level2DLayout } from '../../data/levels/types.ts';
import { ENEMY_DEFS } from '../../data/enemies.ts';
import { enemyName } from '../../i18n/data.ts';
import { t } from '../../i18n/index.ts';
import type { SimWorld } from '../../sim/world.ts';
import type { FxLayer } from '../fxLayer.ts';
import { HEIGHT_TO_SCREEN } from '../layers.ts';
import { paintedText, setFontSize, setText } from '../hudText.ts';
import { waveEntranceCounts } from '../lanePath.ts';
import type { MapView } from '../mapView.ts';
import type { QualityTier } from '../renderResolution.ts';
import { screenGrowth } from '../uiGrowth.ts';
import type { Rect } from '../uiLayout.ts';
import type { GoldPops2D } from '../ui/goldPops2d.ts';
import { WyrmMark } from './wyrmGuard.ts';
import { armourPips, BOSS_TRACK_MAX, BossBar, BossTrack, isWarlord, TwinArrival, type BossBarSlot } from './bossBar.ts';
import { BossSteps, STEP_THUD_MS, stepPuffs, walksWithFootfalls } from './bossSteps.ts';
import { CLEAN_STREAK_SHOW, CleanStreak } from './cleanStreak.ts';
import { CoinFlight } from './coinFlight.ts';
import { FeelBudget, KILL_PUFFS, resistedHit } from './feelBudget.ts';
import { feelPrefsNow, momentsEnabled } from './feelPrefs.ts';
import { LowLivesCue } from './lowLivesCue.ts';
import { PopMerger } from './popMerge.ts';
import { SlowMo } from './slowMo.ts';
import { STRAGGLER_MAX, StragglerMarks, StragglerWatch, waveDoneSpawning } from './stragglers.ts';
import { StunStars, starAlpha, wantsStars } from './stunStars.ts';
import { BurnFlames, flameStrength } from './burnFlames.ts';
import { CastleSmoke, castleVents, smokeStage, type Vent } from './castleSmoke.ts';
import { SmokePlume } from './smokePlume.ts';
import { GATE_NEAR, gateMouth, GateRing, GateWatch } from './gateThreat.ts';
import { minScreenScale, TextPops } from './textPops.ts';

/** Final-blow beat: real seconds and time scale. */
export const FINAL_BEAT_SEC = 1.1;
export const FINAL_BEAT_FLOOR = 0.3;
/** Boss-down beat (mid-island). */
export const BOSS_BEAT_SEC = 0.55;
export const BOSS_BEAT_FLOOR = 0.5;
/** A kill counts as the final blow when it landed this close (sim s) before the win. */
const FINAL_KILL_WINDOW = 0.75;
/** The red "−N" over the keep: font (map px) and the least it may show on screen (css px). */
const HEART_FONT_PX = 22;
/** Boss footfall dust: a warm, pale earth that reads on grass, sand and snow alike. */
const STEP_DUST = 0xc9b596;
export const HEART_MIN_SCREEN_PX = 18;
/** "Wave N cleared!" lettering length (real s). */
export const STINGER_SEC = 1.7;
/** Where a yielding stinger jumps to (k of STINGER_SEC): most of the way into its fade (~0.35 s left). */
export const STINGER_YIELD_K = 0.8;

/** Placeholder vents while the castle is whole (nothing is emitted). */
const NO_VENTS: readonly [Vent, Vent] = [
  { x: 0, y: 0 },
  { x: 0, y: 0 },
];

export interface FeelDeps {
  readonly fx: FxLayer;
  readonly map: MapView;
  /** Map-px FX container (the heart pops ride with the map fit and shake). */
  readonly fxParent: Container;
  /** Screen-space container under the HUD (the wave-cleared lettering). */
  readonly screenParent: Container;
  readonly goldPops: GoldPops2D;
  readonly world: () => SimWorld;
  readonly sound: () => SoundManager | null;
  /** Screen pan (-1..1) for a world x, for the spatial cues. */
  readonly pan: (worldX: number) => number;
  /** A shake kick in world units (game2d scales it by the shake strength and gates it). */
  readonly shake: (amountUnits: number) => void;
  /** Map px just above the horn (the wave bonus rises from there), or null. */
  readonly hornPx: () => { x: number; y: number } | null;
  /** Screen px of the horn's top (the bonus coins leave from there). */
  readonly hornScreen: () => { x: number; y: number };
  /** Writes the gold counter's centre (screen px) and its number size into `out` (where bonus coins land). */
  readonly goldScreen: (out: { x: number; y: number; size: number }) => void;
  /** The HUD gold icon (the flying coins wear it). */
  readonly coinTexture: Texture;
  /** A bonus coin landed: the counter bumps. */
  readonly coinLanded: () => void;
  /** Reduced motion as the page shows it right now. */
  readonly reducedMotion: () => boolean;
  /** Bench / endless debug scenes: no pops, no moments. */
  readonly bench: boolean;
  /** Painted height (world units) a foe type is drawn at; 0 while unknown (the stun stars sit on it). */
  readonly artHeight?: (type: EnemyType, flying: boolean) => number;
}

export interface FeelDebug {
  readonly budget: FeelBudget['stats'];
  readonly load: number;
  readonly slowMo: { active: boolean; triggers: number; scale: number };
  readonly holdingEnd: boolean;
  readonly counts: FeelCounts;
  readonly stinger: { shown: boolean; text: string; streak: string };
  readonly cleanStreak: { streak: number; best: number };
  readonly hearts: number;
  readonly goldMerge: { emitted: number; merged: number; open: number };
  readonly stragglers: { shown: number; peak: number };
  readonly bossBar: { shown: boolean; frac: number; pips: number | null; mask: number; restored: number; exposed: boolean; crowns: number; gateCrown: boolean; slot: BossBarSlot | null; tracked: number };
  readonly bossSteps: { steps: number; paced: number };
  readonly lowLivesCues: number;
  readonly coins: { active: number; landed: number; flights: number };
  readonly stunStars: number;
  readonly burnFlames: number;
  readonly gate: { near: number; level: number; bells: number };
  readonly castleSmoke: { stage: number; puffs: number; embers: number; alive: number };
}

export interface FeelCounts {
  castleHits: number;
  bossArrivals: number;
  caveBursts: number;
  waveClears: number;
  finalBlows: number;
  bossBeats: number;
  clinks: number;
}

export class FeelFx {
  private readonly deps: FeelDeps;
  readonly budget = new FeelBudget();
  readonly slowMo = new SlowMo();
  /** Kill bounties: summed per volley under load ("+12", not "+4+4+4"). */
  private readonly popMerge: PopMerger;
  private readonly hearts: TextPops;
  private readonly stragglerWatch = new StragglerWatch();
  private readonly stragglers: StragglerMarks;
  /** Dizzy stars over stunned foes (stunStars.ts). */
  private readonly stunStars: StunStars;
  /** Flame tongues on burning foes (burnFlames.ts). */
  private readonly burnFlames: BurnFlames;
  /** Painted height per foe type (world units), read once per type. */
  private readonly artHeights = new Map<EnemyType, number>();
  /** The keep smoulders as lives fall (castleSmoke.ts); vents cached per level. */
  private readonly castleSmoke = new CastleSmoke();
  /** Its own small puff pool (a full FX pool in a busy battle never drops the plume). */
  private readonly plume: SmokePlume;
  private smokeVents: [Vent, Vent] | null = null;
  private smokeVentsFor: unknown = null;
  private readonly ringAt = { x: 0, y: 0, r: 26 };
  private readonly spots: { vents: [Vent, Vent]; ring: { x: number; y: number; r: number } } = { vents: [NO_VENTS[0], NO_VENTS[1]], ring: this.ringAt };
  private readonly gateWatch = new GateWatch();
  private readonly gateRing: GateRing;
  private gateNear = 0;
  private readonly emitSmoke = (ember: boolean, x: number, y: number, size: number, vx: number, vy: number, life: number, tint: number): void => {
    this.plume.spawn(ember, x, y, size, vx, vy, life, tint);
  };
  private readonly smokeRand = (): number => this.deps.fx.random();
  private readonly bosses = new BossTrack();
  /** Boss footfalls: dust at the feet per stride, a thud every second one (bossSteps.ts). */
  private readonly bossSteps = new BossSteps();
  private lastThudMs = -Infinity;
  private readonly lowLives = new LowLivesCue();
  private readonly bossBar: BossBar;
  private readonly arrival: TwinArrival;
  private readonly wyrms: WyrmMark[];
  /** The type whose name the bar shows (enemyName is looked up only when it changes). */
  private bossLabelType = '';
  private bossLabel = '';
  private readonly stinger: Text;
  /** Second, smaller line under the stinger: the leak-free streak. */
  private readonly streakLine: Text;
  private readonly clean = new CleanStreak();
  /** Bonus coins to the gold counter; its root goes above the HUD (game2d adds `coinLayer`). */
  private readonly coinFlight: CoinFlight;
  private readonly goldAt = { x: 0, y: 0, size: 24 };
  private coinFlights = 0;
  private firstBounty = true;
  private stingerT = -1;
  private stingerCalm = false;
  private screenW = 1;
  private screenH = 1;
  /** Last kill (map px) and the sim clock it fell at. */
  private lastKillX = 0;
  private lastKillY = 0;
  private lastKillAt = -Infinity;
  private simClock = 0;
  /** Real seconds left before the end board may show (the final beat). */
  private endHold = 0;
  readonly counts: FeelCounts = { castleHits: 0, bossArrivals: 0, caveBursts: 0, waveClears: 0, finalBlows: 0, bossBeats: 0, clinks: 0 };

  constructor(deps: FeelDeps) {
    this.deps = deps;
    this.popMerge = new PopMerger((amount, x, y) => deps.goldPops.spawn(amount, x, y));
    this.hearts = new TextPops(deps.fxParent, HEART_FONT_PX, '#ff8f7e', 6, 1.15, 58);
    this.stragglers = new StragglerMarks(deps.fxParent);
    this.stunStars = new StunStars(deps.fxParent);
    this.burnFlames = new BurnFlames(deps.fxParent);
    this.plume = new SmokePlume(deps.fxParent);
    this.gateRing = new GateRing(deps.fxParent);
    this.wyrms = Array.from({ length: BOSS_TRACK_MAX }, () => new WyrmMark(deps.screenParent));
    this.arrival = new TwinArrival(deps.screenParent);
    this.bossBar = new BossBar(deps.screenParent);
    this.stinger = paintedText(34, 'center', '#ffe9a8');
    this.stinger.anchor.set(0.5);
    this.stinger.visible = false;
    this.streakLine = paintedText(20, 'center', '#cdeea4');
    this.streakLine.anchor.set(0.5, 0);
    this.streakLine.visible = false;
    deps.screenParent.addChild(this.stinger, this.streakLine);
    this.coinFlight = new CoinFlight(deps.coinTexture);
    this.coinFlight.onLand = (i) => {
      deps.coinLanded();
      deps.sound()?.setScreenPan(0);
      deps.sound()?.playCoinLand(i);
    };
  }

  /** Screen-space layer of the flying bonus coins (above the HUD plaque, so they drop into it). */
  get coinLayer(): Container {
    return this.coinFlight.root;
  }

  setTier(tier: QualityTier): void {
    this.budget.setTier(tier);
    this.coinFlight.setTier(tier);
    this.stunStars.setTier(tier);
    this.burnFlames.setTier(tier);
    this.castleSmoke.setTier(tier);
    this.plume.setTier(tier);
  }

  /** New run: drop everything in flight. */
  reset(): void {
    this.budget.reset();
    this.slowMo.reset();
    this.popMerge.reset();
    this.hearts.clear();
    this.stragglerWatch.reset();
    this.stragglers.clear();
    this.stunStars.clear();
    this.burnFlames.clear();
    this.castleSmoke.reset();
    this.plume.clear();
    this.gateWatch.reset();
    this.gateRing.set(0, 0, 1, 1, 0);
    this.gateNear = 0;
    this.smokeVents = null;
    this.smokeVentsFor = null;
    this.bosses.reset();
    this.bossSteps.reset();
    this.lastThudMs = -Infinity;
    this.lowLives.reset();
    this.bossBar.clear();
    for (const mark of this.wyrms) mark.reset();
    this.arrival.clear();
    this.stingerT = -1;
    this.stinger.visible = false;
    this.streakLine.visible = false;
    this.clean.reset();
    this.coinFlight.clear();
    this.coinFlights = 0;
    this.firstBounty = true;
    this.lastKillAt = -Infinity;
    this.simClock = 0;
    this.endHold = 0;
    const c = this.counts;
    c.castleHits = c.bossArrivals = c.caveBursts = c.waveClears = c.finalBlows = c.bossBeats = c.clinks = 0;
  }

  resize(w: number, h: number): void {
    this.screenW = w;
    this.screenH = h;
    // Lettering a little smaller than the boss call-out; grows with the screen (no px cap).
    setFontSize(this.stinger, Math.max(18, Math.round(Math.min(w, h) * 0.055)));
    setFontSize(this.streakLine, Math.max(15, Math.round(Math.min(w, h) * 0.03)));
    this.stinger.position.set(w / 2, h * 0.24);
  }

  private get moments(): boolean {
    return !this.deps.bench && momentsEnabled(feelPrefsNow(), this.deps.reducedMotion());
  }

  private cue(worldX: number, play: (s: SoundManager) => void): void {
    const s = this.deps.sound();
    if (!s) return;
    s.setScreenPan(this.deps.pan(worldX));
    play(s);
  }

  wire(ev: EventBus): void {
    ev.on('enemyKilled', (e) => this.onKill(e));
    ev.on('enemyHit', (e) => this.onHit(e));
    ev.on('enemyLeaked', (e) => this.onLeak(e));
    ev.on('enemySpawned', (e) => this.onSpawn(e));
    ev.on('wyrmMolt', e => {
      for (const mark of this.wyrms) if (mark.uid === e.enemyId) mark.regrow(e.regrown);
    });
    ev.on('waveStarted', (e) => this.onWaveStart(e));
    ev.on('waveCompleted', (e) => this.onWaveClear(e));
    ev.on('gameWon', () => this.onWin());
  }

  /**
   * A wave call-out (waveBanner2d) takes the middle of the screen: a "Wave N cleared" stinger still
   * up (the next wave called early) jumps to its last STINGER_YIELD_K and fades out under it.
   */
  yieldStinger(): void {
    if (this.stingerT >= 0) this.stingerT = Math.max(this.stingerT, STINGER_SEC * STINGER_YIELD_K);
  }

  /** The time scale for this real frame (1 unless a beat plays). Call once per frame. */
  frameScale(realDt: number): number {
    return this.slowMo.step(realDt);
  }

  /** The end board waits while the final beat plays. */
  get holdingEnd(): boolean {
    return this.endHold > 0;
  }

  /** Per frame: real seconds, sim seconds (0 while paused), the stepper's interpolation alpha. */
  update(realDt: number, simDt: number, alpha = 1): void {
    const w = this.deps.world();
    // Occupancy against this tier's cap (64 on low), not the pool's 360 slots.
    this.budget.observe(realDt, w.enemyPool.getActiveCount(), this.deps.fx.particleOccupancy);
    this.simClock += simDt;
    this.popMerge.flush(this.simClock);
    if (this.endHold > 0) this.endHold = Math.max(0, this.endHold - realDt);
    // Phones draw the map at ~half size: keep the "−N" readable (last frame's transform; no alloc).
    this.hearts.baseScale = minScreenScale(HEART_FONT_PX, this.deps.fxParent.worldTransform.a, HEART_MIN_SCREEN_PX);
    this.hearts.update(simDt > 0 ? realDt : 0);
    this.updateStragglers(realDt, simDt, alpha);
    this.updateStatusMarks(simDt > 0 ? realDt : 0, alpha);
    // Sim time: the puffs age on sim time too (FxLayer), so the plume keeps its body at 2x/3x.
    this.updateCastleSmoke(simDt);
    this.plume.update(simDt);
    this.updateGate(simDt);
    this.updateBossBar(realDt, alpha, simDt > 0 ? realDt : 0);
  if (this.coinFlight.active > 0) {
      // Re-read the counter each frame while coins fly (a resize mid-flight still lands right).
      this.deps.goldScreen(this.goldAt);
      this.coinFlight.setTarget(this.goldAt.x, this.goldAt.y);
      this.coinFlight.update(simDt > 0 ? realDt : 0);
    }
    if (this.lowLives.observe(w.lives, w.startingLives, !this.deps.bench && w.outcome === 'ongoing')) {
      this.deps.sound()?.setScreenPan(0);
      this.deps.sound()?.playLowLives();
    }
    if (this.stingerT >= 0) {
      this.stingerT += realDt;
      const k = this.stingerT / STINGER_SEC;
      if (k >= 1) {
        this.stingerT = -1;
        this.stinger.visible = false;
        this.streakLine.visible = false;
      } else {
        const fadeIn = Math.min(1, k / 0.1);
        const fadeOut = k > 0.7 ? (1 - k) / 0.3 : 1;
        this.stinger.alpha = fadeIn * fadeOut;
        const pop = this.stingerCalm ? 1 : k < 0.1 ? 0.7 + 0.38 * (k / 0.1) : 1.08 - Math.min(0.08, (k - 0.1) * 0.4);
        this.stinger.scale.set(pop);
        this.stinger.y = this.screenH * 0.24 - (this.stingerCalm ? 0 : k * 10);
        if (this.streakLine.visible) {
          this.streakLine.alpha = this.stinger.alpha;
          this.streakLine.y = this.stinger.y + this.stinger.height * 0.5 + 4;
        }
      }
    }
  }

  /** The "last ones" rings: claim a mark per straggler (≤ 2 foes, so the pool scan is tiny). */
  private updateStragglers(realDt: number, simDt: number, alpha: number): void {
    const marks = this.stragglers;
    const w = this.deps.world();
    const pool = w.enemyPool;
    const alive = pool.getActiveCount();
    const show = !this.deps.bench && this.stragglerWatch.observe(simDt, waveDoneSpawning(w.waveSystem.state), alive, w.outcome === 'ongoing');
    marks.begin(realDt, show);
    let used = 0;
    if (show) {
      const m = this.deps.map;
      const ppu = m.layout.pxPerUnit;
      const calm = this.deps.reducedMotion();
      for (let i = 0; i < alive && used < STRAGGLER_MAX; i++) {
        const en = pool.items[pool.getActiveIndex(i)];
        if (!en.active) continue;
        // Where enemyLayer draws the foe this frame (interpolated); the ring sits on its shadow.
        const x = en.prevX + (en.x - en.prevX) * alpha;
        const z = en.prevZ + (en.z - en.prevZ) * alpha;
        marks.place(used, m.pxX(x), m.pxY(z) + 2, Math.max(0.7, (en.radius * ppu * 1.5) / 22), realDt, calm);
        used++;
      }
    }
    marks.end(realDt, used);
  }

  /**
   * Status marks, one pool scan (a numeric check or two per foe): dizzy stars round the crown of
   * stunned foes, flame tongues up the body of burning ones (the first `cap` of each per tier).
   */
  private updateStatusMarks(realDt: number, alpha: number): void {
    const stars = this.stunStars;
    const flames = this.burnFlames;
    stars.begin(realDt);
    flames.begin(realDt);
    if (!this.deps.bench) {
      const w = this.deps.world();
      const pool = w.enemyPool;
      const m = this.deps.map;
      const ppu = m.layout.pxPerUnit;
      const calm = this.deps.reducedMotion();
      // Only Mira sets foes alight; skip the burn lookups without her.
      const heroes = w.hero ? w.heroSystem : null;
      for (let i = 0; i < pool.getActiveCount(); i++) {
        if (stars.full && flames.full) break;
        const en = pool.items[pool.getActiveIndex(i)];
        if (!en.active || en.hp <= 0 || en.burrowed) continue;
        const stunned = !stars.full && wantsStars(en.stunTimer, en.frozenTimer, en.hp, en.burrowed);
        const burn = heroes && !flames.full ? heroes.getEnemyBurnRemaining(en.poolIndex, en.uid) : 0;
        if (!stunned && !(burn > 0)) continue;
        const px = m.pxX(en.prevX + (en.x - en.prevX) * alpha);
        const feet = m.pxY(en.prevZ + (en.z - en.prevZ) * alpha) - en.y * HEIGHT_TO_SCREEN * ppu;
        const headPx = this.artHeightOf(en.type, en.flying) * ppu || en.height * HEIGHT_TO_SCREEN * ppu;
        const r = Math.max(11, (0.35 + en.radius) * ppu * 0.9);
        if (stunned) {
          // Round the crown of the painted figure (the health bar sits just above it), the ring a
          // little wider than the body.
          stars.place(px, feet - headPx * 0.93, r, Math.max(5, r * 0.4), starAlpha(en.stunTimer), en.uid * 1.7, calm);
        }
        if (burn > 0) {
          // From the hips up the chest: low enough to read as "on fire", not a hat.
          flames.place(px, feet - headPx * 0.22, r * 0.9, Math.max(9, headPx * 0.42), flameStrength(burn), en.uid * 2.3, calm);
        }
      }
    }
    stars.end();
    flames.end();
  }

  /** Smoke from the keep while lives are down (see castleSmoke.ts); nothing on the bench. */
  private updateCastleSmoke(dt: number): void {
    const w = this.deps.world();
    const stage = this.deps.bench || w.outcome !== 'ongoing' ? 0 : smokeStage(w.lives, w.startingLives);
    if (stage === 0) {
      this.castleSmoke.update(0, 0, NO_VENTS, false, this.smokeRand, this.emitSmoke);
      return;
    }
    const lay = w.level.layout2d;
    if (!lay) return;
    const vents = this.castleSpots(lay).vents;
    this.castleSmoke.update(dt, stage, vents, this.deps.reducedMotion(), this.smokeRand, this.emitSmoke);
  }

  /** The keep's smoke vents and gate-ring spot (map px), worked out once per level. */
  private castleSpots(lay: Level2DLayout): { vents: [Vent, Vent]; ring: { x: number; y: number; r: number } } {
    if (!this.smokeVents || this.smokeVentsFor !== lay) {
      const m = this.deps.map;
      let gate: Level2DGate | null = null;
      for (const g of lay.gates ?? []) if (g.role === 'goal') gate = g;
      const gx = m.pxX(lay.goal.x);
      const gy = m.pxY(lay.goal.z);
      this.smokeVents = castleVents(gx, gy, gate?.front?.rect ?? null, gate?.facing ?? null);
      const r = Math.max(26, m.layout.pxPerUnit * 1.1);
      const mouth = gateMouth(gx, gy, gate?.facing ?? null, r);
      this.ringAt.x = mouth.x;
      this.ringAt.y = mouth.y;
      this.ringAt.r = r;
      this.smokeVentsFor = lay;
    }
    this.spots.vents = this.smokeVents;
    return this.spots;
  }

  /** Foes within GATE_NEAR of the keep (one numeric check per foe) → the gate ring and its bell. */
  private updateGate(simDt: number): void {
    const w = this.deps.world();
    const lay = w.level.layout2d;
    const active = !this.deps.bench && w.outcome === 'ongoing' && !!lay;
    let near = 0;
    if (active) {
      const pool = w.enemyPool;
      const es = w.enemySystem;
      for (let i = 0; i < pool.getActiveCount(); i++) {
        const en = pool.items[pool.getActiveIndex(i)];
        if (!en.active || en.hp <= 0) continue;
        if (es.getPath(en.flying, en.lane).totalLength - en.dist < GATE_NEAR) near++;
      }
    }
    this.gateNear = near;
    const calm = this.deps.reducedMotion();
    if (this.gateWatch.observe(simDt, near, active, calm) && lay) this.cue(lay.goal.x, (s) => s.playGateAlarm());
    if (!lay) return;
    const look = this.gateWatch.look(calm);
    if (look.alpha <= 0.01) {
      this.gateRing.set(0, 0, 1, 1, 0);
      return;
    }
    const at = this.castleSpots(lay).ring;
    this.gateRing.set(at.x, at.y, at.r, look.scale, look.alpha);
  }

  private artHeightOf(type: EnemyType, flying: boolean): number {
    const known = this.artHeights.get(type);
    if (known !== undefined) return known;
    const h = this.deps.artHeight?.(type, flying) ?? 0;
    if (h > 0) this.artHeights.set(type, h);
    return h;
  }

  get bestCleanStreak(): number { return this.clean.best; }

  private topCard: Rect | null = null;

  updateTopCard(info: Rect, buttons: Rect, card: Rect | null): void {
    if (card === this.topCard) return;
    this.layoutTop(card && card.x + card.w > info.x + info.w ? card : info, buttons, info.y);
    this.topCard = card;
  }

  /** Top-centre slot for the boss bar, between the info cards and the buttons (game2d, on layout). */
  layoutTop(info: Rect, buttons: Rect, top: number): void {
    this.topCard = null;
    this.bossBar.layout(this.screenW, this.screenH, info, buttons, top, screenGrowth(this.screenW, this.screenH));
  }

  /** The boss bar: sum the tracked bosses' health (≤ 4 uids; the pool is scanned only while one lives). */
  private updateBossBar(realDt: number, alpha: number, activeDt: number): void {
    const track = this.bosses;
    const calm = this.deps.reducedMotion();
    const w = this.deps.world();
    const steps = this.bossSteps;
    steps.begin();
    if (track.count === 0 || this.deps.bench || w.outcome !== 'ongoing') {
      steps.end();
      this.arrival.clear();
      if (track.count > 0) {
        track.reset();
        for (const mark of this.wyrms) if (mark.uid) mark.reset();
      }
      this.bossBar.update(realDt, null, 0, calm);
      return;
    }
    const pool = w.enemyPool;
    const puffs = stepPuffs(this.budget.qualityTier, calm, this.budget.load);
    let seen = 0;
    let hp = 0;
    let max = 0;
    let lead = -1;
    let leadType = '';
    let warlords = 0;
    let guard: WyrmMark | undefined;
    let pips: number | null = null;
    for (const mark of this.wyrms) mark.seen = false;
    for (let i = 0; i < pool.getActiveCount(); i++) {
      const en = pool.items[pool.getActiveIndex(i)];
      if (!en.active) continue;
      const k = track.indexOf(en.uid);
      if (k < 0) continue;
      if (en.hp <= 0) continue;
      seen |= 1 << k;
      let armour: WyrmMark | undefined;
      if (en.type === 'dune_wyrm') {
        for (const mark of this.wyrms) {
          if (mark.uid !== en.uid) continue;
          armour = mark;
          const segment = mark.scan(pool, activeDt);
          mark.draw(this.deps.map, en, segment, calm);
          if (segment && mark.takeChime()) this.cue(segment.x, s => s.playWyrmReturn());
          break;
        }
      }
      if (isWarlord(w.level.id, en.type, en.isSplitChild)) warlords++;
      hp += Math.max(0, en.hp);
      max += Math.max(1, en.maxHp);
      if (lead < 0 || k < lead) {
        lead = k;
        leadType = ENEMY_DEFS[en.type].partOf ?? en.type;
        guard = armour;
        pips = armourPips(en.type, armour?.pips ?? en.linkedAlive);
      }
      // Footfalls: ground bosses on foot (not the ones with a trail of their own).
      if (walksWithFootfalls(en.type, en.flying, en.burrowed)) {
        const foot = steps.advance(en.uid, en.dist, en.radius);
        if (foot !== 0) this.footfall(en.x, en.prevX + (en.x - en.prevX) * alpha, en.prevZ + (en.z - en.prevZ) * alpha, en.radius, foot, puffs, calm);
      }
    }
    steps.end();
    track.keep(seen);
    for (const mark of this.wyrms) if (mark.uid && !mark.seen) mark.reset();
    const paired = warlords >= 2;
    if (paired) {
      const m = this.deps.map;
      this.arrival.update(activeDt, calm, m.screenX(this.arrival.px), m.screenY(this.arrival.py), this.screenW, this.screenH, this.topCard);
    } else this.arrival.clear();
    if (lead < 0) {
      this.bossBar.update(realDt, null, 0, calm);
      return;
    }
    if (leadType !== this.bossLabelType) {
      this.bossLabelType = leadType;
      this.bossLabel = enemyName(leadType);
    }
    this.bossBar.update(realDt, this.bossLabel, max > 0 ? hp / max : 0, calm, pips, paired,
      guard?.mask, guard?.gather ? guard.returned : 0);
  }

  /** One boss footfall at world (x, z): dust rolling out from the landing foot, a thud on the right. */
  private footfall(worldX: number, x: number, z: number, radius: number, foot: 1 | 2, puffs: number, calm: boolean): void {
    if (puffs > 0) {
      const m = this.deps.map;
      const r = Math.max(8, radius * m.layout.pxPerUnit);
      const side = foot === 1 ? -1 : 1;
      const fx = this.deps.fx;
      const px = m.pxX(x) + side * r * 0.38;
      const py = m.pxY(z) + 1;
      const roll = calm ? 0 : side * (14 + fx.random() * 8);
      fx.spawn('puff', px, py, r * (0.5 + 0.12 * fx.random()), roll, calm ? 0 : -5, 0.55, STEP_DUST);
      if (puffs > 1) fx.spawn('puff', px - side * r * 0.22, py + 1, r * 0.32, -roll * 0.5, -3, 0.42, STEP_DUST);
    }
    if (foot !== 2) return;
    const now = performance.now();
    if (now - this.lastThudMs < STEP_THUD_MS) return;
    this.lastThudMs = now;
    this.cue(worldX, (s) => s.playBossStep());
  }

  private onKill(e: GameEventMap['enemyKilled']): void {
    if (e.enemyType === 'wyrm_coil') {
      // enemyKilled fires before the pool releases this uid. Orphan crumbles have their own event.
      const pool = this.deps.world().enemyPool;
      for (let i = 0; i < pool.getActiveCount(); i++) {
        const coil = pool.items[pool.getActiveIndex(i)];
        if (coil.uid !== e.enemyId) continue;
        for (const mark of this.wyrms) if (mark.uid === coil.linkUid) mark.breakCoil();
        break;
      }
    }
    const m = this.deps.map;
    const ppu = m.layout.pxPerUnit;
    const px = m.pxX(e.x);
    const py = m.pxY(e.z) - e.y * 0.9 * ppu;
    this.lastKillX = px;
    this.lastKillY = py;
    this.lastKillAt = this.simClock;
    const boss = ENEMY_DEFS[e.enemyType].isBoss === true;
    const detail = this.budget.killDetail(boss);
    const fx = this.deps.fx;
    fx.puffs(px, py - 14, KILL_PUFFS[detail], 12);
    const first = this.firstBounty && e.reward > 0;
    if (first) this.firstBounty = false;
    const sent = first && this.flyGold(e.reward, m.screenX(px), m.screenY(py));
    if (!sent && detail !== 'trace') fx.spawn('coin', px, py - 30, 26, 0, -70, 0.8);
    if (this.deps.bench) return;
    this.popMerge.add(e.reward, px + 26, py - 58, this.simClock, this.budget.load);
    if (this.budget.noteKill()) {
      // A volley: one gold ring + chime for the lot.
      fx.spawn('ring', px, py + 8, 74, 0, 0, 0.5, 0xffd76a);
      fx.spawn('glow', px, py - 24, 56, 0, 0, 0.32, 0xffe7a0);
      this.cue(e.x, (s) => s.playMultiKill());
    }
    if (boss && this.moments && this.deps.world().outcome === 'ongoing') {
      this.counts.bossBeats++;
      this.slowMo.trigger(BOSS_BEAT_SEC, BOSS_BEAT_FLOOR);
    }
  }

  private onHit(e: GameEventMap['enemyHit']): void {
    if (this.deps.bench) return;
    const def = ENEMY_DEFS[e.enemyType];
    if (!resistedHit(def.armor, e.damage) || !this.budget.clink()) return;
    const m = this.deps.map;
    const px = m.pxX(e.x);
    const py = m.pxY(e.z) - (e.y + 0.55) * 0.9 * m.layout.pxPerUnit;
    this.counts.clinks++;
    this.deps.fx.burst('spark', px, py, 2, 6, 110, 0.18, 0xe4ebf2, 240);
    this.cue(e.x, (s) => s.playArmorClink());
  }

  private onLeak(e: GameEventMap['enemyLeaked']): void {
    this.clean.leak();
    if (this.deps.bench) return;
    const m = this.deps.map;
    const px = m.pxX(e.x);
    const py = m.pxY(e.z);
    const fx = this.deps.fx;
    this.counts.castleHits++;
    fx.spawn('ring', px, py + 4, 58, 0, 0, 0.5, 0xff7a66);
    fx.puffs(px, py - 8, 6, 18, 0xd9c2a8);
    fx.spawn('flash', px, py - 30, 42, 0, 0, 0.2, 0xff9a8a);
    this.hearts.spawn(`−${Math.max(1, Math.round(e.livesLost))}`, px, py - 52);
    this.cue(e.x, (s) => s.playCastleHit(e.livesLost >= 2));
    if (this.moments) this.deps.shake(0.012 + 0.006 * Math.min(3, e.livesLost));
  }

  private onSpawn(e: GameEventMap['enemySpawned']): void {
    if (ENEMY_DEFS[e.enemyType].isBoss !== true || this.bosses.has(e.enemyId)) return;
    this.bosses.add(e.enemyId);
    if (this.deps.bench || ENEMY_DEFS[e.enemyType].partOf) return;
    if (e.enemyType === 'dune_wyrm') {
      for (const mark of this.wyrms) if (!mark.uid) {
        mark.reset(e.enemyId);
        break;
      }
    }
    // Bosses are rare: one scan of the pool for the newcomer's spot.
    const pool = this.deps.world().enemyPool;
    for (let i = 0; i < pool.getActiveCount(); i++) {
      const en = pool.items[pool.getActiveIndex(i)];
      if (!en.active || en.uid !== e.enemyId) continue;
      const m = this.deps.map;
      const px = m.pxX(en.x);
      const py = m.pxY(en.z);
      const fx = this.deps.fx;
      this.counts.bossArrivals++;
      fx.spawn('ring', px, py + 6, 112, 0, 0, 0.9, 0xffc27a);
      fx.spawn('ring', px, py + 6, 70, 0, 0, 0.6, 0xfff0c0);
      fx.puffs(px, py, 12, 40, 0xcdb79a);
      if (!e.flying) fx.spawn('crater', px, py + 4, 46, 0, 0, 1.6);
      const id = this.deps.world().level.id;
      let second = false;
      if (isWarlord(id, en.type, en.isSplitChild)) {
        // Inspect the live pool even for two spawns in one render frame, or a leak just before this one.
        for (let j = 0; j < pool.getActiveCount(); j++) {
          const other = pool.items[pool.getActiveIndex(j)];
          if (other !== en && other.active && other.hp > 0 && isWarlord(id, other.type, other.isSplitChild)) {
            second = true;
            break;
          }
        }
      }
      if (second) this.arrival.start(px, py);
      this.cue(en.x, (s) => second ? s.playTwinArrival() : s.playBossArrive());
      if (this.moments) this.deps.shake(BALANCE.camera.bossHitShake * 0.5);
      return;
    }
  }

  private onWaveStart(e: GameEventMap['waveStarted']): void {
    this.stragglerWatch.reset();
    if (this.deps.bench) return;
    const w = this.deps.world();
    const lay = w.level.layout2d;
    const def = w.level.waves[e.waveIndex];
    if (!lay || !def) return;
    const entries = waveEntranceCounts(def.groups, lay.paths, lay.flightPath, (ty) => Boolean(ENEMY_DEFS[ty as keyof typeof ENEMY_DEFS]?.flying));
    const m = this.deps.map;
    for (const entry of entries) {
      if (entry.flying || entry.path.length === 0) continue;
      const p = entry.path[0];
      this.counts.caveBursts++;
      this.deps.fx.puffs(m.pxX(p.x), m.pxY(p.z), 5, 22, 0xd8c6a6);
    }
  }

  private onWaveClear(e: GameEventMap['waveCompleted']): void {
    if (this.deps.bench) return;
    const w = this.deps.world();
    // Count the final clear towards decorations even when the win replaces the stinger.
    const streak = this.clean.clear();
    if (!w.waveSystem.isEndless && e.waveIndex + 1 >= w.level.waves.length) return;
    if (w.outcome !== 'ongoing') return;
    this.counts.waveClears++;
    const showStreak = streak >= CLEAN_STREAK_SHOW;
    this.deps.sound()?.setScreenPan(0);
    this.deps.sound()?.playWaveClear(showStreak);
    setText(this.stinger, t('feel.waveCleared', { n: e.waveIndex + 1 }));
    this.stingerT = 0;
    this.stingerCalm = this.deps.reducedMotion();
    this.stinger.alpha = 0;
    this.stinger.scale.set(1);
    this.stinger.position.set(this.screenW / 2, this.screenH * 0.24);
    this.stinger.visible = true;
    this.streakLine.visible = showStreak;
    if (showStreak) {
      setText(this.streakLine, t('feel.cleanStreak', { n: streak }));
      this.streakLine.alpha = 0;
      this.streakLine.position.set(this.screenW / 2, this.screenH * 0.24 + this.stinger.height * 0.5 + 4);
    }
    const bonus = e.bonus > 0 ? w.scaleWaveBonus(e.bonus) : 0;
    const at = bonus > 0 ? this.deps.hornPx() : null;
    if (at) {
      if (!this.payFromHorn(bonus)) this.deps.fx.spawn('coin', at.x, at.y, 30, 0, -80, 0.9);
      this.deps.goldPops.spawn(bonus, at.x + 10, at.y - 20);
    }
  }

  /**
   * A purse-sized payout (wave bonus, early call): coins fly from the horn into the gold counter.
   * False when nothing flies (bench, reduced motion, nothing paid): the caller keeps the old coin.
   */
  payFromHorn(amount: number): boolean {
    if (this.deps.bench || this.deps.reducedMotion() || !(amount > 0)) return false;
    const h = this.deps.hornScreen();
    return this.flyGold(amount, h.x, h.y);
  }

  private flyGold(amount: number, x: number, y: number): boolean {
    if (this.deps.bench || this.deps.reducedMotion()) return false;
    this.deps.goldScreen(this.goldAt);
    this.coinFlight.setSize(this.goldAt.size);
    this.coinFlight.setTarget(this.goldAt.x, this.goldAt.y);
    const sent = this.coinFlight.launch(amount, x, y);
    if (sent > 0) this.coinFlights++;
    return sent > 0;
  }

  private onWin(): void {
    // The sim clock stops with the win: show the bounties still held for merging now.
    this.popMerge.drain();
    if (this.deps.bench) return;
    // Only a real final blow (a kill just before the win), not a forced or scripted end.
    if (this.simClock - this.lastKillAt > FINAL_KILL_WINDOW) return;
    const fx = this.deps.fx;
    const px = this.lastKillX;
    const py = this.lastKillY;
    this.counts.finalBlows++;
    fx.spawn('ring', px, py + 10, 120, 0, 0, 0.9, 0xffd76a);
    fx.spawn('ring', px, py + 10, 76, 0, 0, 0.6, 0xfff0c0);
    fx.spawn('glow', px, py - 30, 130, 0, 0, 0.9, 0xffe7a0);
    fx.spawn('flash', px, py - 30, 70, 0, 0, 0.25, 0xfff4cc);
    fx.burst('spark', px, py - 30, 16, 10, 200, 0.9, 0xffe08a, 220);
    this.deps.sound()?.setScreenPan(0);
    this.deps.sound()?.playFinalBlow();
    if (!this.moments) return;
    this.deps.shake(0.05);
    this.slowMo.trigger(FINAL_BEAT_SEC, FINAL_BEAT_FLOOR);
    this.endHold = FINAL_BEAT_SEC;
  }

  debug(): FeelDebug {
    return {
      budget: this.budget.stats,
      load: Math.round(this.budget.load * 100) / 100,
      slowMo: { active: this.slowMo.active, triggers: this.slowMo.triggers, scale: this.slowMo.scale() },
      holdingEnd: this.holdingEnd,
      counts: this.counts,
      stinger: { shown: this.stinger.visible, text: this.stinger.text, streak: this.streakLine.visible ? this.streakLine.text : '' },
      cleanStreak: { streak: this.clean.streak, best: this.clean.best },
      hearts: this.hearts.active,
      goldMerge: { emitted: this.popMerge.stats.emitted, merged: this.popMerge.stats.merged, open: this.popMerge.open },
      stragglers: { shown: this.stragglers.shown, peak: this.stragglerWatch.peak },
      lowLivesCues: this.lowLives.fired,
      coins: { active: this.coinFlight.active, landed: this.coinFlight.landed, flights: this.coinFlights },
      stunStars: this.stunStars.shown,
      burnFlames: this.burnFlames.shown,
      gate: { near: this.gateNear, level: Math.round(this.gateWatch.level * 100) / 100, bells: this.gateWatch.bells },
      castleSmoke: { stage: this.castleSmoke.stage, puffs: this.castleSmoke.emitted, embers: this.castleSmoke.embers, alive: this.plume.alive },
      bossBar: { shown: this.bossBar.showing, mask: this.bossBar.mask, restored: this.bossBar.restored, exposed: this.wyrms.some(m => m.exposed > 0), crowns: this.bossBar.crowns, gateCrown: this.arrival.root.visible, pips: this.bossBar.pips, slot: this.bossBar.bounds, frac: Math.round(this.bossBar.frac * 1000) / 1000, tracked: this.bosses.count },
      bossSteps: { steps: this.bossSteps.steps, paced: this.bossSteps.tracked },
    };
  }
}
