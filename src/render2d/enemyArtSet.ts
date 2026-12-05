import type { EnemyType } from '../core/types.ts';
import { ENEMY_DEFS } from '../data/enemies.ts';
import type { LevelDef, WaveDef } from '../data/levels/types.ts';
import { buildEndlessWaveDef } from '../sim/waveSystem.ts';
import { enemyArtFor, type ArtManifest } from './manifest.ts';

/**
 * Which enemy art a battle loads (docs/handoff-perf.md). Every battle used to fetch, decode and
 * (through the background warm-up) upload the sheets of all 29 manifest enemies (~23 MB of files,
 * ~400 MB of GPU textures). A story run only ever shows the foes of its waves plus what they
 * spawn, so it loads those (and the shared stand-ins) only. Endless runs and the debug scenes
 * keep loading everything.
 */

/**
 * Foes that spawn other foes in the sim (src/sim/enemySystem.ts `initEnemyAt('<type>', ...)`,
 * src/sim/sunspireFoes.ts `spawn('<type>', ...)`).
 * tests/render/enemyArtSet.test.ts fails when the sim spawns a literal type not listed here.
 */
export const ENEMY_SPAWNS: Readonly<Partial<Record<EnemyType, readonly EnemyType[]>>> = {
  /** Drops raiders when shot down (`spawnDroppedRaiders`). */
  carrier: ['grunt'],
  /** Splits into fast runners (`spawnSplitChild`). */
  splitter: ['runner'],
  /** Enrage phase summons mites (`updateTempest`). */
  tempest: ['mite'],
  /** Calls runner escorts at half HP (`updateBossAbilities`). */
  boss: ['runner'],
  /** HP thresholds summon Rime Beetles (`updateGlacierWarden`). */
  glacier_warden: ['rimebeetle'],
  /** Splits into Shadow Halves and summons Dusk Hounds (`updateSovereign`). */
  eclipse_sovereign: ['eclipse_shade', 'duskhound'],
  /** Casts Mirages ahead of itself (`SunspireFoes.updateMirage`). */
  mirage: ['mirage_double'],
  /** Arrives with Wyrm Coils, regrows one and calls Mirage Dancers at its molt (`SunspireFoes`). */
  dune_wyrm: ['wyrm_coil', 'mirage'],
};

/** Closes an initial list of foe types transitively over `ENEMY_SPAWNS`. */
function closeOverSpawns(initial: EnemyType[]): Set<EnemyType> {
  const out = new Set<EnemyType>();
  const stack = [...initial];
  while (stack.length > 0) {
    const t = stack.pop()!;
    if (out.has(t)) continue;
    out.add(t);
    for (const child of ENEMY_SPAWNS[t] ?? []) stack.push(child);
  }
  return out;
}

/** Every foe type a story run of `level` can put on the map: its waves, closed over `ENEMY_SPAWNS`. */
export function runEnemyTypes(level: Pick<LevelDef, 'waves'>): Set<EnemyType> {
  const initial: EnemyType[] = [];
  for (const wave of level.waves) for (const g of wave.groups) initial.push(g.enemyType);
  return closeOverSpawns(initial);
}

/**
 * Foe types appearing in waves `[fromWave .. fromWave + count - 1]` (story or endless),
 * closed transitively over `ENEMY_SPAWNS`. Used to boot with early waves and prefetch ahead
 * as waves progress so neither late story islands nor endless runs upload the entire roster upfront.
 */
export function waveWindowEnemyTypes(
  level: LevelDef,
  fromWave: number,
  count: number,
  endless: boolean,
): Set<EnemyType> {
  const initial: EnemyType[] = [];
  const start = Math.max(0, Math.floor(fromWave));
  const end = start + Math.max(0, Math.floor(count));
  for (let i = start; i < end; i++) {
    let wave: WaveDef | undefined;
    if (i < level.waves.length) wave = level.waves[i];
    else if (endless) wave = buildEndlessWaveDef(i, level);
    if (!wave) break;
    for (const g of wave.groups) initial.push(g.enemyType);
  }
  return closeOverSpawns(initial);
}

/**
 * Manifest enemy keys that are exclusively used by flying foes (never engage barracks soldiers
 * in melee, so their `attack` sheets are never drawn).
 */
export function flyingOnlyEnemyArtKeys(manifest: ArtManifest): Set<string> {
  const flying = new Set<string>();
  const ground = new Set<string>();
  for (const [type, def] of Object.entries(ENEMY_DEFS)) {
    const key = enemyArtFor(manifest, type as EnemyType, def.flying).art;
    if (def.flying) flying.add(key);
    else ground.add(key);
  }
  const out = new Set<string>();
  for (const k of flying) {
    if (!ground.has(k) && k !== 'soldier' && k !== 'reedpiper') out.add(k);
  }
  return out;
}

/**
 * Manifest enemy keys to load for those foes: each type's art (`enemyMap`), the default stand-in
 * (`enemyMap['*']`, drawn for any foe whose art is absent) and the barracks soldiers (`soldier`).
 */
export function enemyArtKeys(manifest: ArtManifest, types: Iterable<EnemyType>): Set<string> {
  const keys = new Set<string>();
  const add = (k: string | undefined): void => {
    if (k && manifest.enemies[k]) keys.add(k);
  };
  for (const t of types) add(enemyArtFor(manifest, t, ENEMY_DEFS[t]?.flying ?? false).art);
  add(manifest.enemyMap['*']?.art);
  add('soldier');
  return keys;
}
