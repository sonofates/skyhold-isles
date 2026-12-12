import type { EnemyType, TowerType } from '../core/types.ts';
import type { RingSpec } from './towerFit.ts';

/**
 * public/art2d/manifest.json — drives every sprite the 2D renderer draws (pure types + parsing; no
 * Pixi so it is unit-testable). File paths are relative to the manifest. A file that is missing
 * or fails to decode falls back (tier N → tier N-1 → T1, extra walk frames → the base sprite,
 * walk sheets → the cheap mode), so art can be dropped in without code changes.
 */
export interface ArtManifest {
  readonly version: number;
  /** Map art key (Level2DLayout.image) → file; `<key>@<scale>x` keys are resolution variants (mapVariant.ts). */
  readonly maps: Readonly<Record<string, string>>;
  readonly victory?: Readonly<Record<string, string>>;
  /** Map overlays drawn by the renderer above the actors (gate front layers, see levels2d/gates.ts). */
  readonly overlays: Readonly<Record<string, string>>;
  /** Empty build plot sprite (drawn by the renderer on every free plot) and its stone ring. */
  readonly plot: PlotArt | null;
  readonly ui: UiArt;
  /**
   * Optional painted UI kit (radial ring medallions, price tag, tooltip panel, icons, stars, end
   * panel, HUD plaque): key → file. Every key is optional; code falls back to the core `ui` art.
   */
  readonly uiKit?: Readonly<Record<string, string>>;
  readonly towers: Readonly<Partial<Record<TowerType, TowerArt>>>;
  /** Tower types offered in the build ring, in ring order. */
  readonly buildRing: readonly TowerType[];
  readonly enemies: Readonly<Record<string, EnemyArt>>;
  /** Sim enemy type → art (+ optional tint / scale); `*` is the fallback for unmapped types. */
  readonly enemyMap: Readonly<Record<string, EnemyMapEntry>>;
  /** Hero art (portraits, icons, sprite sheets) keyed by hero id; absent when the section is missing. */
  readonly heroes?: Readonly<Record<string, HeroArtSpec>>;
  /**
   * Tier-IV specialization portraits (manifest `towerSpecializations.<id>.portrait`, building and
   * crew on transparency): branch id → file. The map art (turret / attack sheets) is read by
   * towerLayer.ts straight from the raw manifest.
   */
  readonly specPortraits?: Readonly<Record<string, string>>;
}

/**
 * One hero's art (manifest `heroes.<id>`). Every path is relative to the manifest directory; the
 * sheet descriptors are grid JSONs (parseSheetJson). See docs/handoff-codex-hero-art.md.
 */
export interface HeroArtSpec {
  readonly portrait: string | null;
  readonly select: string | null;
  /** Skill id (passive + both actives, e.g. `shieldBash`) → 256 px round icon. */
  readonly skills: Readonly<Record<string, string>>;
  /** Branch slot (`passive` / `active1` / `active2`) → 256 px icon reused by its four tiers. */
  readonly branches: Readonly<Record<string, string>>;
  /** Standing figure (first idle pose). */
  readonly file: string | null;
  /** Display height in world units (soldier = 1.15). */
  readonly height: number;
  readonly idle: string | null;
  readonly walk: { readonly down: string; readonly up: string; readonly side: string | null } | null;
  readonly attack: string | null;
  readonly death: string | null;
}

/** Parses the optional `heroes` section; malformed entries are skipped, never thrown. */
export function parseHeroArt(raw: unknown): Record<string, HeroArtSpec> {
  const out: Record<string, HeroArtSpec> = {};
  if (!raw || typeof raw !== 'object') return out;
  const s = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
  const strMap = (v: unknown): Record<string, string> => {
    const m: Record<string, string> = {};
    if (v && typeof v === 'object') for (const [k, f] of Object.entries(v as Record<string, unknown>)) if (s(f)) m[k] = f as string;
    return m;
  };
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const h = v as Record<string, unknown>;
    const sheet = h.sheet && typeof h.sheet === 'object' ? (h.sheet as Record<string, unknown>) : null;
    const down = s(sheet?.down);
    const up = s(sheet?.up);
    out[id] = {
      portrait: s(h.portrait),
      select: s(h.select),
      skills: strMap(h.skills),
      branches: strMap(h.branches),
      file: s(h.file),
      height: typeof h.height === 'number' && h.height > 0 ? h.height : 1.4,
      idle: s(h.idle),
      walk: down && up ? { down, up, side: s(sheet?.side) } : null,
      attack: s(h.attack),
      death: s(h.death),
    };
  }
  return out;
}

export interface PlotArt {
  readonly file: string;
  /** Ring in the plot texture's px (null = the whole sprite is the ring). */
  readonly ring: RingSpec | null;
}

/**
 * Per tier file: its stone ring (ring convention, see towerFit.ts), "auto" (ring convention,
 * measured from the pixels at load) or null (legacy art: `height` + `anchor` placement).
 */
export type TierRing = RingSpec | 'auto' | null;

export interface UiArt {
  readonly plaque: string;
  readonly banner: string;
  readonly button: string;
  readonly horn: string;
  readonly heart: string;
  readonly gold: string;
}

export interface TowerArt {
  /** Sprite per tier (index 0 = T1). Missing tiers reuse the highest earlier tier. */
  readonly tiers: readonly string[];
  /** On-screen height in world units (1 unit = Level2DLayout.pxPerUnit map px). */
  readonly height: number;
  /** Sprite anchor; y is where the plot centre sits on the image (the stone base). */
  readonly anchor: readonly [number, number];
  /** Mirror the sprite to face targets on the left (art faces left/right symmetric otherwise). */
  readonly flipToTarget: boolean;
  /** Projectile launch height in world units. */
  readonly muzzle: number;
  /** Art faces this way in the file. */
  readonly facing: 'left' | 'right';
  /** When none of the tier files exist yet: draw this tower's sprite, tinted (art still on its way). */
  readonly fallback?: TowerFallback;
  /** Per tier file (parallel to `tiers`): ring measurement; missing entries = legacy art. */
  readonly ring: readonly TierRing[];
  /** Per-tower tweak of the ring fit (1 = ring exactly as wide as the plot's ring). */
  readonly ringScale: number;
  /** Ring-convention art: shots leave at this fraction of the drawn height above the ring bottom. */
  readonly muzzleFrac: number;
  /** Per tier: attack sheet JSON (played once per shot), or null. See towerAnim.ts / SheetJson. */
  readonly attack: readonly (string | null)[];
  /** Per tier: idle sheet JSON (looped while not attacking), or null. */
  readonly idle: readonly (string | null)[];
  /**
   * Per tier: aimable turret JSON (turret.ts / tools/sprites/turret_pack.py), or null. With a
   * turret the tower draws `body` (ring-fitted like `tiers`) plus the 8-direction turret piece on
   * its platform; `tiers` stays the full-tower picture (codex, build ring, fallback if the body or
   * turret fails to load).
   */
  readonly turret: readonly (string | null)[];
  /** Per tier: body sprite drawn under the turret (default: the `body` named in the turret JSON). */
  readonly body: readonly (string | null)[];
  /**
   * Per tier: where shots leave (crystal tip, mortar mouth), in the tier sprite's px; null = the
   * old rule (`muzzleFrac` of the drawn height, centred).
   */
  readonly muzzlePx: readonly (readonly [number, number] | null)[];
}

export interface TowerFallback {
  readonly tower: string;
  /** 0xRRGGBB multiply tint. */
  readonly tint?: number;
}

export interface EnemyFallback {
  readonly art: string;
  readonly tint?: number;
  readonly scale?: number;
}

export type AnimMode = 'cheap' | 'sheet';

export interface CheapWalkSpec {
  /** Vertical hop per step, world units. */
  readonly bob: number;
  /** Squash/stretch amount (0.06 = ±6 %). */
  readonly squash: number;
  /** Lean into movement, radians at full speed. */
  readonly lean: number;
  /** World units travelled per full stride (two steps). */
  readonly stride: number;
  /** Side-to-side rock, radians. */
  readonly rock: number;
}

export interface SheetSpec {
  /** Walking toward the camera (screen-down), and away (screen-up). JSON paths (see SheetJson). */
  readonly down: string;
  readonly up: string;
  /** Optional horizontal walk (screen-left/right, facing `facing`); used for mostly sideways moves. */
  readonly side?: string;
  /** Direction the walk faces in the sheet; the other side is mirrored. */
  readonly facing: 'left' | 'right';
  /** Facing of the "up" (away) sequence when it differs from `facing`. */
  readonly facingUp?: 'left' | 'right';
  /** World units per animation loop (keeps feet planted); falls back to the sheet's fps. */
  readonly stride?: number;
}

export interface EnemyArt {
  readonly mode: AnimMode;
  /** Base painted sprite (cheap mode, and the fallback for a sheet that fails to load). */
  readonly file: string;
  /** Optional extra leg-swap frames for cheap mode, cycled with the stride (base sprite first). */
  readonly frames?: readonly string[];
  readonly sheet?: SheetSpec;
  /** Back view (walking away); used by cheap mode when the enemy moves up the screen. */
  readonly back?: string;
  /** Burrower only: the dirt mound drawn while it is underground. */
  readonly mound?: string;
  /**
   * Melee attack sheet JSON (grid sheet with `impact`: the frame where the blow lands): the unit
   * swinging in place, facing down-right like the walk "down" sheet (mirrored for left). Played
   * once per blow, timed so the impact frame lands on the sim's hit (meleeAnim.ts). Absent →
   * procedural swing.
   */
  readonly attack?: string;
  /**
   * Optional death sheet JSON (grid sheet, same frame size / feet anchor as the walk "down" sheet),
   * played once in a separate sprite pool when the enemy is killed (EnemyLayer.playDeath).
   */
  readonly death?: string;
  /**
   * Particle FX fired while the death clip plays (moments the painted clip could not keep, e.g. a
   * light flare that keyed pink), placed on the clip and carried with it (a flyer's descent).
   */
  readonly deathFx?: readonly DeathFx[];
  /**
   * Seconds over which the last walk frame fades out while death frame 0 fades in (EnemyLayer
   * crossfade). Absent → DEFAULT_DEATH_BLEND; 0 = hard cut.
   */
  readonly deathBlend?: number;
  /** Used while neither the front sprite nor a full walk sheet exists yet (art still on its way). */
  readonly fallback?: EnemyFallback;
  readonly height: number;
  readonly anchor: readonly [number, number];
  readonly facing: 'left' | 'right';
  readonly cheap: CheapWalkSpec;
  /** Shadow radius in world units. */
  readonly shadow: number;
}

/** Kinds of death FX: additive light, rising smoke, ground dust (FxLayer puffs / glows). */
export type DeathFxKind = 'glow' | 'puff' | 'dust';
export const DEATH_FX_KINDS: readonly DeathFxKind[] = ['glow', 'puff', 'dust'];
/** Crossfade from the last walk frame into death frame 0 when the art sets no `deathBlend` (s). */
export const DEFAULT_DEATH_BLEND = 0.12;

/**
 * One timed particle burst of a death clip (manifest `enemies.<art>.deathFx[]`).
 * Position: `dx` / `dy` are fractions of the death frame (cell) width / height from the clip's feet
 * anchor (+x = the way the walk "down" sheet faces, mirrored with the sprite; -y = up). `size` is
 * the particle radius as a fraction of the frame height. All on the clip's own px scale.
 */
export interface DeathFx {
  /** Seconds after the kill (clip time). */
  readonly at: number;
  readonly kind: DeathFxKind;
  readonly dx: number;
  readonly dy: number;
  /** 0xRRGGBB. */
  readonly tint: number;
  /** Particles at full density (High quality); scaled down on lower tiers. */
  readonly n: number;
  readonly size: number;
  /** Seconds each particle lives. */
  readonly life: number;
}

function deathFxList(v: unknown, what: string): DeathFx[] {
  if (!Array.isArray(v)) throw new ManifestError(`${what} must be an array`);
  return v.map((raw, i) => {
    const o = obj(raw, `${what}[${i}]`);
    const w = `${what}[${i}]`;
    const num = (k: string, lo: number, hi: number): number => {
      const x = o[k];
      if (typeof x !== 'number' || !Number.isFinite(x) || x < lo || x > hi) throw new ManifestError(`${w}.${k} must be a number in [${lo}, ${hi}]`);
      return x;
    };
    if (!DEATH_FX_KINDS.includes(o.kind as DeathFxKind)) throw new ManifestError(`${w}.kind must be one of ${DEATH_FX_KINDS.join(', ')}`);
    const t = tint(o.tint);
    if (t === undefined) throw new ManifestError(`${w}.tint must be "#rrggbb"`);
    const n = num('n', 1, 12);
    if (!Number.isInteger(n)) throw new ManifestError(`${w}.n must be an integer`);
    return {
      at: num('at', 0, 5),
      kind: o.kind as DeathFxKind,
      dx: num('dx', -1, 1),
      dy: num('dy', -1.5, 0.5),
      tint: t,
      n,
      size: num('size', 0.01, 1),
      life: num('life', 0.05, 3),
    };
  }).sort((a, b) => a.at - b.at);
}

export interface EnemyMapEntry {
  readonly art: string;
  /** 0xRRGGBB tint (multiply). */
  readonly tint?: number;
  readonly scale?: number;
}

/**
 * Sprite sheet JSON. Either a simple grid
 *   { "image": "raider-walk-down.png", "frameW": 256, "frameH": 256, "count": 8, "fps": 12, "cols": 4 }
 * or the Pixi/TexturePacker format ({ "frames": {...}, "meta": { "image": ... }, "animations"? }) plus
 * an optional top-level "fps".
 */
export interface GridSheetJson {
  readonly image?: string;
  readonly frameW: number;
  readonly frameH: number;
  readonly count: number;
  readonly fps: number;
  readonly cols?: number;
  /** Feet point: frame px, or normalised when both values are <= 1. Tower sheets: ring bottom-centre. */
  readonly anchor?: readonly [number, number];
  /** Tower attack sheets: frame index where the shot leaves (projectile / bolt shown from there). */
  readonly release?: number;
  /** Melee attack sheets: frame index where the blow lands. */
  readonly impact?: number;
  /** Tower sheets: stone ring width in frame px (default: the tier sprite's ring width). */
  readonly ringW?: number;
}

export interface FrameRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface ParsedSheet {
  readonly image: string;
  readonly frames: readonly FrameRect[];
  readonly fps: number;
  readonly anchor: readonly [number, number] | null;
  /** Tower attack sheets: release frame, or null. */
  readonly release: number | null;
  /** Melee attack sheets: impact frame, or null. */
  readonly impact: number | null;
  /** Tower sheets: ring width in frame px, or null. */
  readonly ringW: number | null;
}

const DEFAULT_CHEAP: CheapWalkSpec = { bob: 0.07, squash: 0.06, lean: 0.12, stride: 1.1, rock: 0.06 };

export class ManifestError extends Error {}

function str(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new ManifestError(`${what} must be a non-empty string`);
  return v;
}

function numOr(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function pair(v: unknown, fallback: readonly [number, number]): readonly [number, number] {
  if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') {
    return [v[0], v[1]];
  }
  return fallback;
}

function facing(v: unknown): 'left' | 'right' {
  return v === 'left' ? 'left' : 'right';
}

function tint(v: unknown): number | undefined {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v)) return parseInt(v.replace('#', ''), 16);
  return undefined;
}

type Json = Record<string, unknown>;

function ringSpec(v: unknown, what: string): RingSpec {
  const o = obj(v, what);
  const n = (k: string): number => {
    const x = o[k];
    if (typeof x !== 'number' || !Number.isFinite(x) || x < 0) throw new ManifestError(`${what}.${k} must be a number >= 0`);
    return x;
  };
  const r = { ringWidthPx: n('ringWidthPx'), ringBottomPx: n('ringBottomPx'), ringCenterXPx: n('ringCenterXPx') };
  if (r.ringWidthPx <= 0) throw new ManifestError(`${what}.ringWidthPx must be > 0`);
  return r;
}

function tierRing(v: unknown, what: string): TierRing {
  if (v === null || v === undefined) return null;
  if (v === 'auto') return 'auto';
  return ringSpec(v, what);
}

function perTier(v: unknown, n: number, what: string): (string | null)[] {
  if (v === undefined || v === null) return new Array<string | null>(n).fill(null);
  if (typeof v === 'string') return new Array<string | null>(n).fill(v);
  if (!Array.isArray(v)) throw new ManifestError(`${what} must be a string or an array`);
  return Array.from({ length: n }, (_, i) => (v[i] === null || v[i] === undefined ? null : str(v[i], `${what}[${i}]`)));
}

function perTierPoint(v: unknown, n: number, what: string): (readonly [number, number] | null)[] {
  if (v === undefined || v === null) return new Array<readonly [number, number] | null>(n).fill(null);
  if (!Array.isArray(v)) throw new ManifestError(`${what} must be an array of [x, y] | null`);
  return Array.from({ length: n }, (_, i) => {
    const p = v[i] as unknown;
    if (p === null || p === undefined) return null;
    if (!Array.isArray(p) || p.length !== 2 || typeof p[0] !== 'number' || typeof p[1] !== 'number' || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      throw new ManifestError(`${what}[${i}] must be [x, y] or null`);
    }
    return [p[0], p[1]] as const;
  });
}

function obj(v: unknown, what: string): Json {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new ManifestError(`${what} must be an object`);
  return v as Json;
}

export function parseManifest(raw: unknown): ArtManifest {
  const m = obj(raw, 'manifest');
  const ui = obj(m.ui, 'ui');
  const towersIn = obj(m.towers, 'towers');
  const towers: Partial<Record<TowerType, TowerArt>> = {};
  for (const [type, v] of Object.entries(towersIn)) {
    const t = obj(v, `towers.${type}`);
    const tiers = Array.isArray(t.tiers) ? t.tiers.map((f, i) => str(f, `towers.${type}.tiers[${i}]`)) : [];
    if (tiers.length === 0) throw new ManifestError(`towers.${type}.tiers needs at least T1`);
    if (t.ring !== undefined && !Array.isArray(t.ring)) throw new ManifestError(`towers.${type}.ring must be an array`);
    const rings = tiers.map((_, i) => tierRing(Array.isArray(t.ring) ? t.ring[i] : null, `towers.${type}.ring[${i}]`));
    towers[type as TowerType] = {
      ring: rings,
      ringScale: numOr(t.ringScale, 1),
      muzzleFrac: numOr(t.muzzleFrac, 0.75),
      attack: perTier(t.attack, 3, `towers.${type}.attack`),
      idle: perTier(t.idle, 3, `towers.${type}.idle`),
      turret: perTier(t.turret, 3, `towers.${type}.turret`),
      body: perTier(t.body, 3, `towers.${type}.body`),
      muzzlePx: perTierPoint(t.muzzlePx, 3, `towers.${type}.muzzlePx`),
      tiers,
      height: numOr(t.height, 3),
      anchor: pair(t.anchor, [0.5, 0.88]),
      flipToTarget: t.flipToTarget === true,
      muzzle: numOr(t.muzzle, 2.2),
      facing: facing(t.facing),
      ...(t.fallback && typeof t.fallback === 'object'
        ? (() => {
            const f = t.fallback as Json;
            const ft = tint(f.tint);
            return { fallback: { tower: str(f.tower, `towers.${type}.fallback.tower`), ...(ft !== undefined ? { tint: ft } : {}) } };
          })()
        : {}),
    };
  }
  for (const [type, t] of Object.entries(towers)) {
    if (t?.fallback && !towers[t.fallback.tower as TowerType]) {
      throw new ManifestError(`towers.${type}.fallback → unknown tower "${t.fallback.tower}"`);
    }
  }
  const enemiesIn = obj(m.enemies, 'enemies');
  const enemies: Record<string, EnemyArt> = {};
  for (const [key, v] of Object.entries(enemiesIn)) {
    const e = obj(v, `enemies.${key}`);
    const c = e.cheap && typeof e.cheap === 'object' ? (e.cheap as Json) : {};
    let sheet: SheetSpec | undefined;
    if (e.sheet && typeof e.sheet === 'object') {
      const s = e.sheet as Json;
      sheet = {
        down: str(s.down, `enemies.${key}.sheet.down`),
        up: str(s.up, `enemies.${key}.sheet.up`),
        ...(typeof s.side === 'string' && s.side ? { side: s.side } : {}),
        facing: facing(s.facing),
        ...(s.facingUp === 'left' || s.facingUp === 'right' ? { facingUp: s.facingUp } : {}),
        ...(typeof s.stride === 'number' ? { stride: s.stride } : {}),
      };
    }
    const mode: AnimMode = e.mode === 'sheet' && sheet ? 'sheet' : 'cheap';
    enemies[key] = {
      mode,
      file: str(e.file, `enemies.${key}.file`),
      ...(Array.isArray(e.frames) ? { frames: e.frames.map((f, i) => str(f, `enemies.${key}.frames[${i}]`)) } : {}),
      ...(sheet ? { sheet } : {}),
      ...(typeof e.back === 'string' && e.back ? { back: e.back } : {}),
      ...(typeof e.mound === 'string' && e.mound ? { mound: e.mound } : {}),
      ...(typeof e.attack === 'string' && e.attack ? { attack: e.attack } : {}),
      ...(typeof e.death === 'string' && e.death ? { death: e.death } : {}),
      ...(e.deathFx !== undefined ? { deathFx: deathFxList(e.deathFx, `enemies.${key}.deathFx`) } : {}),
      ...(e.deathBlend !== undefined
        ? (() => {
            const b = e.deathBlend;
            if (typeof b !== 'number' || !Number.isFinite(b) || b < 0 || b > 0.5) throw new ManifestError(`enemies.${key}.deathBlend must be a number in [0, 0.5]`);
            return { deathBlend: b };
          })()
        : {}),
      ...(e.fallback && typeof e.fallback === 'object'
        ? (() => {
            const f = e.fallback as Json;
            const ft = tint(f.tint);
            return {
              fallback: {
                art: str(f.art, `enemies.${key}.fallback.art`),
                ...(ft !== undefined ? { tint: ft } : {}),
                ...(typeof f.scale === 'number' ? { scale: f.scale } : {}),
              },
            };
          })()
        : {}),
      height: numOr(e.height, 1.3),
      anchor: pair(e.anchor, [0.5, 0.94]),
      facing: facing(e.facing),
      cheap: {
        bob: numOr(c.bob, DEFAULT_CHEAP.bob),
        squash: numOr(c.squash, DEFAULT_CHEAP.squash),
        lean: numOr(c.lean, DEFAULT_CHEAP.lean),
        stride: numOr(c.stride, DEFAULT_CHEAP.stride),
        rock: numOr(c.rock, DEFAULT_CHEAP.rock),
      },
      shadow: numOr(e.shadow, 0.45),
    };
  }
  for (const [key, e] of Object.entries(enemies)) {
    if (e.fallback && !enemies[e.fallback.art]) {
      throw new ManifestError(`enemies.${key}.fallback → unknown art "${e.fallback.art}"`);
    }
  }
  const mapIn = obj(m.enemyMap, 'enemyMap');
  const enemyMap: Record<string, EnemyMapEntry> = {};
  for (const [type, v] of Object.entries(mapIn)) {
    const entry: EnemyMapEntry =
      typeof v === 'string'
        ? { art: v }
        : (() => {
            const o = obj(v, `enemyMap.${type}`);
            const t = tint(o.tint);
            return {
              art: str(o.art, `enemyMap.${type}.art`),
              ...(t !== undefined ? { tint: t } : {}),
              ...(typeof o.scale === 'number' ? { scale: o.scale } : {}),
            };
          })();
    if (!enemies[entry.art]) throw new ManifestError(`enemyMap.${type} → unknown art "${entry.art}"`);
    enemyMap[type] = entry;
  }
  if (!enemyMap['*']) throw new ManifestError('enemyMap needs a "*" fallback');
  const maps = obj(m.maps, 'maps');
  const victory = m.victory == null ? {} : obj(m.victory, 'victory');
  const overlays = m.overlays === undefined || m.overlays === null ? {} : obj(m.overlays, 'overlays');
  const buildRing = Array.isArray(m.buildRing) ? (m.buildRing as TowerType[]).filter((t) => towers[t]) : [];
  let plot: PlotArt | null = null;
  if (m.plot !== undefined && m.plot !== null) {
    const p = obj(m.plot, 'plot');
    plot = { file: str(p.file, 'plot.file'), ring: p.ringWidthPx === undefined ? null : ringSpec(p, 'plot') };
  }
  return {
    version: numOr(m.version, 1),
    plot,
    maps: Object.fromEntries(Object.entries(maps).map(([k, f]) => [k, str(f, `maps.${k}`)])),
    victory: Object.fromEntries(Object.entries(victory).map(([k, f]) => [k, str(f, `victory.${k}`)])),
    overlays: Object.fromEntries(Object.entries(overlays).map(([k, f]) => [k, str(f, `overlays.${k}`)])),
    ui: {
      plaque: str(ui.plaque, 'ui.plaque'),
      banner: str(ui.banner, 'ui.banner'),
      button: str(ui.button, 'ui.button'),
      horn: str(ui.horn, 'ui.horn'),
      heart: str(ui.heart, 'ui.heart'),
      gold: str(ui.gold, 'ui.gold'),
    },
    ...(m.uiKit !== undefined && m.uiKit !== null
      ? { uiKit: Object.fromEntries(Object.entries(obj(m.uiKit, 'uiKit')).map(([k, f]) => [k, str(f, `uiKit.${k}`)])) }
      : {}),
    towers,
    buildRing,
    enemies,
    enemyMap,
    ...(m.heroes !== undefined && m.heroes !== null ? { heroes: parseHeroArt(m.heroes) } : {}),
    ...(m.towerSpecializations && typeof m.towerSpecializations === 'object' ? { specPortraits: specPortraits(m.towerSpecializations as Json) } : {}),
  };
}

function specPortraits(o: Json): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, v] of Object.entries(o)) {
    const p = v && typeof v === 'object' ? (v as Json).portrait : undefined;
    if (typeof p === 'string' && p) out[id] = p;
  }
  return out;
}

/** Art for a sim enemy type. Unmapped flying types fall back to `*Flying` when present. */
export function enemyArtFor(manifest: ArtManifest, type: EnemyType, flying: boolean): EnemyMapEntry {
  return (
    manifest.enemyMap[type] ??
    (flying ? manifest.enemyMap['*Flying'] : undefined) ??
    manifest.enemyMap['*']
  );
}

/** Index of the tier sprite to use given which tier files loaded (`loaded[i]`). */
export function towerTierIndex(loaded: readonly boolean[], tier: number): number {
  for (let i = Math.min(tier, loaded.length) - 1; i >= 0; i--) {
    if (loaded[i]) return i;
  }
  return 0;
}

/**
 * Parses either sheet JSON format into frame rects. Grid sheets may omit `image` (then the PNG
 * next to the JSON with the same basename, `defaultImage`, is used) and may give `anchor` (the
 * feet point) in frame px or normalised 0..1.
 */
export function parseSheetJson(raw: unknown, defaultImage = ''): ParsedSheet {
  const j = obj(raw, 'sheet');
  if (typeof j.frameW === 'number') {
    const g = j as unknown as GridSheetJson;
    const cols = Math.max(1, Math.floor(g.cols ?? g.count));
    const frames: FrameRect[] = [];
    for (let i = 0; i < g.count; i++) {
      frames.push({ x: (i % cols) * g.frameW, y: Math.floor(i / cols) * g.frameH, w: g.frameW, h: g.frameH });
    }
    if (frames.length === 0) throw new ManifestError('sheet has no frames');
    let anchor: readonly [number, number] | null = null;
    if (g.anchor) {
      const [ax, ay] = pair(g.anchor, [0.5, 0.94]);
      anchor = ax > 1 || ay > 1 ? [ax / g.frameW, ay / g.frameH] : [ax, ay];
    }
    const image = typeof g.image === 'string' && g.image.length > 0 ? g.image : defaultImage;
    const release = typeof g.release === 'number' && Number.isFinite(g.release) ? Math.max(0, Math.min(frames.length - 1, Math.floor(g.release))) : null;
    const impact = typeof g.impact === 'number' && Number.isFinite(g.impact) ? Math.max(0, Math.min(frames.length - 1, Math.floor(g.impact))) : null;
    const ringW = typeof g.ringW === 'number' && g.ringW > 0 ? g.ringW : null;
    return { image: str(image, 'sheet.image'), frames, fps: numOr(g.fps, 12), anchor, release, impact, ringW };
  }
  // Pixi / TexturePacker JSON-hash or JSON-array.
  const meta = obj(j.meta, 'sheet.meta');
  const framesIn = j.frames;
  const list: Array<[string, Json]> = Array.isArray(framesIn)
    ? (framesIn as Json[]).map((f, i) => [String(f.filename ?? i), f])
    : Object.entries(obj(framesIn, 'sheet.frames')).map(([k, f]) => [k, obj(f, `frame ${k}`)]);
  let order = list.map(([k]) => k);
  const anims = j.animations && typeof j.animations === 'object' ? (j.animations as Record<string, string[]>) : null;
  if (anims) {
    const first = Object.values(anims)[0];
    if (Array.isArray(first) && first.length > 0) order = first;
  }
  const byName = new Map(list);
  const frames = order.map((name) => {
    const f = byName.get(name);
    if (!f) throw new ManifestError(`sheet animation references missing frame ${name}`);
    const r = obj(f.frame, `frame ${name}.frame`);
    return { x: numOr(r.x, 0), y: numOr(r.y, 0), w: numOr(r.w, 1), h: numOr(r.h, 1) };
  });
  if (frames.length === 0) throw new ManifestError('sheet has no frames');
  return { image: str(meta.image, 'sheet.meta.image'), frames, fps: numOr(j.fps, 12), anchor: null, release: null, impact: null, ringW: null };
}

/**
 * URL-selectable art variant for one enemy art key (e.g. `?raider=veo31q`): every enemyMap entry
 * that uses `base` switches to `<base>-<variant>` when that art exists; `cheap` forces the
 * procedural mode for `base` instead. Unknown variants leave the manifest unchanged.
 */
export function withArtVariant(manifest: ArtManifest, base: string, variant: string | null): ArtManifest {
  if (!variant) return manifest;
  if (variant === 'cheap') {
    const art = manifest.enemies[base];
    if (!art) return manifest;
    return { ...manifest, enemies: { ...manifest.enemies, [base]: { ...art, mode: 'cheap' } } };
  }
  const key = `${base}-${variant}`;
  if (!manifest.enemies[key]) return manifest;
  const enemyMap: Record<string, EnemyMapEntry> = {};
  for (const [type, e] of Object.entries(manifest.enemyMap)) {
    enemyMap[type] = e.art === base ? { ...e, art: key } : e;
  }
  return { ...manifest, enemyMap };
}
