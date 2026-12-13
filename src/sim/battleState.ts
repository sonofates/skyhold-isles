import { TOWER_DEFS } from '../data/towers.ts';
import { imul } from './dmath.ts';
import type { SimWorld } from './world.ts';

// A snapshot is data, never a serialized SimWorld instance. Bind existing
// systems to a fresh world so no listeners, closures, saves or render objects
// cross a challenge boundary. Only use snapshots from the pinned challenge store.
type Component = readonly [object, readonly string[]];

function components(w: SimWorld): Record<string, Component> {
  return {
    world: [w, [
      'level', 'groundPath', 'extraGroundPaths', 'flightPath', 'events',
      'recordingCommands', 'commandSeq', 'commandLog', 'onCommandRecorded',
      'hoverCandidates', 'abilityStateCache', 'abilitiesListCache',
    ]],
    grid: [w.grid, ['tiles', 'plots']],
    spatial: [w.spatialHash, ['queryBuf', 'pickBuckets']],
    enemies: [w.enemyPool, ['items']],
    projectiles: [w.projectilePool, ['items']],
    enemy: [w.enemySystem, ['events', 'groundPath', 'groundPaths', 'flightPath', 'pass2Actors', 'pass2Count']],
    links: [w.enemySystem.sunspire, ['host']],
    projectile: [w.projectileSystem, ['events', 'onHeroHit', 'burnTickOrder']],
    // SunBeamSystem only holds dependencies. Laser heat and locks live on towers.
    combat: [w.combatSystem, ['events', 'sunBeams']],
    wave: [w.waveSystem, ['events', 'level', 'previewCache', 'previewCacheIdx', 'previewCacheEndless']],
    belt: [w.itemSystem, ['spend']],
    ability: [w.abilitySystem, ['events', 'meteorCandidates']],
    soldiers: [w.soldierSystem, ['events', 'candidates', 'sweepSoldiers']],
    hero: [w.heroSystem, [
      'events', 'groundPaths', 'groundGraph', 'runtimeCache', 'runtimeCacheOngoing',
      'fallbackRespawnCache', 'skillCandidates0', 'skillCandidates1', 'fireRingCandidates0',
      'fireRingCandidates1', 'fireRingTickCandidates', 'periodicCandidates', 'strikeCandidates',
      'queryCandidates', 'pickCandidates', 'holdCandidates', 'cleaveCandidates', 'pickedEnemies',
      'pickedTowers', 'hitSets', 'resolvedCastTargets', 'heroShotScratch',
    ]],
    rng: [w.heroSystem.rng, []],
  };
}

// Keep new state fields by default, including private timers and counters.
// Constructor-bound component references and callbacks are always retained locally.
function fields(w: SimWorld) {
  const parts = components(w);
  const roots = new Set(Object.values(parts).map(([part]) => part));
  return Object.entries(parts).map(([name, [part, excluded]]) => {
    const target = part as Record<string, unknown>;
    const keys = Object.keys(target).filter(key => {
      const value = target[key];
      return !excluded.includes(key) && typeof value !== 'function' && !roots.has(value as object);
    }).sort();
    return { name, target, keys };
  });
}

const views = { Float64Array, Float32Array, Int32Array, Uint32Array, Int16Array, Uint16Array, Int8Array, Uint8Array };
type View = keyof typeof views;
// These immutable records are shared by existing and newly built barracks.
// Rebind their identity to the pinned content instead of cloning each tier.
const barracksTiers: readonly object[] = TOWER_DEFS.barracks.tiers;
type Atom = number | string | boolean | null | ['ref', number] | ['tier', number] | ['undefined' | '-0' | 'inf' | '-inf' | 'nan'];
type Node = ['list' | 'set', Atom[]] | ['dict', [string, Atom][]] | [View, Atom[]];

// JSON round-trips finite doubles except -0. Tag the exceptions and preserve
// aliases (e.g. a barracks squad and the soldiers list share the same objects).
function encodeGraph(state: unknown[]): string {
  const ids = new Map<object, number>();
  const nodes: Node[] = [];
  function atom(v: unknown): Atom {
    if (v === undefined) return ['undefined'];
    if (typeof v === 'number') {
      if (Object.is(v, -0)) return ['-0'];
      if (Number.isNaN(v)) return ['nan'];
      if (!Number.isFinite(v)) return v > 0 ? ['inf'] : ['-inf'];
      return v;
    }
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
    if (typeof v !== 'object') throw new Error('Non-data value in battle state');
    const tier = barracksTiers.indexOf(v);
    if (tier >= 0) return ['tier', tier];
    const previous = ids.get(v);
    if (previous !== undefined) return ['ref', previous];
    const index = nodes.length;
    ids.set(v, index);
    nodes.push(['list', []]);
    if (Array.isArray(v)) {
      nodes[index] = ['list', Array.from(v, atom)];
    } else if (v instanceof Set) {
      nodes[index] = ['set', Array.from(v, atom)];
    } else if (ArrayBuffer.isView(v) && Object.hasOwn(views, v.constructor.name)) {
      nodes[index] = [v.constructor.name as View, Array.from(v as Float64Array, atom)];
    } else {
      const proto = Object.getPrototypeOf(v);
      if (proto !== Object.prototype && proto !== null) throw new Error('Unbound component ' + v.constructor.name);
      nodes[index] = ['dict', Object.keys(v).sort().map(key => [key, atom(Reflect.get(v, key))])];
    }
    return ['ref', index];
  }
  atom(state);
  return JSON.stringify(nodes);
}

function decodeGraph(payload: string): unknown[] {
  const nodes: Node[] = JSON.parse(payload);
  const values: unknown[] = [];
  function read(v: Atom): unknown {
    if (!Array.isArray(v)) return v;
    switch (v[0]) {
      case 'undefined': return undefined;
      case '-0': return -0;
      case 'inf': return Infinity;
      case '-inf': return -Infinity;
      case 'nan': return NaN;
      case 'tier':
        if (!Object.hasOwn(barracksTiers, v[1])) throw new Error('Bad tier reference');
        return barracksTiers[v[1]];
      case 'ref': {
        const id = v[1];
        if (Object.hasOwn(values, id)) return values[id];
        if (!Number.isSafeInteger(id) || id < 0 || id >= nodes.length) throw new Error('Bad state reference');
        const [kind, entries] = nodes[id];
        if (kind === 'list') {
          const list: unknown[] = [];
          values[id] = list;
          for (const item of entries) list.push(read(item));
        } else if (kind === 'set') {
          values[id] = new Set(entries.map(read));
        } else if (kind === 'dict') {
          const dict = {};
          values[id] = dict;
          for (const [key, value] of entries) {
            Object.defineProperty(dict, key, { value: read(value), enumerable: true, writable: true, configurable: true });
          }
        } else {
          if (!Object.hasOwn(views, kind)) throw new Error('Bad state view');
          values[id] = new views[kind](entries.map(item => read(item) as number));
        }
        return values[id];
      }
      default: throw new Error('Bad state tag');
    }
  }
  return read(['ref', 0]) as unknown[];
}

/** Canonical wire representation for both the handoff and the final byte comparison. */
export function battleState(w: SimWorld): string {
  const state = fields(w).map(({ name, target, keys }) => [name, keys, keys.map(key => target[key])]);
  // Free slot contents are scratch. The active order and exact free-list order
  // are included above, so future allocations get the same IDs after restore.
  const enemies = w.enemyPool.items.filter(item => item.active);
  const shots = w.projectilePool.items.filter(item => item.active);
  return encodeGraph([1, w.level.id, state, enemies, shots]);
}

/** FNV-1a 64 over both bytes of each UTF-16 code unit. Integrity, not authentication. */
export function battleHash(payload: string): string {
  let hi = 0xcbf29ce4;
  let lo = 0x84222325;
  for (let i = 0; i < payload.length; i++) {
    const unit = payload.charCodeAt(i);
    for (let shift = 0; shift <= 8; shift += 8) {
      lo = (lo ^ ((unit >>> shift) & 255)) >>> 0;
      // Prime = 2^40 + 435. The intermediate low product fits exactly in binary64.
      const low = lo * 435;
      hi = (imul(hi, 435) + (lo << 8) + ((low / 4294967296) >>> 0)) >>> 0;
      lo = low >>> 0;
    }
  }
  return hi.toString(16).padStart(8, '0') + lo.toString(16).padStart(8, '0');
}

/** Internal only. The caller supplies a fresh world from the server-owned setup. */
export function hydrateBattle(w: SimWorld, payload: string): void {
  const [version, level, state, enemies, shots] = decodeGraph(payload) as [
    number, string, [string, string[], unknown[]][], typeof w.enemyPool.items, typeof w.projectilePool.items,
  ];
  const parts = fields(w);
  if (version !== 1 || level !== w.level.id || state.length !== parts.length) throw new Error('Wrong battle schema');
  for (const [i, { name, target, keys }] of parts.entries()) {
    const [source, storedKeys, values] = state[i];
    if (source !== name || JSON.stringify(storedKeys) !== JSON.stringify(keys) || keys.length !== values.length) {
      throw new Error('Incompatible battle component ' + name);
    }
    for (const [j, key] of keys.entries()) target[key] = values[j];
  }
  for (const e of enemies) w.enemyPool.items[e.poolIndex] = e;
  for (const p of shots) w.projectilePool.items[p.poolIndex] = p;
}
