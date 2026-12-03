/**
 * Chapter six foes (Sunspire Dunes, docs/sky6/sky6-foes.md): Mirage Dancer, Glasswing and the Dune
 * Wyrm (with its Mirages and Wyrm Coils), end to end: data, records, sim mechanics, hashing, a full
 * test-only run and Endless.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { EnemyType, TowerType } from '../../src/core/types.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import {
  CHAPTER5_ENEMY_DEFS,
  CHAPTER6_ENEMY_DEFS,
  CHAPTER6_ENEMY_MELEE,
  CHAPTER6_ENEMY_TYPES,
  ELITE_MODIFIERS,
  ENEMY_DEFS,
  ENEMY_TYPES,
} from '../../src/data/enemies.ts';
import { ENDLESS_UNSCALED_TYPES, poolWeight } from '../../src/data/endlessMutators.ts';
import type { LevelDef } from '../../src/data/levels/types.ts';
import { I16 } from '../../src/data/levels2d/i16.ts';
import { ENEMY_MELEE } from '../../src/data/soldiers.ts';
import { DATA_TR } from '../../src/i18n/dataTr.ts';
import { resolveEnemyType } from '../../src/render2d/artResolve.ts';
import { ENEMY_SPAWNS, runEnemyTypes } from '../../src/render2d/enemyArtSet.ts';
import { enemyArtFor, parseManifest } from '../../src/render2d/manifest.ts';
import type { EnemyEntity } from '../../src/sim/entities.ts';
import { computeSimStateHash } from '../../src/sim/replay.ts';
import { acquireTarget, attackReach } from '../../src/sim/targeting.ts';
import { towerStats } from '../../src/data/towers.ts';
import { ENDLESS_CHAPTER6_SPOTLIGHTS, hasChapterSixEnemies, MIRAGE_RETRY_INTERVAL } from '../../src/sim/sunspireFoes.ts';
import { buildEndlessWaveDef, hasChapterFiveEnemies } from '../../src/sim/waveSystem.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { allEnemyEntries, ENEMY_LORE } from '../../src/ui/content/codexData.ts';
import { SightingQueue } from '../../src/ui/content/firstSighting.ts';
import { waveHint } from '../../src/ui/content/waveHints.ts';
import { ENEMY_BADGE_META, ENEMY_ICON_SVGS } from '../../src/ui/icons.ts';
import { InvariantMonitor } from '../../qa/bot/invariants.ts';
import { runLevelBalanceSim } from '../../scripts/balanceSim.ts';
import { balanceBuildOrder } from '../../scripts/lib/specializationBuilds.ts';

const DT = BALANCE.fixedDt;
const MIRAGE = CHAPTER6_ENEMY_DEFS.mirage.ability;
const GLASS = CHAPTER6_ENEMY_DEFS.glasswing.ability;
const WYRM = CHAPTER6_ENEMY_DEFS.dune_wyrm.ability;
const noop = (): void => {};
const ROOT = resolve(import.meta.dirname, '../..');
const M = parseManifest(JSON.parse(readFileSync(resolve(ROOT, 'public/art2d/manifest.json'), 'utf8')) as Record<string, unknown>);
const onDisk = (p: string): boolean => existsSync(resolve(ROOT, 'public/art2d', p));
const PARTS = ['mirage_double', 'wyrm_coil'] as const;

/** A 2D plot island (I16) with the first `plots` plots built as `type` and plenty of gold. */
function plotWorld(type: TowerType = 'archer', plots = Infinity) {
  const events = new EventBus();
  const world = new SimWorld(I16, events);
  world.gold = 999_999;
  const count = Math.min(plots, I16.layout2d!.plots.length);
  for (let p = 0; p < count; p++) world.placeTowerOnPlot(p, type);
  return { world, events };
}

/** Enemy pass only. */
function enemyStep(world: SimWorld, seconds: number): void {
  const frames = Math.max(1, Math.round(seconds / DT));
  for (let i = 0; i < frames; i++) world.enemySystem.update(DT, noop, noop, world.towers, 1);
}

function active(world: SimWorld, type?: EnemyType): EnemyEntity[] {
  const out: EnemyEntity[] = [];
  const pool = world.enemyPool;
  for (let i = 0; i < pool.getActiveCount(); i++) {
    const e = pool.items[pool.getActiveIndex(i)];
    if (e.active && (!type || e.type === type)) out.push(e);
  }
  return out;
}

function eventLog(events: EventBus) {
  const log = {
    casts: 0,
    fades: [] as string[],
    glances: [] as number[],
    phases: [] as number[],
    molts: [] as number[],
    summons: [] as number[],
    crumbles: 0,
    killed: [] as string[],
    leaked: [] as string[],
  };
  events.on('mirageCast', () => log.casts++);
  events.on('mirageFade', (e) => log.fades.push(e.reason));
  events.on('glassGlance', (e) => log.glances.push(e.blocked));
  events.on('bossPhase', (e) => log.phases.push(e.phase));
  events.on('wyrmMolt', (e) => log.molts.push(e.regrown));
  events.on('bossSummon', (e) => log.summons.push(e.count));
  events.on('wyrmCoilCrumble', () => log.crumbles++);
  events.on('enemyKilled', (e) => log.killed.push(e.enemyType));
  events.on('enemyLeaked', (e) => log.leaked.push(e.enemyType));
  return log;
}

describe('chapter six roster wiring', () => {
  it.each(CHAPTER6_ENEMY_TYPES)('%s: defs, melee and bestiary slot', (type) => {
    expect(ENEMY_DEFS[type]).toBe(CHAPTER6_ENEMY_DEFS[type]);
    expect(ENEMY_MELEE[type]).toBe(CHAPTER6_ENEMY_MELEE[type]);
    expect(ENEMY_TYPES).toContain(type);
    // Bestiary order: the boss with the bosses, ordinary foes before them, the Dreadnought very last.
    if (ENEMY_DEFS[type].isBoss) expect(ENEMY_TYPES.indexOf(type)).toBeGreaterThan(ENEMY_TYPES.indexOf('eclipse_sovereign'));
    else if (type !== 'wyrm_coil') expect(ENEMY_TYPES.indexOf(type)).toBeLessThan(ENEMY_TYPES.indexOf('tempest'));
    expect(ENEMY_TYPES[ENEMY_TYPES.length - 1]).toBe('boss');
  });

  it.each(CHAPTER6_ENEMY_TYPES)('%s: codex lore, HUD badge + glyph and Turkish text', (type) => {
    expect(ENEMY_LORE[type].blurb.length).toBeGreaterThan(10);
    expect(ENEMY_LORE[type].blurb.length).toBeLessThanOrEqual(90);
    expect(ENEMY_LORE[type].counter).toBe(CHAPTER6_ENEMY_DEFS[type].counterHint);
    expect(ENEMY_BADGE_META[type].label).toBeTruthy();
    expect(ENEMY_ICON_SVGS[type]).toContain('<svg');
    expect(DATA_TR.enemies[type]?.name).toBeTruthy();
    expect(DATA_TR.enemies[type]?.desc).toBeTruthy();
    expect(DATA_TR.enemies[type]?.counter).toBeTruthy();
    for (const tag of ENEMY_LORE[type].tags) expect(DATA_TR.tags[tag], tag).toBeTruthy();
  });

  it.each(CHAPTER6_ENEMY_TYPES)('%s: own manifest art; a tinted placeholder until the files land, then its own', (type) => {
    expect(enemyArtFor(M, type, ENEMY_DEFS[type].flying).art).toBe(type);
    const art = M.enemies[type];
    expect(art.file).toBe(`enemy-${type}.webp`);
    expect(art.back).toBe(`enemy-${type}-back.webp`);
    expect(art.sheet?.side).toBeUndefined();
    expect(art.death).toBe(`anim/${type}-death.json`);
    expect(art.attack).toBe(`anim/${type}-attack.json`);
    const now = resolveEnemyType(M, type, ENEMY_DEFS[type].flying, onDisk);
    expect(onDisk(M.enemies[now.key].file), `${type} → ${now.key}`).toBe(true);
    if (!now.own) {
      expect(art.fallback).toBeDefined();
      expect(now.chain[1]).toBe(art.fallback!.art);
    }
    expect(resolveEnemyType(M, type, ENEMY_DEFS[type].flying, () => true)).toMatchObject({ key: type, own: true });
  });

  it('a Mirage falls back to the Mirage Dancer art first (a paler dancer)', () => {
    expect(M.enemies.mirage_double.fallback?.art).toBe('mirage');
    const dancerOnly = (p: string): boolean => !p.includes('mirage_double') && (p.includes('enemy-mirage') || p.includes('anim/mirage') || onDisk(p));
    expect(resolveEnemyType(M, 'mirage_double', false, dancerOnly)).toMatchObject({ key: 'mirage', own: false });
  });

  it('Mirages and Wyrm Coils are parts: no codex tile, no first-sighting card; the parents have both', () => {
    expect(ENEMY_DEFS.mirage_double.partOf).toBe('mirage');
    expect(ENEMY_DEFS.wyrm_coil.partOf).toBe('dune_wyrm');
    const ids = allEnemyEntries().map((e) => e.id);
    for (const p of PARTS) expect(ids).not.toContain(p);
    for (const t of ['mirage', 'glasswing', 'dune_wyrm']) expect(ids).toContain(t);
    const seen = new Set<string>();
    const q = new SightingQueue({ hasSeen: (id) => seen.has(id), markSeen: (id) => (seen.has(id) ? false : (seen.add(id), true)) });
    for (const p of PARTS) expect(q.offerEnemy(p)).toBe(false);
    expect(q.offerEnemy('mirage')).toBe(true);
    expect(q.offerEnemy('dune_wyrm')).toBe(true);
  });

  it('the Dune Wyrm is boss-class; spawns and endless weights are declared', () => {
    expect(ENEMY_DEFS.dune_wyrm.isBoss).toBe(true);
    expect(ENEMY_DEFS.mirage.isBoss).toBeUndefined();
    expect(ENEMY_DEFS.glasswing.isBoss).toBeUndefined();
    expect(ENEMY_DEFS.glasswing.flying).toBe(true);
    expect(ENDLESS_UNSCALED_TYPES).toContain('dune_wyrm');
    expect(ENEMY_SPAWNS.mirage).toEqual(['mirage_double']);
    expect([...runEnemyTypes({ waves: [{ groups: [{ enemyType: 'dune_wyrm', count: 1, spawnInterval: 1, startDelay: 0 }] }] } as never)].sort())
      .toEqual(['dune_wyrm', 'mirage', 'mirage_double', 'wyrm_coil']);
    expect(poolWeight('mirage')).toBe(1 + MIRAGE!.maxDoubles);
    expect(poolWeight('dune_wyrm')).toBeGreaterThanOrEqual(1 + WYRM!.coils + 1 + WYRM!.summonCount * (1 + MIRAGE!.maxDoubles));
  });

  it('balance vs chapter five is as documented (docs/sky6/sky6-foes.md)', () => {
    expect(ENEMY_DEFS.dune_wyrm.maxHp).toBeGreaterThan(CHAPTER5_ENEMY_DEFS.eclipse_sovereign.maxHp);
    expect(ENEMY_DEFS.dune_wyrm.livesCost).toBe(CHAPTER5_ENEMY_DEFS.eclipse_sovereign.livesCost);
    expect(ENEMY_DEFS.mirage_double.maxHp).toBe(Math.floor(ENEMY_DEFS.mirage.maxHp * MIRAGE!.doubleHpFrac));
    expect(ENEMY_DEFS.mirage_double.reward).toBe(0);
    expect(ENEMY_DEFS.mirage_double.livesCost).toBe(0);
    // Three coils turn aside 75 % of a hit on the head.
    expect(WYRM!.coils * WYRM!.coilGuard).toBe(0.75);
  });

  it('wave hints name the new foes', () => {
    const w = (t: EnemyType) => ({ groups: [{ enemyType: t, count: 1, spawnInterval: 1, startDelay: 0 }] });
    expect(waveHint(w('mirage') as never)).toMatch(/Mirage/);
    expect(waveHint(w('glasswing') as never)).toMatch(/Glasswing/);
    expect(waveHint(w('dune_wyrm') as never)).toMatch(/Final boss/);
  });
});

describe('Mirage Dancer', () => {
  function dancerWorld(towers = 0) {
    const { world, events } = plotWorld('archer', towers);
    const dancer = world.enemySystem.spawnEnemy('mirage')!;
    dancer.dist = world.groundPath.totalLength * 0.4;
    dancer.speed = 0;
    return { world, events, dancer, log: eventLog(events) };
  }

  it(`casts a Mirage ${MIRAGE!.ahead} units ahead after ${MIRAGE!.firstSec} s, then every ${MIRAGE!.interval} s; each fades after ${MIRAGE!.doubleSec} s`, () => {
    const { world, dancer, log } = dancerWorld();
    enemyStep(world, MIRAGE!.firstSec - 0.2);
    expect(log.casts).toBe(0);
    enemyStep(world, 0.3);
    expect(log.casts).toBe(1);
    const [m] = active(world, 'mirage_double');
    expect(m).toBeDefined();
    expect(m.dist).toBeCloseTo(dancer.dist + MIRAGE!.ahead, 6);
    expect(m.lane).toBe(dancer.lane);
    expect(m.maxHp).toBe(Math.round(dancer.maxHp * MIRAGE!.doubleHpFrac));
    expect(m.armor).toBe(0);
    expect(m.reward).toBe(0);
    expect(m.livesCost).toBe(0);
    expect(m.linkUid).toBe(dancer.uid);
    // The mirage walks like the dancer (here: parked).
    expect(m.speed).toBe(dancer.speed);
    enemyStep(world, MIRAGE!.doubleSec - 0.3);
    expect(active(world, 'mirage_double')).toHaveLength(1);
    enemyStep(world, 0.4);
    expect(active(world, 'mirage_double')).toHaveLength(0);
    expect(log.fades).toEqual(['faded']);
    // Next cast one interval after the first.
    enemyStep(world, MIRAGE!.interval - MIRAGE!.doubleSec - 0.4);
    expect(log.casts).toBe(1);
    enemyStep(world, 0.4);
    expect(log.casts).toBe(2);
    expect(log.killed).toEqual([]);
  });

  it(`never keeps more than ${MIRAGE!.maxDoubles} Mirages; a stunned dancer holds its cast`, () => {
    const { world, dancer, log } = dancerWorld();
    for (let k = 0; k < 4; k++) {
      dancer.abilityTimer = 0;
      enemyStep(world, DT);
    }
    expect(active(world, 'mirage_double')).toHaveLength(MIRAGE!.maxDoubles);
    expect(log.casts).toBe(MIRAGE!.maxDoubles);
    expect(dancer.abilityTimer).toBeCloseTo(MIRAGE!.interval > MIRAGE_RETRY_INTERVAL ? MIRAGE_RETRY_INTERVAL : 0, 6);
    for (const m of active(world, 'mirage_double')) m.hp = 0;
    enemyStep(world, DT);
    dancer.stunTimer = 2;
    dancer.abilityTimer = 0.05;
    enemyStep(world, 1);
    expect(log.casts).toBe(MIRAGE!.maxDoubles);
    enemyStep(world, 1.2);
    expect(log.casts).toBe(MIRAGE!.maxDoubles + 1);
  });

  it('a fresh Mirage joins this tick’s spatial hash at once (like other mid-tick summons)', () => {
    const { world, dancer, log } = dancerWorld();
    dancer.abilityTimer = 0;
    enemyStep(world, DT);
    expect(log.casts).toBe(1);
    const [m] = active(world, 'mirage_double');
    const near: number[] = [];
    world.spatialHash.query(m.x, m.z, 0.5, near);
    expect(near).toContain(m.poolIndex);
  });

  it('a struck Mirage vanishes: no kill, no gold, no kill credit', () => {
    const { world, dancer, log } = dancerWorld();
    dancer.abilityTimer = 0;
    enemyStep(world, DT);
    const [m] = active(world, 'mirage_double');
    const gold0 = world.gold;
    const res = world.enemySystem.applyDamage(m, 9999);
    expect(res.actualDamage).toBe(m.maxHp);
    expect(res.killed).toBe(false);
    world.fixedTick(DT);
    expect(active(world, 'mirage_double')).toHaveLength(0);
    expect(log.fades).toEqual(['struck']);
    expect(log.killed).toEqual([]);
    expect(world.gold).toBe(gold0);
    expect(world.enemiesKilledTotal).toBe(0);
  });

  it('when the dancer falls, its Mirages fade with it', () => {
    const { world, dancer, log } = dancerWorld();
    dancer.abilityTimer = 0;
    enemyStep(world, DT);
    expect(active(world, 'mirage_double')).toHaveLength(1);
    dancer.hp = 0;
    enemyStep(world, DT);
    expect(log.killed).toEqual(['mirage']);
    enemyStep(world, DT);
    expect(active(world, 'mirage_double')).toHaveLength(0);
    expect(log.fades).toEqual(['dancer']);
  });

  it('a Mirage that reaches the sanctuary fades and costs no lives; none is cast too close to it', () => {
    const { world, dancer, log } = dancerWorld();
    world.startNextWave();
    dancer.abilityTimer = 0;
    enemyStep(world, DT);
    const [m] = active(world, 'mirage_double');
    m.speed = 1;
    m.dist = m.totalDist - 0.01;
    const lives0 = world.lives;
    world.fixedTick(DT);
    expect(world.lives).toBe(lives0);
    expect(log.leaked).toEqual([]);
    expect(log.fades).toEqual(['faded']);
    dancer.dist = dancer.totalDist - 2;
    dancer.abilityTimer = 0;
    enemyStep(world, DT);
    expect(log.casts).toBe(1);
  });

  it('Mirages draw tower fire: a tower aiming at the foremost foe picks the Mirage over its dancer', () => {
    const { world } = plotWorld('archer');
    const d = world.enemySystem.spawnEnemy('mirage')!;
    d.speed = 0;
    // Find a stretch of road where some tower reaches both the dancer and the spot ahead of it.
    let pairs = 0;
    for (let f = 0.15; f < 0.85 && pairs === 0; f += 0.05) {
      for (const m of active(world, 'mirage_double')) m.hp = 0;
      d.dist = world.groundPath.totalLength * f;
      d.abilityTimer = 0;
      enemyStep(world, DT);
      enemyStep(world, DT);
      const [m] = active(world, 'mirage_double');
      expect(m).toBeDefined();
      for (const t of world.towers) {
        const reach = attackReach(t, towerStats(t).range);
        if (Math.hypot(t.x - d.x, t.z - d.z) > reach * 0.95 || Math.hypot(t.x - m.x, t.z - m.z) > reach * 0.95) continue;
        if (t.targetingMode !== 'first') continue;
        pairs++;
        expect(acquireTarget(t, towerStats(t), world.enemyPool, world.spatialHash)).toBe(m);
      }
    }
    expect(pairs).toBeGreaterThan(0);
  });
});

describe('Glasswing', () => {
  it(`no hit takes more than ${GLASS!.capFrac * 100}% of its max HP; small hits are untouched`, () => {
    const { world, events } = plotWorld('archer', 0);
    const log = eventLog(events);
    const g = world.enemySystem.spawnEnemy('glasswing')!;
    const cap = Math.round(g.maxHp * GLASS!.capFrac);
    expect(world.enemySystem.applyDamage(g, 1000).actualDamage).toBe(cap);
    expect(log.glances).toEqual([1000 - cap]);
    expect(world.enemySystem.applyDamage(g, 5).actualDamage).toBe(5);
    expect(log.glances).toHaveLength(1);
  });

  it('the cap follows wave and elite scaling: it always takes at least ten hits', () => {
    const { world } = plotWorld('archer', 0);
    const g = world.enemySystem.spawnEnemy('glasswing', 2, true)!;
    expect(g.maxHp).toBe(Math.round(ENEMY_DEFS.glasswing.maxHp * 2 * ELITE_MODIFIERS.hpMul));
    const hits = Math.ceil(1 / GLASS!.capFrac);
    for (let k = 0; k < hits - 1; k++) expect(world.enemySystem.applyDamage(g, 99_999).killed).toBe(false);
    expect(g.hp).toBeGreaterThan(0);
    let k = 0;
    while (!world.enemySystem.applyDamage(g, 99_999).killed) k++;
    expect(k).toBeLessThanOrEqual(1);
  });

  it('armor and Hunter’s Mark count before the cap', () => {
    const { world } = plotWorld('archer', 0);
    const g = world.enemySystem.spawnEnemy('glasswing')!;
    g.armor = 3;
    expect(world.enemySystem.applyDamage(g, 8).actualDamage).toBe(5);
    g.markTimer = 2;
    g.markVuln = 1;
    expect(world.enemySystem.applyDamage(g, 8).actualDamage).toBe(10);
    expect(world.enemySystem.applyDamage(g, 500).actualDamage).toBe(Math.round(g.maxHp * GLASS!.capFrac));
  });
});

describe('Dune Wyrm', () => {
  function wyrmWorld(towers = 0) {
    const { world, events } = plotWorld('archer', towers);
    const log = eventLog(events);
    const head = world.enemySystem.spawnEnemy('dune_wyrm')!;
    return { world, events, head, log };
  }
  const coils = (world: SimWorld) => active(world, 'wyrm_coil').sort((a, b) => a.linkIndex - b.linkIndex);

  it(`arrives with ${WYRM!.coils} coils that trail it ${WYRM!.coilSpacing} units apart`, () => {
    const { world, head } = wyrmWorld();
    const cs = coils(world);
    expect(cs.map((c) => c.linkIndex)).toEqual([1, 2, 3]);
    for (const c of cs) {
      expect(c.linkUid).toBe(head.uid);
      expect(c.lane).toBe(head.lane);
      expect(c.maxHp).toBe(ENEMY_DEFS.wyrm_coil.maxHp);
    }
    expect(head.linkedAlive).toBe(3);
    enemyStep(world, 20);
    expect(head.dist).toBeGreaterThan(10);
    cs.forEach((c, k) => {
      expect(c.dist).toBeLessThanOrEqual(head.dist - WYRM!.coilSpacing * (k + 1) + 1e-9);
      expect(c.dist).toBeGreaterThan(head.dist - WYRM!.coilSpacing * (k + 1) - 0.2);
    });
    // A held head holds its coils: they wait behind it.
    head.speed = 0;
    const d0 = head.dist;
    enemyStep(world, 5);
    expect(head.dist).toBe(d0);
    cs.forEach((c, k) => expect(c.dist).toBeCloseTo(d0 - WYRM!.coilSpacing * (k + 1), 1));
  });

  it(`every living coil turns aside ${WYRM!.coilGuard * 100}% of each hit on the head`, () => {
    const { world, head } = wyrmWorld();
    enemyStep(world, DT);
    const raw = 100 + head.armor;
    expect(world.enemySystem.applyDamage(head, raw).actualDamage).toBe(25);
    const cs = coils(world);
    cs[0].hp = 0;
    enemyStep(world, DT);
    expect(head.linkedAlive).toBe(2);
    expect(world.enemySystem.applyDamage(head, raw).actualDamage).toBe(50);
    cs[1].hp = 0;
    cs[2].hp = 0;
    enemyStep(world, 2 * DT);
    expect(head.linkedAlive).toBe(0);
    expect(world.enemySystem.applyDamage(head, raw).actualDamage).toBe(100);
  });

  it('a broken coil pays and counts like a foe; the one behind closes up to the head', () => {
    const { world, head, log } = wyrmWorld();
    enemyStep(world, 15);
    const cs = coils(world);
    const gold0 = world.gold;
    cs[0].hp = 0;
    world.enemySystem.update(DT, noop, (e) => (world.gold += e.reward), world.towers, 1);
    expect(log.killed).toEqual(['wyrm_coil']);
    expect(world.gold - gold0).toBe(ENEMY_DEFS.wyrm_coil.reward);
    head.speed = 0;
    enemyStep(world, 6);
    expect(cs[1].dist).toBeCloseTo(head.dist - WYRM!.coilSpacing, 1);
    expect(cs[2].dist).toBeCloseTo(head.dist - 2 * WYRM!.coilSpacing, 1);
  });

  it(`molts once at ${WYRM!.moltAt * 100}%: regrows one broken coil and calls ${WYRM!.summonCount} Mirage Dancers`, () => {
    const { world, head, log } = wyrmWorld();
    enemyStep(world, 15);
    coils(world)[1].hp = 0;
    enemyStep(world, DT);
    expect(head.linkedAlive).toBe(2);
    head.hp = Math.floor(head.maxHp * 0.6);
    enemyStep(world, DT);
    expect(log.phases).toEqual([]);
    head.hp = Math.floor(head.maxHp * WYRM!.moltAt);
    enemyStep(world, DT);
    expect(log.phases).toEqual([1]);
    expect(log.molts).toEqual([1]);
    expect(log.summons).toEqual([WYRM!.summonCount]);
    expect(head.bossPhase).toBe(1);
    expect(head.linkedAlive).toBe(3);
    const now = coils(world);
    expect(now.map((c) => c.linkIndex)).toEqual([1, 3, 4]);
    expect(active(world, 'mirage')).toHaveLength(WYRM!.summonCount);
    for (const d of active(world, 'mirage')) expect(d.dist).toBeLessThan(head.dist);
    // The new coil takes the last place in the line.
    enemyStep(world, 3);
    expect(now[2].dist).toBeLessThanOrEqual(now[1].dist - WYRM!.coilSpacing + 1e-9);
    // Once only.
    head.hp = Math.floor(head.maxHp * 0.2);
    enemyStep(world, DT);
    expect(log.molts).toEqual([1]);
  });

  it('molting with every coil alive grows none back', () => {
    const { world, head, log } = wyrmWorld();
    enemyStep(world, 10);
    head.hp = Math.floor(head.maxHp * 0.4);
    enemyStep(world, DT);
    expect(log.molts).toEqual([0]);
    expect(coils(world)).toHaveLength(3);
  });

  it('when the head falls, its coils crumble: no reward, no lives, no kill', () => {
    const { world, head, log } = wyrmWorld();
    world.startNextWave();
    enemyStep(world, 12);
    const gold0 = world.gold;
    const lives0 = world.lives;
    head.hp = 0;
    world.fixedTick(DT);
    world.fixedTick(DT);
    expect(log.killed).toEqual(['dune_wyrm']);
    expect(log.crumbles).toBe(3);
    expect(active(world, 'wyrm_coil')).toHaveLength(0);
    expect(world.gold - gold0).toBe(head.reward);
    expect(world.lives).toBe(lives0);
  });

  it('a head that reaches the sanctuary costs its lives; its coils crumble instead of leaking', () => {
    const { world, head, log } = wyrmWorld();
    world.startNextWave();
    enemyStep(world, 12);
    const lives0 = world.lives;
    head.dist = head.totalDist - 0.001;
    world.fixedTick(DT);
    world.fixedTick(DT);
    expect(log.leaked).toEqual(['dune_wyrm']);
    expect(log.crumbles).toBe(3);
    expect(lives0 - world.lives).toBe(Math.min(lives0, ENEMY_DEFS.dune_wyrm.livesCost));
  });

  it('an Empowered wyrm brings Empowered coils', () => {
    const { world } = plotWorld('archer', 0);
    world.enemySystem.spawnEnemy('dune_wyrm', 1.5, true);
    const cs = active(world, 'wyrm_coil');
    expect(cs).toHaveLength(3);
    for (const c of cs) {
      expect(c.elite).toBe(true);
      expect(c.maxHp).toBe(Math.round(ENEMY_DEFS.wyrm_coil.maxHp * 1.5 * ELITE_MODIFIERS.hpMul));
      expect(c.armor).toBe(ENEMY_DEFS.wyrm_coil.armor + ELITE_MODIFIERS.armorBonus);
    }
  });
});

describe('chapter six state hashing', () => {
  it('new state enters the hash only while it exists', () => {
    const { world } = plotWorld('archer', 3);
    const grunt = world.enemySystem.spawnEnemy('grunt')!;
    const h0 = computeSimStateHash(world);
    grunt.linkUid = 0;
    grunt.linkIndex = 0;
    grunt.linkedAlive = 0;
    grunt.linkLimit = 42;
    expect(computeSimStateHash(world)).toBe(h0);
    grunt.linkUid = 7;
    expect(computeSimStateHash(world)).not.toBe(h0);
    grunt.linkUid = 0;
    grunt.linkedAlive = 1;
    expect(computeSimStateHash(world)).not.toBe(h0);
    grunt.linkedAlive = 0;
    expect(computeSimStateHash(world)).toBe(h0);
  });

  it('islands without chapter-six foes never track links', () => {
    const { world } = plotWorld('archer', 3);
    world.enemySystem.spawnEnemy('grunt');
    world.enemySystem.spawnEnemy('eclipse_sovereign');
    enemyStep(world, 3);
    expect(world.enemySystem.sunspire.linking).toBe(false);
  });
});

/** Test-only level: I16's map with a short chapter-six wave list (never registered anywhere). */
function chapterSixTestLevel(): LevelDef {
  const g = (enemyType: EnemyType, count: number, startDelay: number, spawnInterval = 1.2) => ({ enemyType, count, startDelay, spawnInterval });
  return {
    ...I16,
    id: 'test-ch6-foes',
    waves: [
      { groups: [g('grunt', 6, 0, 0.9), g('mirage', 3, 2, 2.2)], clearBonus: 40 },
      { groups: [g('glasswing', 6, 0, 0.8), g('mirage', 2, 3, 2.5)], clearBonus: 45 },
      { groups: [g('mirage', 3, 0, 2), g('glasswing', 5, 1, 0.7), g('runner', 6, 2, 0.5)], clearBonus: 50 },
      { groups: [g('dune_wyrm', 1, 0), g('glasswing', 4, 5, 0.9), g('mirage', 2, 8, 2)], clearBonus: 60 },
    ],
  };
}

describe('chapter six test-only level (full SimWorld run)', () => {
  function play(level: LevelDef) {
    const events = new EventBus();
    const world = new SimWorld(level, events);
    world.gold = 6000;
    const types: TowerType[] = ['tesla', 'mortar', 'archer', 'cannon', 'frost', 'ballista'];
    const plots = level.layout2d!.plots.length;
    for (let p = 0; p < plots; p++) world.placeTowerOnPlot(p, types[p % types.length]);
    for (const t of [...world.towers]) {
      world.upgradeTower(t.id);
      world.upgradeTower(t.id);
    }
    const log = eventLog(events);
    world.setAutoWave(true);
    world.startNextWave();
    for (let i = 0; i < Math.round(900 / DT) && world.outcome === 'ongoing'; i++) world.fixedTick(DT);
    return { world, log };
  }

  it('plays through: mirages cast and fade, glass glances, the wyrm sheds coils and molts; deterministic', () => {
    const level = chapterSixTestLevel();
    const a = play(level);
    expect(a.world.outcome).not.toBe('ongoing');
    expect(a.log.casts).toBeGreaterThan(0);
    expect(a.log.fades.length).toBeGreaterThan(0);
    expect(a.log.glances.length).toBeGreaterThan(0);
    expect(a.log.killed.filter((k) => k === 'wyrm_coil').length).toBeGreaterThanOrEqual(WYRM!.coils);
    expect(a.log.molts).toHaveLength(1);
    expect(a.log.phases).toEqual([1]);
    expect(a.log.killed).not.toContain('mirage_double');
    expect(a.log.leaked).not.toContain('mirage_double');
    expect(Number.isFinite(a.world.gold)).toBe(true);
    // Nothing linked is left behind.
    expect(active(a.world, 'mirage_double').length + active(a.world, 'wyrm_coil').length).toBe(0);
    const b = play(level);
    expect(computeSimStateHash(b.world)).toBe(computeSimStateHash(a.world));
    expect(b.log).toEqual(a.log);
  });

  it('endless on a chapter-six island spotlights the new foes and the Dune Wyrm leads the 10th / 20th wave', () => {
    const level = chapterSixTestLevel();
    expect(hasChapterSixEnemies(level)).toBe(true);
    expect(hasChapterSixEnemies(I16)).toBe(false);
    const seen = new Set<EnemyType>();
    for (let k = 0; k < ENDLESS_CHAPTER6_SPOTLIGHTS.length; k++) {
      for (const grp of buildEndlessWaveDef(level.waves.length + k, level).groups) seen.add(grp.enemyType);
    }
    expect(seen.has('mirage')).toBe(true);
    expect(seen.has('glasswing')).toBe(true);
    for (const n of [9, 19]) {
      const lead = buildEndlessWaveDef(level.waves.length + n, level).groups.map((grp) => grp.enemyType);
      expect(lead).toContain('dune_wyrm');
      expect(lead).not.toContain('eclipse_sovereign');
      expect(lead).not.toContain('tempest');
    }
    // A chapter-six island that also sends chapter-five foes gets the chapter-six rotation.
    const mixed: LevelDef = { ...level, waves: [...level.waves, { groups: [{ enemyType: 'duskhound', count: 3, spawnInterval: 1, startDelay: 0 }], clearBonus: 10 }] };
    expect(hasChapterFiveEnemies(mixed)).toBe(true);
    expect(buildEndlessWaveDef(mixed.waves.length + 9, mixed).groups.map((grp) => grp.enemyType)).toContain('dune_wyrm');
    // Chapter-five islands are unchanged.
    const ch5: LevelDef = { ...I16, waves: [{ groups: [{ enemyType: 'duskhound', count: 3, spawnInterval: 1, startDelay: 0 }], clearBonus: 10 }] };
    expect(buildEndlessWaveDef(ch5.waves.length + 9, ch5).groups.map((grp) => grp.enemyType)).toContain('eclipse_sovereign');
  });

  it('the QA bot invariants hold through the run, with soldiers holding the wyrm (coils wait, never "stuck")', () => {
    const level = chapterSixTestLevel();
    const events = new EventBus();
    const world = new SimWorld(level, events);
    world.gold = 6000;
    const plots = level.layout2d!.plots.length;
    const types: TowerType[] = ['barracks', 'archer', 'tesla', 'mortar'];
    for (let p = 0; p < plots; p++) world.placeTowerOnPlot(p, types[p % types.length]);
    const monitor = new InvariantMonitor(world, events);
    let held = 0;
    world.setAutoWave(true);
    world.startNextWave();
    let tick = 0;
    for (; tick < Math.round(900 / DT) && world.outcome === 'ongoing'; tick++) {
      monitor.beginTick(tick);
      world.fixedTick(DT);
      monitor.endTick(tick, DT);
      if (active(world, 'dune_wyrm').some((h) => h.blockers > 0)) held++;
    }
    monitor.checkRunEnd(tick, true);
    expect(world.outcome).not.toBe('ongoing');
    expect(monitor.violations).toEqual([]);
    expect(held).toBeGreaterThan(0);
  });

  it('sim:balance tallies the chapter-six foes (informational) only on chapter-six islands', () => {
    const level = chapterSixTestLevel();
    const res = runLevelBalanceSim(level, 'greedy', balanceBuildOrder(level, 'greedy'));
    expect(res.dunes).toBeDefined();
    expect(res.dunes!.casts + res.dunes!.glances + res.dunes!.molts).toBeGreaterThan(0);
    const plain = runLevelBalanceSim(I16, 'greedy', balanceBuildOrder(I16, 'greedy'));
    expect(plain.dunes).toBeUndefined();
  });

  it('an endless wave with the wyrm fits the enemy pool', () => {
    const level = chapterSixTestLevel();
    for (const n of [9, 19, 29]) {
      const wave = buildEndlessWaveDef(level.waves.length + n, level);
      const weight = wave.groups.reduce((a, grp) => a + grp.count * poolWeight(grp.enemyType), 0);
      expect(weight).toBeLessThanOrEqual(BALANCE.pools.maxEnemies);
    }
  });
});
