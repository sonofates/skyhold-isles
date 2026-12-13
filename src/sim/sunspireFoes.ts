import * as dm from './dmath.ts';
/**
 * Chapter six foes (Sunspire Dunes, i46–i54; docs/sky6/sky6-foes.md), kept apart from
 * enemySystem.ts, which calls in through a few small hooks:
 *
 * - **Mirage Dancer** (`mirage`): every few seconds it casts a Mirage (`mirage_double`) ahead of itself
 *   on its lane. A Mirage is a real, targetable foe with a share of the dancer's HP and no armor, but it
 *   pays nothing, costs no lives and is never a kill: it fades after a few seconds, at the goal, or as
 *   soon as its dancer is gone. Towers that aim at the foremost foe waste their shots on it.
 * - **Glasswing** (`glasswing`): no single hit takes more than a share of its max HP (after armor).
 * - **Dune Wyrm** (`dune_wyrm`, final boss): arrives with three Wyrm Coils (`wyrm_coil`) that trail it
 *   (each coil never walks closer than the spacing to the one in front). Every living coil turns aside
 *   a quarter of each hit on the head. At half health it molts once: one broken coil grows back and two
 *   Mirage Dancers join. When the head is gone (killed or leaked), its coils crumble.
 *
 * Links are by uid (`EnemyEntity.linkUid`), refreshed once per tick before the movement pass and only
 * after a link was ever made in this world, so islands without these foes run exactly as before.
 */
import type { EventBus } from '../core/eventBus.ts';
import type { ObjectPool } from '../core/pool.ts';
import type { EnemyType } from '../core/types.ts';
import { CHAPTER6_ENEMY_TYPES, ELITE_MODIFIERS, ENEMY_DEFS } from '../data/enemies.ts';
import type { LevelDef } from '../data/levels/types.ts';
import type { EnemyEntity } from './entities.ts';

/** Mirages are never cast closer than this to the goal (they would only fade on arrival). */
export const MIRAGE_GOAL_MARGIN = 1.5;
/** Mirage Dancer: retry cadence when a cast is not possible (too many mirages, too close to the goal). */
export const MIRAGE_RETRY_INTERVAL = 0.5;
/** Dune Wyrm: summoned Mirage Dancers land this far behind the head, spaced by the step. */
export const WYRM_SUMMON_BACK = 0.9;
export const WYRM_SUMMON_STEP = 0.45;
/** Gold per Mirage Dancer the Dune Wyrm summons (a story dancer pays its full 8). */
export const WYRM_SUMMON_REWARD = 3;
/** Radius reported with the Dune Wyrm's `bossPhase` event (FX ring only). */
export const WYRM_PHASE_RADIUS = 4.4;

export type LinkedSpawn = (
  type: EnemyType,
  lane: number,
  dist: number,
  maxHp: number,
  speed: number,
  reward: number,
  livesCost: number,
  scaleOverride: number,
  rawSpeed: boolean,
) => EnemyEntity | null;

export interface SunspireHost {
  readonly pool: ObjectPool<EnemyEntity>;
  readonly events: EventBus;
  /** `EnemySystem.initEnemyAt` (resets every field, emits `enemySpawned`). */
  readonly spawn: LinkedSpawn;
  readonly scaleReward: (base: number) => number;
  /**
   * Puts a foe made during the abilities pass into this tick's spatial hash (like the Glacier Warden's
   * beetles and the boss's mites), so towers, splash and the hero see it at once.
   */
  readonly insertHash: (e: EnemyEntity) => void;
}

/** `EnemyEntity.linkLimit` of a Mirage / Wyrm Coil whose owner is gone (it fades / crumbles). */
export const LINK_GONE = -Infinity;

const _owners: number[] = [];
const _linked: number[] = [];

export class SunspireFoes {
  /** A Mirage or a Wyrm Coil was made in this world (links are only tracked from then on). */
  linking = false;

  private readonly host: SunspireHost;

  constructor(host: SunspireHost) {
    this.host = host;
  }

  /** A Dune Wyrm just spawned from a wave: its coils spawn with it (same lane, same scaling). */
  onSpawn(e: EnemyEntity, hpMul: number, elite: boolean): void {
    const ability = ENEMY_DEFS[e.type].ability;
    if (ability?.kind !== 'wyrm') return;
    let grown = 0;
    for (let k = 1; k <= ability.coils; k++) {
      if (this.growCoil(e, k, 0, hpMul, elite)) grown++;
    }
    e.linkIndex = ability.coils;
    e.linkedAlive = grown;
  }

  private growCoil(head: EnemyEntity, index: number, dist: number, hpMul: number, elite: boolean): EnemyEntity | null {
    const def = ENEMY_DEFS.wyrm_coil;
    const coil = this.host.spawn(
      'wyrm_coil',
      head.lane,
      dist,
      dm.max(1, dm.round(def.maxHp * hpMul)),
      def.speed,
      elite ? dm.round(def.reward * ELITE_MODIFIERS.rewardMul) : def.reward,
      def.livesCost,
      elite ? ELITE_MODIFIERS.scaleMul : 1,
      false,
    );
    if (!coil) return null;
    this.linking = true;
    coil.linkUid = head.uid;
    coil.linkIndex = index;
    // Held where it spawned until the next refresh places it behind its leader.
    coil.linkLimit = dist;
    if (elite) {
      coil.elite = true;
      coil.armor += ELITE_MODIFIERS.armorBonus;
      coil.baseArmor = coil.armor;
    }
    return coil;
  }

  /**
   * Once per tick, before the movement pass: every owner's count of living Mirages / Coils, and every
   * linked foe's walking limit (`LINK_GONE` when its owner is gone). Owners that died this tick count as gone.
   */
  refreshLinks(): void {
    if (!this.linking) return;
    const { pool } = this.host;
    _owners.length = 0;
    _linked.length = 0;
    const n = pool.getActiveCount();
    for (let pos = 0; pos < n; pos++) {
      const idx = pool.getActiveIndex(pos);
      const e = pool.items[idx];
      if (e.type === 'mirage' || e.type === 'dune_wyrm') {
        e.linkedAlive = 0;
        if (e.hp > 0) _owners.push(idx);
      } else if (e.linkUid > 0) {
        _linked.push(idx);
      }
    }
    for (let i = 0; i < _linked.length; i++) {
      const e = pool.items[_linked[i]];
      let owner: EnemyEntity | null = null;
      for (let j = 0; j < _owners.length; j++) {
        const o = pool.items[_owners[j]];
        if (o.uid === e.linkUid) {
          owner = o;
          break;
        }
      }
      if (!owner) {
        e.linkLimit = LINK_GONE;
        continue;
      }
      if (e.hp > 0) owner.linkedAlive++;
      if (e.type !== 'wyrm_coil') {
        e.linkLimit = Infinity;
        continue;
      }
      // The leader: the living coil just in front (highest lower index), else the head.
      let leaderDist = owner.dist;
      let best = 0;
      for (let j = 0; j < _linked.length; j++) {
        const m = pool.items[_linked[j]];
        if (m === e || m.linkUid !== e.linkUid || m.type !== 'wyrm_coil' || m.hp <= 0) continue;
        if (m.linkIndex < e.linkIndex && m.linkIndex > best) {
          best = m.linkIndex;
          leaderDist = m.dist;
        }
      }
      const ability = ENEMY_DEFS[owner.type].ability;
      const spacing = ability?.kind === 'wyrm' ? ability.coilSpacing : 1;
      e.linkLimit = leaderDist - spacing;
    }
  }

  /**
   * Movement pass, before the kill check. Returns true when `e` left the pool here: a Mirage struck
   * down or orphaned, a coil whose wyrm is gone. Also plays the Dune Wyrm's molt.
   */
  beforeMove(e: EnemyEntity, pos: number, currentHpScale: number): boolean {
    if (e.type === 'dune_wyrm') {
      this.updateMolt(e, currentHpScale);
      return false;
    }
    if (e.linkUid <= 0) return false;
    if (e.type === 'mirage_double' && (e.hp <= 0 || e.linkLimit === LINK_GONE)) {
      this.fade(e, pos, e.hp <= 0 ? 'struck' : 'dancer');
      return true;
    }
    if (e.type === 'wyrm_coil' && e.linkLimit === LINK_GONE && e.hp > 0) {
      this.host.events.emit('wyrmCoilCrumble', { enemyId: e.uid, x: e.x, y: e.y + e.height * 0.5, z: e.z });
      this.release(e, pos);
      return true;
    }
    return false;
  }

  /** Movement pass, after the step: a coil never walks past its limit (it waits, never backs up). */
  clampMove(e: EnemyEntity, prevDist: number): void {
    if (e.type === 'wyrm_coil' && e.linkUid > 0 && e.dist > e.linkLimit) {
      e.dist = dm.max(prevDist, e.linkLimit);
    }
  }

  /** Movement pass, before the leak check: a Mirage's clock, and it fades at the goal instead of leaking. */
  afterMove(e: EnemyEntity, pos: number, dt: number): boolean {
    if (e.type !== 'mirage_double') return false;
    e.abilityTimer = dm.max(0, e.abilityTimer - dt);
    if (e.abilityTimer === 0 || e.dist >= e.totalDist - 0.05) {
      this.fade(e, pos, 'faded');
      return true;
    }
    return false;
  }

  private fade(e: EnemyEntity, pos: number, reason: 'struck' | 'faded' | 'dancer'): void {
    this.host.events.emit('mirageFade', { enemyId: e.uid, x: e.x, y: e.y + e.height * 0.5, z: e.z, reason });
    this.release(e, pos);
  }

  /** Leaves the pool without a kill or a leak: soldiers / the hero holding it let go (like a leak). */
  private release(e: EnemyEntity, pos: number): void {
    if (e.blockers > 0 || e.heroBlockers > 0) {
      e.blockers = 0;
      e.heroBlockers = 0;
      e.heroDamageReduction = 0;
      this.host.events.emit('enemyUnblocked', { enemyId: e.uid, enemyType: e.type, x: e.x, y: e.y, z: e.z });
    }
    this.host.pool.releaseAtActivePos(pos);
  }

  /**
   * Second pass (abilities): a Mirage Dancer's cast. A stunned dancer holds its clock; frozen ones are
   * skipped by the caller like every other caster.
   */
  updateMirage(dancer: EnemyEntity, dt: number): void {
    const ability = ENEMY_DEFS.mirage.ability;
    if (ability?.kind !== 'mirage' || dancer.stunTimer > 0) return;
    dancer.abilityTimer -= dt;
    if (dancer.abilityTimer > 0) return;
    const at = dancer.dist + ability.ahead;
    if (dancer.linkedAlive >= ability.maxDoubles || at >= dancer.totalDist - MIRAGE_GOAL_MARGIN) {
      dancer.abilityTimer = MIRAGE_RETRY_INTERVAL;
      return;
    }
    const mirage = this.host.spawn(
      'mirage_double',
      dancer.lane,
      at,
      dm.max(1, dm.round(dancer.maxHp * ability.doubleHpFrac)),
      dancer.speed,
      0,
      0,
      dancer.elite ? ELITE_MODIFIERS.scaleMul : 1,
      true,
    );
    dancer.abilityTimer = ability.interval;
    if (!mirage) return;
    this.host.insertHash(mirage);
    this.linking = true;
    mirage.linkUid = dancer.uid;
    mirage.abilityTimer = ability.doubleSec;
    dancer.linkedAlive++;
    this.host.events.emit('mirageCast', {
      enemyId: dancer.uid,
      mirageId: mirage.uid,
      x: dancer.x,
      y: dancer.y + dancer.height * 0.6,
      z: dancer.z,
      toX: mirage.x,
      toY: mirage.y + mirage.height * 0.6,
      toZ: mirage.z,
    });
  }

  /** Dune Wyrm at `moltAt`: one broken coil grows back and Mirage Dancers join, once. */
  private updateMolt(e: EnemyEntity, currentHpScale: number): void {
    const ability = ENEMY_DEFS.dune_wyrm.ability;
    if (ability?.kind !== 'wyrm' || e.bossPhase >= 1 || e.hp <= 0 || e.hp > e.maxHp * ability.moltAt) return;
    e.bossPhase = 1;
    const { events } = this.host;
    events.emit('bossPhase', { enemyId: e.uid, enemyType: e.type, phase: 1, x: e.x, y: e.y + 0.2, z: e.z, radius: WYRM_PHASE_RADIUS });
    let regrown = 0;
    if (e.linkedAlive < ability.coils) {
      const hpMul = e.maxHp / ENEMY_DEFS.dune_wyrm.maxHp;
      const dist = dm.max(0, e.dist - ability.coilSpacing * (e.linkedAlive + 1));
      if (this.growCoil(e, e.linkIndex + 1, dist, hpMul, e.elite)) {
        e.linkIndex++;
        e.linkedAlive++;
        regrown = 1;
      }
    }
    events.emit('wyrmMolt', { enemyId: e.uid, x: e.x, y: e.y + e.height * 0.5, z: e.z, regrown });
    const dancer = ENEMY_DEFS.mirage;
    const hp = dm.max(1, dm.round(dancer.maxHp * currentHpScale));
    let summoned = 0;
    for (let k = 0; k < ability.summonCount; k++) {
      const d = this.host.spawn(
        'mirage',
        e.lane,
        dm.max(0, e.dist - WYRM_SUMMON_BACK - k * WYRM_SUMMON_STEP),
        hp,
        dancer.speed,
        this.host.scaleReward(WYRM_SUMMON_REWARD),
        dancer.livesCost,
        1,
        false,
      );
      if (d) summoned++;
    }
    if (summoned > 0) events.emit('bossSummon', { x: e.x, y: e.y + 0.8, z: e.z, count: summoned });
  }

  /**
   * `applyDamage`, after armor and marks: the Glasswing's cap and the Dune Wyrm's coil guard. Returns
   * the damage that goes on (to shields, then HP).
   */
  shapeDamage(e: EnemyEntity, reduced: number): number {
    const ability = ENEMY_DEFS[e.type].ability;
    if (ability?.kind === 'glass') {
      const cap = dm.max(1, dm.round(e.maxHp * ability.capFrac));
      if (reduced > cap) {
        this.host.events.emit('glassGlance', { enemyId: e.uid, x: e.x, y: e.y + e.height * 0.6, z: e.z, blocked: reduced - cap });
        return cap;
      }
    } else if (ability?.kind === 'wyrm' && e.linkedAlive > 0) {
      const guard = dm.min(0.9, ability.coilGuard * e.linkedAlive);
      return dm.max(1, dm.round(reduced * (1 - guard)));
    }
    return reduced;
  }
}

// --- Endless ---------------------------------------------------------------------------------------

/**
 * Chapter-six endless spotlight rotation (Sunspire Dunes islands): Mirage Dancers and Glasswings paired
 * with the foes they combine worst with (mirages in front of shields and golems, glass kites with moths
 * and hounds), plus chapter-five foes so the rotation stays varied. The 10th, 20th, ... endless wave is
 * led by the Dune Wyrm.
 */
export const ENDLESS_CHAPTER6_SPOTLIGHTS: readonly (readonly EnemyType[])[] = [
  ['mirage', 'glasswing'],
  ['glasswing', 'duskhound'],
  ['mirage', 'sledguard'],
  ['glasswing', 'draftwing'],
  ['mirage', 'healer'],
  ['glasswing', 'veilcaster'],
  ['mirage', 'golem'],
  ['glasswing', 'rimebeetle'],
];

/** Spotlight tuning for the chapter-six foes (dancers stay few, glass kites come in a loose flight). */
export const CHAPTER6_SPOTLIGHT_TUNING: Readonly<Partial<Record<EnemyType, { base: number; perWave: number; max: number; interval: number }>>> = {
  mirage: { base: 2, perWave: 0.4, max: 10, interval: 1.2 },
  glasswing: { base: 3, perWave: 0.55, max: 14, interval: 0.75 },
};

/** The endless lead boss on chapter-six islands. */
export const CHAPTER6_ENDLESS_LEAD: EnemyType = 'dune_wyrm';

const CHAPTER6_STORY_SET: ReadonlySet<string> = new Set<string>(CHAPTER6_ENEMY_TYPES);
const _chapterSixLevelCache = new WeakMap<LevelDef, boolean>();

/** True when `level`'s story waves include any chapter-six foe (`mirage | glasswing | dune_wyrm`). */
export function hasChapterSixEnemies(level: LevelDef): boolean {
  const cached = _chapterSixLevelCache.get(level);
  if (cached !== undefined) return cached;
  const found = level.waves.some((w) => w.groups.some((g) => CHAPTER6_STORY_SET.has(g.enemyType)));
  _chapterSixLevelCache.set(level, found);
  return found;
}
