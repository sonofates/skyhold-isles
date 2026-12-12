import { bootPhase } from './bootTrace.ts';
import { Capacitor } from '@capacitor/core';
import { Assets, loadTextures, path as pixiPath, Rectangle, Texture, type TextureSource } from 'pixi.js';
import type { TowerType } from '../core/types.ts';
import { alphaFeetAnchor } from './alphaBox.ts';
import { enemyHasArt, mulTint, pickTier, resolveEnemyArt, resolveTowerTiers } from './artResolve.ts';
import { MASTER_SCALE, pickMapVariant } from './mapVariant.ts';
import { measureRing, type RingSpec } from './towerFit.ts';
import { parseTurretJson, TURRET_DIRS, type TurretSpec } from './turret.ts';
import {
  parseManifest,
  parseSheetJson,
  withArtVariant,
  type AnimMode,
  type ArtManifest,
  type EnemyArt,
  type HeroArtSpec,
  type TierRing,
  type TowerArt,
  type UiArt,
} from './manifest.ts';

/** Runtime art after loading: every slot holds a texture (fallbacks applied). */
export interface TowerArtRuntime {
  readonly spec: TowerArt;
  /** Texture per tier 1..3 (index 0..2), missing tiers reuse the highest loaded earlier tier. */
  readonly tiers: readonly Texture[];
  /** Per tier: file (manifest-relative) drawn, or null. */
  readonly tierFiles: readonly (string | null)[];
  /** Multiply tint (fallback art is tinted so it reads as a different tower). */
  readonly tint: number;
  /** Tower whose sprites stand in while this tower's own art is pending. */
  readonly fallbackOf: string | null;
  /** Per tier 1..3: the drawn file's stone ring (ring-convention art), or null (legacy placement). */
  readonly rings: readonly (RingSpec | null)[];
  /** Per tier 1..3: painted attack sheet (played once per shot), or null. */
  readonly attack: readonly (TowerSheetRuntime | null)[];
  /** Per tier 1..3: painted idle loop, or null. */
  readonly idle: readonly (TowerSheetRuntime | null)[];
  /**
   * Per tier 1..3: aimable turret (drawn as its body + the turret piece instead of `tiers`), or
   * null. Optional: art built by hand (placeholders, tests) may leave it out.
   */
  readonly turrets?: readonly (TurretRuntime | null)[];
}

/**
 * A loaded aimable turret: 5 direction frames (TURRET_DIRS order), the packed measurements and the
 * body drawn under it (its own stone ring). `tiers` keeps the full-tower picture (build ring, codex).
 */
export interface TurretRuntime {
  readonly spec: TurretSpec;
  readonly frames: readonly Texture[];
  readonly body: Texture;
  readonly bodyFile: string;
  readonly ring: RingSpec;
}

/** A tower animation sheet, ring-measured in its own frame px (so frames fit the plot like statics). */
export interface TowerSheetRuntime {
  readonly frames: readonly Texture[];
  readonly fps: number;
  readonly release: number | null;
  readonly ring: RingSpec;
  readonly frameW: number;
  readonly frameH: number;
}

export interface PlotArtRuntime {
  readonly texture: Texture;
  /** Ring in texture px (null = the whole sprite). */
  readonly ring: RingSpec | null;
}

export interface SheetRuntime {
  /** [down, up] frame sequences, plus [2] = side walk when the manifest lists `sheet.side` and it loaded. */
  readonly seqs: readonly (readonly Texture[])[];
  readonly fps: number;
  readonly anchor: readonly [number, number] | null;
}

/** A melee attack sheet (see EnemyArt.attack). */
export interface AttackSheetRuntime {
  readonly frames: readonly Texture[];
  readonly fps: number;
  /** Feet point (normalised), or null → the walk sheet's / art anchor. */
  readonly anchor: readonly [number, number] | null;
  /** Frame where the blow lands (null → middle frame). */
  readonly impact: number | null;
  /**
   * Multiplier on the walk sheet's px scale so the character in attack frame 0 stands as tall as
   * in the walk "down" sheet's first frame (measured from the alpha at load; 1 when unmeasurable).
   */
  readonly figScale: number;
}

/** A one-shot death sheet (see EnemyArt.death). */
export interface DeathSheetRuntime {
  readonly frames: readonly Texture[];
  readonly fps: number;
  /** Feet point (normalised), or null → the walk sheet's / art anchor. */
  readonly anchor: readonly [number, number] | null;
}

export interface EnemyArtRuntime {
  readonly key: string;
  readonly spec: EnemyArt;
  /** Effective mode: "sheet" only when both sequences loaded. */
  readonly mode: AnimMode;
  readonly base: Texture;
  /** Cheap-mode frames (base sprite stands in for any missing file). */
  readonly frames: readonly Texture[];
  /** Per cheap frame: feet anchor (bottom-centre of the alpha bbox), so leg swaps don't jump. */
  readonly frameAnchors: readonly (readonly [number, number])[];
  readonly sheet: SheetRuntime | null;
  /** Back view (walking away) for cheap mode, when the file exists. */
  readonly back: Texture | null;
  readonly backAnchor: readonly [number, number];
  /** Burrower underground mound texture, when the file exists. */
  readonly mound: Texture | null;
  /** Melee attack sheet, when the manifest lists one and it loaded. */
  readonly attack: AttackSheetRuntime | null;
  /** Death sheet, when the manifest lists one and it loaded (null → the puff-only death). */
  readonly death: DeathSheetRuntime | null;
  /** Fallback art: multiply tint / scale applied on top of the enemyMap entry. */
  readonly tintMul: number;
  readonly scaleMul: number;
  /** Art key that stands in while this art is pending (null = own art). */
  readonly fallbackOf: string | null;
  /** Manifest-relative file of the front sprite actually shown (for DOM use, e.g. the codex). */
  readonly frontFile: string;
}

export interface LoadedArt {
  readonly manifest: ArtManifest;
  /** Shared by all scene layers, including art copies with tower fallbacks. */
  readonly map: {
    key: string;
    texture: Texture;
    /** Mounted by the layout's front art key at every resolution. */
    overlays: Readonly<Record<string, Texture>>;
  };
  /** Empty build plot sprite (null when the manifest has none / it failed to load). */
  readonly plot: PlotArtRuntime | null;
  readonly ui: Readonly<Record<keyof UiArt, Texture>>;
  /** Painted UI kit textures that loaded (manifest `uiKit`; missing keys are simply absent). */
  readonly uiKit?: Readonly<Record<string, Texture>>;
  readonly towers: Readonly<Partial<Record<TowerType, TowerArtRuntime>>>;
  readonly enemies: Readonly<Record<string, EnemyArtRuntime>>;
  /** Human-readable fallback notes (missing tiers, frames, sheets). */
  readonly notes: readonly string[];
  /** Manifest-relative paths of every file that loaded (artcheck overlay, tests). */
  readonly present: ReadonlySet<string>;
  /** Directory URL of the manifest (with trailing slash). */
  readonly baseUrl: string;
  /** The run's hero sheets (loaded only for the hero picked for this run), or null. */
  readonly hero?: HeroArtRuntime | null;
}

/** One painted hero sequence (grid sheet): frames, fps, feet anchor (normalised), impact frame. */
export interface HeroSeqRuntime {
  readonly frames: readonly Texture[];
  readonly fps: number;
  readonly anchor: readonly [number, number];
  readonly impact: number | null;
}

/**
 * A hero's in-game art. Every sequence shares the frame size and feet anchor (handoff-codex-hero-art),
 * so one px→world scale (`height` over the idle figure's frame height) holds through attack + death.
 */
export interface HeroArtRuntime {
  readonly id: string;
  readonly spec: HeroArtSpec;
  readonly idle: HeroSeqRuntime;
  /** Walk towards the viewer / away / to screen right (mirror for left). Missing → idle. */
  readonly down: HeroSeqRuntime;
  readonly up: HeroSeqRuntime;
  readonly side: HeroSeqRuntime;
  readonly attack: HeroSeqRuntime | null;
  readonly death: HeroSeqRuntime | null;
  /** Frame height in px the `spec.height` world units map to (figure ≈ 90% of the frame). */
  readonly figurePx: number;
}

const textureCache = new Map<string, Promise<Texture | null>>();
/** Last load failure per texture URL (shown in the boot error so device-only failures are diagnosable). */
const loadErrors = new Map<string, string>();

/**
 * Loads a texture, or null when the file is missing / not an image (never throws). `mips`: build a
 * mip chain (sprites drawn much smaller than their file — map, plots, towers — stay crisp instead
 * of shimmering).
 */
/**
 * Inside the native iOS / Android shell the art is served from the app bundle through a custom
 * scheme (`capacitor://localhost`) that only the page's own requests can reach: Pixi's default
 * worker-side fetch + decode fails there, so every texture (the map first) would fail to load.
 * Decode on the main thread in the native shell; the web keeps the faster worker path.
 */
if (Capacitor.isNativePlatform() && loadTextures.config) loadTextures.config.preferWorkers = false;
/**
 * Pixi resolves root-relative URLs ("/art2d/…") against `path.rootname(document.baseURI)`, which
 * only keeps the host for http(s): under `capacitor://localhost/2d.html` it returns "capacitor://"
 * and every texture is requested from `capacitor://art2d/…` (seen on a real iPhone: all art failed).
 * Treat any `scheme://host/…` base like http so the host survives.
 */
if (Capacitor.isNativePlatform()) {
  const rootname = pixiPath.rootname.bind(pixiPath);
  pixiPath.rootname = (p: string): string => {
    const m = /^([a-z][a-z0-9+.-]*:\/\/[^/?#]+)/i.exec(pixiPath.toPosix(p));
    return m && !pixiPath.isUrl(p) && !p.startsWith('file:') ? `${m[1]}/` : rootname(p);
  };
}

export function tryTexture(url: string, mips = false): Promise<Texture | null> {
  const cacheKey = mips ? `${url}#mips` : url;
  let p = textureCache.get(cacheKey);
  if (!p) {
    p = (async () => {
      // A burst of ~100 parallel requests at boot can drop a few on weak servers or flaky mobile
      // networks: retry transient failures; a real 404 / HTML fallback still returns null at once.
      for (let attempt = 0; attempt < LOAD_RETRIES; attempt++) {
        try {
          const tex = await Assets.load<Texture>(mips ? { src: url, data: { autoGenerateMipmaps: true } } : url);
          if (!tex) loadErrors.set(url, `${attempt + 1}: Assets.load returned ${String(tex)}`);
          return tex ?? null;
        } catch (err) {
          loadErrors.set(url, `${attempt + 1}: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`.slice(0, 160));
          // Only probe failures. Missing optional art (including Vite's 200 HTML fallback)
          // should resolve immediately, while transient failures still get the existing retries.
          if (attempt + 1 === LOAD_RETRIES) break;
          const head = await fetch(url, { method: 'HEAD' }).catch(() => null);
          if (head?.status === 404 || head?.headers.get('content-type')?.includes('text/html')) {
            loadErrors.set(url, `${loadErrors.get(url) ?? ''} | HEAD ${head.status} ${head.headers.get('content-type') ?? ''}`.slice(0, 220));
            return null;
          }
          await sleep(RETRY_BASE_MS * (attempt + 1));
        }
      }
      return null;
    })();
    textureCache.set(cacheKey, p);
  }
  return p;
}

/** Options for the map texture: device px per layout px at the current fit, and (QA) mipmaps. */
export interface MapLoadOptions {
  readonly need?: number;
  readonly maxScale?: number;
  readonly mips?: boolean;
  readonly overlayKeys?: readonly string[];
}

/**
 * Loads the bake of map `mapKey` that suits `need` (see mapVariant.ts). Resolves to null when that
 * file is missing; falls back to the master key when the variant fails.
 */
async function loadMapVariant(
  manifest: ArtManifest,
  baseUrl: string,
  mapKey: string,
  opts: MapLoadOptions,
): Promise<{ key: string; texture: Texture } | null> {
  // The first frame uses at most the master. The larger map and its fronts stream together later.
  const limit = Math.min(MASTER_SCALE, opts.maxScale ?? MASTER_SCALE);
  const key = pickMapVariant(manifest.maps, mapKey, opts.need ?? MASTER_SCALE, limit);
  if (!key) return null;
  const texture = await tryTexture(baseUrl + manifest.maps[key], opts.mips);
  if (texture) return { key, texture };
  if (key === mapKey || limit < MASTER_SCALE || !manifest.maps[mapKey]) return null;
  const master = await tryTexture(baseUrl + manifest.maps[mapKey], opts.mips);
  return master ? { key: mapKey, texture: master } : null;
}

/** Swap an island's map and its matching fronts as one frame, then evict superseded textures. */
export async function changeMapVariant(
  art: LoadedArt, key: string, fronts: readonly string[], mips: boolean,
  stillWanted: () => boolean, show: () => void,
): Promise<void> {
  const { manifest, baseUrl } = art;
  const suffix = (k: string): string => k.endsWith('@3x') ? '@3x' : '';
  const filesFor = (k: string): string[] => [
    manifest.maps[k], ...fronts.map((f) => manifest.overlays[f + suffix(k)]),
  ];
  const oldFiles = filesFor(art.map.key);
  const newFiles = filesFor(key);
  if (newFiles.some((f) => !f)) return;
  const textures = await Promise.all(newFiles.map((f, i) => tryTexture(baseUrl + f, i === 0 ? mips : true)));
  const [map, ...overlays] = textures;
  const apply = map !== null && overlays.every((t) => t !== null) && stillWanted();
  if (apply) {
    art.map.key = key;
    art.map.texture = map;
    art.map.overlays = Object.fromEntries(fronts.map((f, i) => [f, overlays[i]!]));
    show();
  }
  const retained = apply ? newFiles : oldFiles;
  await Promise.all((apply ? oldFiles : newFiles).map(async (file, i) => {
    if (retained.includes(file)) return;
    const url = baseUrl + file;
    textureCache.delete(i > 0 || mips ? url + '#mips' : url);
    if (Assets.cache.has(url)) await Assets.unload(url);
  }));
}

async function tryJson(url: string): Promise<unknown | null> {
  for (let attempt = 0; attempt < LOAD_RETRIES; attempt++) {
    try {
      const res = await fetch(url);
      if (res.status === 404) return null;
      // A dev / preview server may answer a missing file with index.html (200): not retryable.
      if ((res.headers.get('content-type') ?? '').includes('text/html')) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as unknown;
    } catch {
      // transient: retry
    }
    if (attempt + 1 < LOAD_RETRIES) await sleep(RETRY_BASE_MS * (attempt + 1));
  }
  return null;
}

const LOAD_RETRIES = 4;
const RETRY_BASE_MS = 250;
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function dirOf(url: string): string {
  const i = url.lastIndexOf('/');
  return i >= 0 ? url.slice(0, i + 1) : '';
}

interface LoadedSeq {
  frames: Texture[];
  fps: number;
  anchor: readonly [number, number] | null;
  release: number | null;
  impact: number | null;
  ringW: number | null;
  frameW: number;
  frameH: number;
}

async function loadSheetSeq(base: string, jsonPath: string, mips = false): Promise<LoadedSeq | null> {
  const jsonUrl = base + jsonPath;
  const raw = await tryJson(jsonUrl);
  if (!raw) return null;
  try {
    const sheet = parseSheetJson(raw, jsonPath.slice(jsonPath.lastIndexOf('/') + 1).replace(/\.json$/, '.png'));
    const tex = await tryTexture(dirOf(jsonUrl) + sheet.image, mips);
    if (!tex) return null;
    const frames = sheet.frames.map(
      (f) => new Texture({ source: tex.source, frame: new Rectangle(f.x, f.y, f.w, f.h) }),
    );
    return {
      frames,
      fps: sheet.fps,
      anchor: sheet.anchor,
      release: sheet.release,
      impact: sheet.impact,
      ringW: sheet.ringW,
      frameW: sheet.frames[0].w,
      frameH: sheet.frames[0].h,
    };
  } catch (err) {
    console.warn(`[art2d] bad sheet ${jsonUrl}:`, err);
    return null;
  }
}

let sharedProbeCanvas: HTMLCanvasElement | null = null;
let sharedProbeCtx: CanvasRenderingContext2D | null = null;

function probeContext(w: number, h: number): CanvasRenderingContext2D | null {
  if (!sharedProbeCanvas) {
    sharedProbeCanvas = document.createElement('canvas');
    sharedProbeCtx = sharedProbeCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!sharedProbeCtx || !sharedProbeCanvas) return null;
  sharedProbeCanvas.width = w;
  sharedProbeCanvas.height = h;
  sharedProbeCtx.clearRect(0, 0, w, h);
  return sharedProbeCtx;
}

/** RGBA pixels of a texture's source (null when unreadable). */
function texturePixels(tex: Texture): { data: Uint8ClampedArray; w: number; h: number } | null {
  try {
    const res = tex.source.resource as CanvasImageSource | undefined;
    const w = tex.source.pixelWidth;
    const h = tex.source.pixelHeight;
    if (!res || w <= 0 || h <= 0) return null;
    const ctx = probeContext(w, h);
    if (!ctx) return null;
    ctx.drawImage(res, 0, 0);
    return { data: ctx.getImageData(0, 0, w, h).data, w, h };
  } catch {
    return null;
  }
}

/** Opaque-pixel height (alpha > 40) of one sheet frame, or null when unreadable. */
export function figureHeight(tex: Texture): number | null {
  try {
    const res = tex.source.resource as CanvasImageSource | undefined;
    const f = tex.frame;
    const w = Math.round(f.width);
    const h = Math.round(f.height);
    if (!res || w <= 0 || h <= 0) return null;
    const ctx = probeContext(w, h);
    if (!ctx) return null;
    ctx.drawImage(res, f.x, f.y, w, h, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < h; y++) {
      let any = false;
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 40) {
          any = true;
          break;
        }
      }
      if (any) {
        if (top < 0) top = y;
        bottom = y;
      }
    }
    return top < 0 ? null : bottom - top + 1;
  } catch {
    return null;
  }
}

/** A tier's ring: the manifest measurement, or measured from the pixels for "auto". */
function resolveRing(spec: TierRing, tex: Texture | null): RingSpec | null {
  if (spec === null || !tex) return null;
  if (spec !== 'auto') return spec;
  const px = texturePixels(tex);
  return px ? measureRing(px.data, px.w, px.h) : null;
}

/** Ring of a tower sheet in frame px: its anchor (+ ringW), else the tier sprite's ring scaled to the frame. */
function sheetRing(seq: LoadedSeq, tierRing: RingSpec | null, tierTex: Texture | null): RingSpec {
  const k = tierTex && tierTex.width > 0 ? seq.frameW / tierTex.width : 1;
  const width = seq.ringW ?? (tierRing ? tierRing.ringWidthPx * k : seq.frameW);
  if (seq.anchor) return { ringWidthPx: width, ringCenterXPx: seq.anchor[0] * seq.frameW, ringBottomPx: seq.anchor[1] * seq.frameH };
  if (tierRing) return { ringWidthPx: width, ringCenterXPx: tierRing.ringCenterXPx * k, ringBottomPx: tierRing.ringBottomPx * k };
  return { ringWidthPx: width, ringCenterXPx: seq.frameW / 2, ringBottomPx: seq.frameH };
}

/** Feet anchor from the texture's pixels (falls back to the manifest anchor if unreadable). */
function feetAnchor(tex: Texture, fallback: readonly [number, number]): readonly [number, number] {
  try {
    const res = tex.source.resource as CanvasImageSource | undefined;
    const w = tex.source.pixelWidth;
    const h = tex.source.pixelHeight;
    if (!res || w <= 0 || h <= 0) return fallback;
    const ctx = probeContext(w, h);
    if (!ctx) return fallback;
    ctx.drawImage(res, 0, 0);
    return alphaFeetAnchor(ctx.getImageData(0, 0, w, h).data, w, h);
  } catch {
    return fallback;
  }
}

/** Optional lazy-loading controls for `loadArt` (defaults keep eager behaviour for debug/QA scenes). */
export interface ArtLoadOptions {
  /** Skip loading static front/back textures and alpha probes for `mode: "sheet"` enemies when walk sheets load. */
  readonly skipUnusedEnemyFronts?: boolean;
  /** Defer tower T2/T3 attack, idle, and turret sheets until built/upgraded (loaded via `ensureTowerTierArt`). */
  readonly lazyTowerUpgrades?: boolean;
  /**
   * When set, only load enemy `attack` sheets eagerly for these manifest keys (e.g. soldier, reedpiper,
   * wave-0 ground foes). Other ground foes load attacks on demand via `ensureEnemyAttackArt` when a barracks is built.
   */
  readonly eagerEnemyAttackKeys?: ((manifest: ArtManifest) => ReadonlySet<string>) | null;
  /** Manifest enemy keys used exclusively by flying foes (attack sheets are never drawn and skipped). */
  readonly flyingOnlyEnemyKeys?: ((manifest: ArtManifest) => ReadonlySet<string>) | null;
}

interface EnemyLoadOpts {
  readonly skipUnusedFronts?: boolean;
  readonly loadAttack?: boolean;
}

function collectSourcesFromTextures(textures: readonly (Texture | null | undefined)[]): TextureSource[] {
  const seen = new Set<TextureSource>();
  for (let i = 0; i < textures.length; i++) {
    const t = textures[i];
    if (t && t !== Texture.EMPTY && t !== Texture.WHITE) seen.add(t.source);
  }
  return [...seen];
}

function collectEnemySources(en: EnemyArtRuntime): TextureSource[] {
  const out: (Texture | null | undefined)[] = [en.base, en.back, en.mound];
  if (en.sheet) for (const seq of en.sheet.seqs) out.push(...seq);
  out.push(...en.frames);
  if (en.attack) out.push(...en.attack.frames);
  if (en.death) out.push(...en.death.frames);
  return collectSourcesFromTextures(out);
}

async function loadEnemy(
  base: string,
  key: string,
  spec: EnemyArt,
  notes: string[],
  present: Set<string>,
  opts: EnemyLoadOpts = {},
): Promise<EnemyArtRuntime> {
  const tex = async (path: string): Promise<Texture | null> => {
    const t = await tryTexture(base + path);
    if (t) present.add(path);
    return t;
  };
  const deferFront = Boolean(opts.skipUnusedFronts && spec.mode === 'sheet' && spec.sheet);
  const wantAttack = Boolean(spec.attack) && opts.loadAttack !== false;
  const [initialFront, initialBack, moundTex, attackSeq, deathSeq, down, up, side] = await Promise.all([
    deferFront ? Promise.resolve(null) : tex(spec.file),
    deferFront || !spec.back ? Promise.resolve(null) : tex(spec.back),
    spec.mound ? tex(spec.mound) : null,
    wantAttack && spec.attack ? loadSheetSeq(base, spec.attack) : null,
    spec.death ? loadSheetSeq(base, spec.death) : null,
    spec.sheet ? loadSheetSeq(base, spec.sheet.down) : null,
    spec.sheet ? loadSheetSeq(base, spec.sheet.up) : null,
    spec.sheet?.side ? loadSheetSeq(base, spec.sheet.side) : null,
  ]);
  let frontTex = initialFront;
  let backTex = initialBack;
  // If walk sheets failed to load, fall back to fetching the static front/back textures.
  if (deferFront && !(down && up)) {
    [frontTex, backTex] = await Promise.all([
      tex(spec.file),
      spec.back ? tex(spec.back) : Promise.resolve(null),
    ]);
  }
  if (wantAttack && spec.attack) {
    if (attackSeq) present.add(spec.attack);
    else notes.push(`enemy ${key}: attack sheet pending (${spec.attack}) → procedural swing`);
  }
  if (spec.death) {
    if (deathSeq) present.add(spec.death);
    else notes.push(`enemy ${key}: death sheet pending (${spec.death}) → puff only`);
  }
  const death: DeathSheetRuntime | null = deathSeq?.frames.length
    ? { frames: deathSeq.frames, fps: deathSeq.fps, anchor: deathSeq.anchor }
    : null;
  let sheet: SheetRuntime | null = null;
  if (spec.sheet) {
    const sideSpec = spec.sheet.side;
    if (down) present.add(spec.sheet.down);
    if (up) present.add(spec.sheet.up);
    if (side && sideSpec) present.add(sideSpec);
    else if (sideSpec) notes.push(`enemy ${key}: side walk pending (${sideSpec}) → down/up only`);
    if (down && up) {
      const seqs = side?.frames.length ? [down.frames, up.frames, side.frames] : [down.frames, up.frames];
      sheet = { seqs, fps: down.fps, anchor: down.anchor };
    } else if (spec.mode === 'sheet' && (frontTex || down || up)) {
      notes.push(`enemy ${key}: walk sheets pending (${spec.sheet.down}, ${spec.sheet.up}) → cheap mode`);
    }
  }
  let attack: AttackSheetRuntime | null = null;
  if (attackSeq) {
    // Match the figure height of attack frame 0 to the walk "down" sheet (drawn at walkFrameH * 0.94 = art height).
    let figScale = 1;
    const walk0 = sheet?.seqs[0]?.[0];
    const a = figureHeight(attackSeq.frames[0]);
    const w = walk0 ? figureHeight(walk0) : null;
    // figScale multiplies the walk px scale (heightPx / (walkFrameH * 0.94)) applied to attack frames.
    if (a && w && walk0) figScale = w / a;
    attack = { frames: attackSeq.frames, fps: attackSeq.fps, anchor: attackSeq.anchor, impact: attackSeq.impact, figScale };
  }
  const mode: AnimMode = spec.mode === 'sheet' && sheet ? 'sheet' : 'cheap';
  // A sheet-only enemy (no front file yet) still needs a base sprite: its first walk frame.
  const baseTex = frontTex ?? sheet?.seqs[0]?.[0] ?? Texture.WHITE;
  const frames: Texture[] = [];
  if (spec.frames && spec.frames.length > 0 && frontTex) {
    const loaded = await Promise.all(spec.frames.map((f) => tex(f)));
    const missing = spec.frames.filter((_, i) => !loaded[i]);
    if (missing.length > 0) notes.push(`enemy ${key}: frames pending (${[...new Set(missing)].join(', ')}) → base sprite`);
    for (const t of loaded) frames.push(t ?? baseTex);
  } else {
    frames.push(baseTex);
  }
  // Sheet enemies draw from `sheet.anchor ?? spec.anchor`; skip synchronous getImageData probes on them.
  let frameAnchors: readonly (readonly [number, number])[];
  let backAnchor: readonly [number, number];
  if (mode === 'sheet') {
    const a = sheet?.anchor ?? spec.anchor;
    frameAnchors = frames.map(() => a);
    backAnchor = spec.anchor;
  } else {
    const anchorCache = new Map<Texture, readonly [number, number]>();
    const anchorOf = (t: Texture): readonly [number, number] => {
      let a = anchorCache.get(t);
      if (!a) {
        a = t === Texture.WHITE ? spec.anchor : feetAnchor(t, spec.anchor);
        anchorCache.set(t, a);
      }
      return a;
    };
    frameAnchors = frames.map(anchorOf);
    backAnchor = backTex ? anchorOf(backTex) : spec.anchor;
  }
  return {
    key,
    spec,
    mode,
    base: baseTex,
    frames,
    frameAnchors,
    sheet,
    back: backTex,
    backAnchor,
    mound: moundTex,
    attack,
    death,
    tintMul: 0xffffff,
    scaleMul: 1,
    fallbackOf: null,
    frontFile: spec.file,
  };
}

async function loadTowerSheetTier(
  base: string,
  path: string | null | undefined,
  tierRing: RingSpec | null,
  tierTex: Texture | null,
  present: Set<string>,
): Promise<TowerSheetRuntime | null> {
  if (!path) return null;
  const seq = await loadSheetSeq(base, path, true);
  if (!seq) return null;
  present.add(path);
  const ring = sheetRing(seq, tierRing, tierTex === Texture.WHITE ? null : tierTex);
  return { frames: seq.frames, fps: seq.fps, release: seq.release, ring, frameW: seq.frameW, frameH: seq.frameH };
}

async function loadTurretTier(
  base: string,
  spec: TowerArt,
  tierIdx: number,
  present: Set<string>,
): Promise<TurretRuntime | null> {
  const jsonPath = spec.turret[tierIdx];
  if (!jsonPath) return null;
  const raw = await tryJson(base + jsonPath);
  if (!raw) return null;
  let ts: TurretSpec;
  try {
    ts = parseTurretJson(raw, jsonPath.slice(jsonPath.lastIndexOf('/') + 1).replace(/\.json$/, '.webp'));
  } catch (err) {
    console.warn(`[art2d] bad turret ${jsonPath}:`, err);
    return null;
  }
  const dir = dirOf(jsonPath);
  const bodyFile = spec.body[tierIdx] ?? (ts.body ? dir + ts.body : null);
  if (!bodyFile) return null;
  const [strip, body] = await Promise.all([tryTexture(base + dir + ts.image, true), tryTexture(base + bodyFile, true)]);
  if (!strip || !body) return null;
  const ring = ts.bodyRing ?? resolveRing('auto', body);
  if (!ring) return null;
  present.add(jsonPath);
  present.add(dir + ts.image);
  present.add(bodyFile);
  const frames = TURRET_DIRS.map(
    (_, f) => new Texture({ source: strip.source, frame: new Rectangle(f * ts.frameW, 0, ts.frameW, ts.frameH) }),
  );
  return { spec: ts, frames, body, bodyFile, ring };
}

async function loadTower(
  base: string,
  spec: TowerArt,
  present: Set<string>,
  lazyUpgrades = false,
): Promise<TowerArtRuntime & { hasArt: boolean }> {
  // When lazyUpgrades is enabled, fetch only T1 static art at boot; T2/T3 static sprites and all
  // attack, idle, and turret sheets load on demand via `ensureTowerTierStatic` / `ensureTowerTierArt`.
  const loaded = lazyUpgrades
    ? [
        spec.tiers[0]
          ? await (async () => {
              const t = await tryTexture(base + spec.tiers[0], spec.ring[0] !== null);
              if (t) present.add(spec.tiers[0]);
              return t;
            })()
          : null,
        null,
        null,
      ]
    : await Promise.all(
        spec.tiers.map(async (f, i) => {
          // Ring-convention art is drawn much smaller than its file: mipmapped.
          const t = await tryTexture(base + f, spec.ring[i] !== null);
          if (t) present.add(f);
          return t;
        }),
      );
  const has = loaded.map((t) => t !== null);
  const tiers: Texture[] = [];
  const tierFiles: (string | null)[] = [];
  const rings: (RingSpec | null)[] = [];
  for (let tier = 1; tier <= 3; tier++) {
    const idx = pickTier(has, tier);
    const tex = idx >= 0 ? loaded[idx] : null;
    tiers.push(tex ?? Texture.WHITE);
    tierFiles.push(idx >= 0 ? spec.tiers[idx] : null);
    rings.push(idx >= 0 ? resolveRing(spec.ring[idx] ?? null, tex) : null);
  }
  const tierIdxs = lazyUpgrades ? [] : [0, 1, 2];
  const attack: (TowerSheetRuntime | null)[] = [null, null, null];
  const idle: (TowerSheetRuntime | null)[] = [null, null, null];
  const turrets: (TurretRuntime | null)[] = [null, null, null];
  await Promise.all(
    tierIdxs.map(async (i) => {
      const [a, idl, tur] = await Promise.all([
        loadTowerSheetTier(base, spec.attack[i], rings[i], tiers[i], present),
        loadTowerSheetTier(base, spec.idle[i], rings[i], tiers[i], present),
        loadTurretTier(base, spec, i, present),
      ]);
      attack[i] = a;
      idle[i] = idl;
      turrets[i] = tur;
    }),
  );
  return {
    spec,
    tiers,
    tierFiles,
    tint: 0xffffff,
    fallbackOf: null,
    rings,
    attack,
    idle,
    turrets,
    hasArt: has.some(Boolean),
  };
}

function heroSeq(seq: LoadedSeq): HeroSeqRuntime {
  return { frames: seq.frames, fps: seq.fps, anchor: seq.anchor ?? [0.5, 0.977], impact: seq.impact };
}

/** Loads one hero's sheets (null when the manifest has no usable idle / standing art for it). */
export async function loadHeroArt(manifest: ArtManifest, base: string, heroId: string, present?: Set<string>, notes?: string[]): Promise<HeroArtRuntime | null> {
  const spec = manifest.heroes?.[heroId];
  if (!spec) return null;
  const seq = async (p: string | null): Promise<LoadedSeq | null> => {
    if (!p) return null;
    const r = await loadSheetSeq(base, p, true);
    if (r) present?.add(p);
    else notes?.push(`hero ${heroId}: sheet ${p} missing`);
    return r;
  };
  const [idle, down, up, side, attack, death] = await Promise.all([
    seq(spec.idle),
    seq(spec.walk?.down ?? null),
    seq(spec.walk?.up ?? null),
    seq(spec.walk?.side ?? null),
    seq(spec.attack),
    seq(spec.death),
  ]);
  let idleRt: HeroSeqRuntime | null = idle ? heroSeq(idle) : null;
  // Only fetch the static standing fallback if the idle sheet is absent or failed to load.
  if (!idleRt && spec.file) {
    const standing = await tryTexture(base + spec.file, true);
    if (standing) idleRt = { frames: [standing], fps: 1, anchor: [0.5, 0.977], impact: null };
  }
  if (!idleRt) {
    notes?.push(`hero ${heroId}: no idle art`);
    return null;
  }
  const walkDown = down ? heroSeq(down) : idleRt;
  const frameH = idle?.frameH ?? idleRt.frames[0].height;
  return {
    id: heroId,
    spec,
    idle: idleRt,
    down: walkDown,
    up: up ? heroSeq(up) : walkDown,
    side: side ? heroSeq(side) : walkDown,
    attack: attack ? heroSeq(attack) : null,
    death: death ? heroSeq(death) : null,
    figurePx: frameH * 0.9,
  };
}

const lateEnemyLoads = new WeakMap<object, Set<string>>();
const lazyTowerTierLoads = new WeakMap<object, Set<string>>();
const lazyTowerStaticLoads = new WeakMap<object, Set<string>>();
const lazyEnemyAttackLoads = new WeakMap<object, Set<string>>();

/**
 * Prefetches a tower tier's static sprite (T2/T3) on demand (e.g. when a T1 tower is built so the
 * upgrade ring preview is crisp). Deduplicated per `(art, type, tier)` and updates in place once
 * GPU-ready via `onReady`.
 */
export async function ensureTowerTierStatic(
  art: LoadedArt,
  type: TowerType,
  tier: number,
  onReady?: (sources: TextureSource[], onDone: () => void) => void,
): Promise<TextureSource[]> {
  const idx = tier - 1;
  if (idx < 1 || idx > 2) return [];
  const tw = art.towers[type];
  if (!tw || tw.fallbackOf) return [];
  const file = tw.spec.tiers[idx];
  if (!file || tw.tierFiles[idx] === file) return [];
  let started = lazyTowerStaticLoads.get(art.towers);
  if (!started) lazyTowerStaticLoads.set(art.towers, (started = new Set()));
  const token = `${type}:${idx}`;
  if (started.has(token)) return [];
  started.add(token);
  const tex = await tryTexture(art.baseUrl + file, tw.spec.ring[idx] !== null);
  if (!tex) return [];
  const ring = resolveRing(tw.spec.ring[idx] ?? null, tex);
  const commit = (): void => {
    (art.present as Set<string>).add(file);
    (tw.tiers as Texture[])[idx] = tex;
    (tw.tierFiles as (string | null)[])[idx] = file;
    (tw.rings as (RingSpec | null)[])[idx] = ring;
  };
  const sources = collectSourcesFromTextures([tex]);
  if (onReady && sources.length > 0) onReady(sources, commit);
  else commit();
  return sources;
}

/**
 * Loads a tower tier's deferred static sprite (T2/T3) plus attack, idle, and turret sheets on
 * demand (when built or upgraded). Deduplicated per `(art, type, tier)` and publishes the loaded
 * runtime entries only after `onReady`'s strip-upload callback fires, preventing mid-wave stalls.
 */
export async function ensureTowerTierArt(
  art: LoadedArt,
  type: TowerType,
  tier: number,
  onReady?: (sources: TextureSource[], onDone: () => void) => void,
  stillWanted?: () => boolean,
): Promise<TextureSource[]> {
  const idx = tier - 1;
  if (idx < 0 || idx > 2) return [];
  const tw = art.towers[type];
  if (!tw || tw.fallbackOf) return [];
  const tierFile = tw.spec.tiers[idx];
  const needStatic = idx > 0 && Boolean(tierFile) && tw.tierFiles[idx] !== tierFile;
  const needAttack = Boolean(tw.spec.attack[idx]) && !tw.attack[idx];
  const needIdle = Boolean(tw.spec.idle[idx]) && !tw.idle[idx];
  const needTurret = Boolean(tw.spec.turret[idx]) && !tw.turrets?.[idx];
  if (!needStatic && !needAttack && !needIdle && !needTurret) return [];
  let started = lazyTowerTierLoads.get(art.towers);
  if (!started) lazyTowerTierLoads.set(art.towers, (started = new Set()));
  const token = `${type}:${idx}`;
  if (started.has(token)) return [];
  started.add(token);
  const present = art.present as Set<string>;
  let staticTex: Texture | null = needStatic && tierFile ? await tryTexture(art.baseUrl + tierFile, tw.spec.ring[idx] !== null) : null;
  if (stillWanted && !stillWanted()) {
    started.delete(token);
    return [];
  }
  const tierTex = staticTex ?? tw.tiers[idx];
  const tierRing = staticTex ? resolveRing(tw.spec.ring[idx] ?? null, staticTex) : tw.rings[idx];
  const [atk, idl, tur] = await Promise.all([
    needAttack ? loadTowerSheetTier(art.baseUrl, tw.spec.attack[idx], tierRing, tierTex, present) : null,
    needIdle ? loadTowerSheetTier(art.baseUrl, tw.spec.idle[idx], tierRing, tierTex, present) : null,
    needTurret ? loadTurretTier(art.baseUrl, tw.spec, idx, present) : null,
  ]);
  if (stillWanted && !stillWanted()) {
    started.delete(token);
    return [];
  }
  const added: (Texture | null | undefined)[] = [];
  if (staticTex) added.push(staticTex);
  if (atk) added.push(...atk.frames);
  if (idl) added.push(...idl.frames);
  if (tur) added.push(tur.body, ...tur.frames);
  const commit = (): void => {
    if (staticTex && tierFile) {
      present.add(tierFile);
      (tw.tiers as Texture[])[idx] = staticTex;
      (tw.tierFiles as (string | null)[])[idx] = tierFile;
      (tw.rings as (RingSpec | null)[])[idx] = tierRing;
      staticTex = null;
    }
    if (atk) (tw.attack as (TowerSheetRuntime | null)[])[idx] = atk;
    if (idl) (tw.idle as (TowerSheetRuntime | null)[])[idx] = idl;
    if (tur && tw.turrets) (tw.turrets as (TurretRuntime | null)[])[idx] = tur;
  };
  const sources = collectSourcesFromTextures(added);
  if (onReady && sources.length > 0) onReady(sources, commit);
  else commit();
  return sources;
}

/**
 * Loads deferred melee `attack` sheets for loaded ground enemies (triggered when the first
 * barracks is built). Skips flying-only keys and already-loaded or in-flight keys, and publishes
 * each sheet after strip-upload finishes (`onReady`) so melee engagements never stall a frame.
 */
export async function ensureEnemyAttackArt(
  art: LoadedArt,
  keys?: Iterable<string>,
  onReady?: (sources: TextureSource[], onDone: () => void) => void,
  flyingOnlyKeys?: ReadonlySet<string> | null,
): Promise<TextureSource[]> {
  let started = lazyEnemyAttackLoads.get(art.enemies);
  if (!started) lazyEnemyAttackLoads.set(art.enemies, (started = new Set()));
  const targets = keys ? [...keys] : Object.keys(art.enemies);
  const present = art.present as Set<string>;
  const added: (Texture | null | undefined)[] = [];
  const pendingCommits: Array<() => void> = [];
  await Promise.all(
    targets.map(async (key) => {
      if (flyingOnlyKeys?.has(key) || started.has(key)) return;
      const rt = art.enemies[key];
      if (!rt || rt.attack || !rt.spec.attack) return;
      started.add(key);
      const seq = await loadSheetSeq(art.baseUrl, rt.spec.attack);
      if (!seq) return;
      present.add(rt.spec.attack);
      let figScale = 1;
      const walk0 = rt.sheet?.seqs[0]?.[0];
      const a = figureHeight(seq.frames[0]);
      const w = walk0 ? figureHeight(walk0) : null;
      if (a && w && walk0) figScale = w / a;
      const runtime: AttackSheetRuntime = {
        frames: seq.frames,
        fps: seq.fps,
        anchor: seq.anchor,
        impact: seq.impact,
        figScale,
      };
      pendingCommits.push(() => {
        (rt as { attack: AttackSheetRuntime | null }).attack = runtime;
      });
      added.push(...seq.frames);
    }),
  );
  const commit = (): void => {
    for (let i = 0; i < pendingCommits.length; i++) pendingCommits[i]();
  };
  const sources = collectSourcesFromTextures(added);
  if (onReady && sources.length > 0) onReady(sources, commit);
  else commit();
  return sources;
}

/**
 * Silently prefetches enemy art for upcoming waves (sliding window for story & endless runs).
 * Deduplicated against both already-loaded keys and in-flight loads, and calls `onReady` with
 * the newly loaded `TextureSource`s so they can be strip-uploaded without frame hitches.
 */
export async function prefetchEnemyArt(
  art: LoadedArt,
  keys: Iterable<string>,
  opts: {
    readonly skipUnusedFronts?: boolean;
    readonly loadAttack?: boolean;
    readonly flyingOnlyKeys?: ReadonlySet<string> | null;
  } = {},
  onReady?: (sources: TextureSource[]) => void,
): Promise<TextureSource[]> {
  let started = lateEnemyLoads.get(art.enemies);
  if (!started) lateEnemyLoads.set(art.enemies, (started = new Set()));
  const toLoad: string[] = [];
  for (const key of keys) {
    if (!art.manifest.enemies[key] || art.enemies[key] || started.has(key)) continue;
    started.add(key);
    toLoad.push(key);
  }
  if (toLoad.length === 0) return [];
  const present = art.present as Set<string>;
  const sources: TextureSource[] = [];
  await Promise.all(
    toLoad.map(async (key) => {
      const spec = art.manifest.enemies[key];
      if (!spec) return;
      const flyingOnly = Boolean(opts.flyingOnlyKeys?.has(key));
      const wantAttack = !flyingOnly && (key === 'soldier' || key === 'reedpiper' || opts.loadAttack === true);
      const rt = await loadEnemy(art.baseUrl, key, spec, [], present, {
        skipUnusedFronts: opts.skipUnusedFronts ?? true,
        loadAttack: wantAttack,
      });
      (art.enemies as Record<string, EnemyArtRuntime>)[key] = rt;
      for (const s of collectEnemySources(rt)) sources.push(s);
    }),
  );
  // [sky6-ch6bal] A late foe whose own art has not landed yet (the chapter-six foes today) draws its
  // manifest fallback chain, as the boot set does (`loadArt2D`): load the chain's sheets and alias the
  // foe to the tinted stand-in. Without this a foe first met after the boot waves drew blank textures.
  const has = (p: string): boolean => present.has(p);
  const enemies = art.enemies as Record<string, EnemyArtRuntime>;
  for (const key of toLoad) {
    const rt = enemies[key];
    if (!rt || enemyHasArt(rt.spec, has)) continue;
    for (const k of resolveEnemyArt(art.manifest, key, has).chain) {
      const spec = art.manifest.enemies[k];
      if (k === key || enemies[k] || !spec) continue;
      started.add(k);
      const flyingOnly = Boolean(opts.flyingOnlyKeys?.has(k));
      const chained = await loadEnemy(art.baseUrl, k, spec, [], present, {
        skipUnusedFronts: opts.skipUnusedFronts ?? true,
        loadAttack: !flyingOnly && opts.loadAttack === true,
      });
      enemies[k] = chained;
      for (const s of collectEnemySources(chained)) sources.push(s);
    }
    const res = resolveEnemyArt(art.manifest, key, has);
    const target = enemies[res.key];
    if (!res.own && target) enemies[key] = { ...target, key, tintMul: res.tint, scaleMul: res.scale, fallbackOf: res.key };
  }
  if (sources.length > 0) onReady?.(sources);
  return sources;
}

/**
 * Safety net for a story run's enemy subset (enemyArtSet.ts): a foe whose art this run did not
 * load (a spawn the subset missed) draws the default stand-in, and its own sheets load now so
 * the next ones of its kind show their art. Warns once per key: the subset needs that foe added.
 */
export function loadEnemyArtLate(art: LoadedArt, key: string): void {
  const spec = art.manifest.enemies[key];
  if (!spec || art.enemies[key]) return;
  let started = lateEnemyLoads.get(art.enemies);
  if (!started) lateEnemyLoads.set(art.enemies, (started = new Set()));
  if (started.has(key)) return;
  started.add(key);
  console.warn(`[art2d] enemy art "${key}" was not in this run's set (enemyArtSet.ts); loading it late`);
  void loadEnemy(art.baseUrl, key, spec, [], art.present as Set<string>, { skipUnusedFronts: true }).then((rt) => {
    (art.enemies as Record<string, EnemyArtRuntime>)[key] = rt;
  });
}

/**
 * Loads public/art2d/manifest.json and everything it references for one map. Missing optional
 * files fall back (see manifest.ts); a missing manifest or map throws.
 */
export async function loadArt(
  manifestUrl: string,
  mapKey: string,
  variants: Readonly<Record<string, string | null>> = {},
  mapOpts: MapLoadOptions = {},
  heroId: string | null = null,
  onManifest?: (manifest: ArtManifest) => void,
  onProgress?: (fraction: number) => void,
  /**
   * Manifest enemy keys to load (enemyArtSet.ts), or null for every enemy. A function so the set
   * can be picked from the parsed manifest (enemyMap). Keys left out are neither fetched nor
   * uploaded; `LoadedArt.enemies` lists the loaded ones only.
   */
  enemyKeys: ((manifest: ArtManifest) => ReadonlySet<string>) | null = null,
  loadOpts: ArtLoadOptions = {},
): Promise<LoadedArt> {
  const raw = await tryJson(manifestUrl);
  if (!raw) throw new Error(`art manifest not found: ${manifestUrl}`);
  let manifest = parseManifest(raw);
  for (const [base, variant] of Object.entries(variants)) manifest = withArtVariant(manifest, base, variant);
  bootPhase('manifest');
  onManifest?.(manifest);
  const wantEnemies = enemyKeys?.(manifest) ?? null;
  const eagerAttacks = loadOpts.eagerEnemyAttackKeys?.(manifest) ?? null;
  const flyingOnly = loadOpts.flyingOnlyEnemyKeys?.(manifest) ?? null;
  const skipUnusedFronts = Boolean(loadOpts.skipUnusedEnemyFronts);
  const lazyTowerUpgrades = Boolean(loadOpts.lazyTowerUpgrades);
  const base = dirOf(manifestUrl);
  const notes: string[] = [];
  const present = new Set<string>();
  const mapFile = manifest.maps[mapKey];
  if (!mapFile) throw new Error(`map ${mapKey} is not in the art manifest`);

  const uiKeys = Object.keys(manifest.ui) as (keyof UiArt)[];
  const kitEntries = Object.entries(manifest.uiKit ?? {});
  const plotSpec = manifest.plot;
  const overlayKeys = mapOpts.overlayKeys ?? Object.keys(manifest.overlays).filter((key) => !key.endsWith('@3x'));
  // All jobs are registered synchronously below, before the first one can settle.
  let total = 0;
  let done = 0;
  const track = async <T>(job: Promise<T>): Promise<T> => {
    total++;
    const result = await job;
    onProgress?.(++done / total);
    return result;
  };
  const enemyOptsFor = (key: string): EnemyLoadOpts => ({
    skipUnusedFronts,
    loadAttack: flyingOnly?.has(key) ? false : (eagerAttacks ? eagerAttacks.has(key) : true),
  });
  const [mapRes, plotTex, uiTex, kitTex, towerList, enemyList, overlayTex, hero] = await Promise.all([
    track(loadMapVariant(manifest, base, mapKey, mapOpts)),
    track(plotSpec ? tryTexture(base + plotSpec.file, true) : Promise.resolve(null)),
    Promise.all(uiKeys.map((k) => track(tryTexture(base + manifest.ui[k])))),
    Promise.all(kitEntries.map(([, f]) => track(tryTexture(base + f, true)))),
    Promise.all(
      Object.entries(manifest.towers).map(
        async ([type, spec]) => [type, await track(loadTower(base, spec as TowerArt, present, lazyTowerUpgrades))] as const,
      ),
    ),
    Promise.all(
      Object.entries(manifest.enemies).filter(([key]) => !wantEnemies || wantEnemies.has(key)).map(
        async ([key, spec]) => [key, await track(loadEnemy(base, key, spec, notes, present, enemyOptsFor(key)))] as const,
      ),
    ),
    // Gate front layers are drawn smaller than their file on phones: mipmapped.
    Promise.all(overlayKeys.map((k) => track(tryTexture(base + manifest.overlays[k], true)))),
    track(heroId ? loadHeroArt(manifest, base, heroId, present, notes) : Promise.resolve(null)),
  ]);
  bootPhase('load-textures-and-sheets');
  if (!mapRes) {
    const why = [...loadErrors].filter(([u]) => u.includes(mapKey)).map(([u, e]) => `${u.split('/').pop()} → ${e}`).join(' ; ');
    throw new Error(`map image failed to load: ${mapFile}${why ? ` (${why})` : ''}`);
  }
  const map = mapRes.texture;
  present.add(manifest.maps[mapRes.key]);
  const overlays: Record<string, Texture> = {};
  overlayKeys.forEach((k, i) => {
    const t = overlayTex[i];
    if (t) {
      overlays[k] = t;
      present.add(manifest.overlays[k]);
    } else notes.push(`overlay ${k}: ${manifest.overlays[k]} missing`);
  });
  if (plotSpec && plotTex) present.add(plotSpec.file);
  else if (plotSpec) notes.push(`plot sprite ${plotSpec.file} missing → plots not drawn`);
  const plot: PlotArtRuntime | null = plotSpec && plotTex ? { texture: plotTex, ring: plotSpec.ring } : null;
  const ui = Object.fromEntries(uiKeys.map((k, i) => [k, uiTex[i] ?? Texture.WHITE])) as Record<keyof UiArt, Texture>;
  const uiKit: Record<string, Texture> = {};
  kitEntries.forEach(([k, f], i) => {
    const t = kitTex[i];
    if (t) {
      uiKit[k] = t;
      present.add(f);
    } else notes.push(`ui kit ${k}: ${f} missing → core ui art`);
  });
  const has = (p: string): boolean => present.has(p);

  // A subset run: an enemy whose own art is not there yet draws its manifest fallback chain
  // (below), so the chain's keys are loaded too (rare: every enemy has its art today).
  const enemyEntries: (readonly [string, EnemyArtRuntime])[] = [...enemyList];
  if (wantEnemies) {
    const loadedKeys = new Set(enemyList.map(([k]) => k));
    const extra = new Set<string>();
    for (const [key, rt] of enemyList) {
      if (enemyHasArt(rt.spec, has)) continue;
      for (const k of resolveEnemyArt(manifest, key, has).chain) if (!loadedKeys.has(k)) extra.add(k);
    }
    for (const key of extra) {
      const spec = manifest.enemies[key];
      if (spec) enemyEntries.push([key, await loadEnemy(base, key, spec, notes, present)] as const);
    }
  }

  // Enemies whose art has not landed yet draw a tinted raider / brute / kite (manifest fallback).
  const ownEnemies = Object.fromEntries(enemyEntries) as Record<string, EnemyArtRuntime>;
  const enemies: Record<string, EnemyArtRuntime> = {};
  for (const [key, rt] of Object.entries(ownEnemies)) {
    if (enemyHasArt(rt.spec, has)) {
      enemies[key] = rt;
      continue;
    }
    const res = resolveEnemyArt(manifest, key, has);
    const target = ownEnemies[res.key];
    if (!res.own && target) {
      enemies[key] = { ...target, key, tintMul: res.tint, scaleMul: res.scale, fallbackOf: res.key };
      notes.push(`enemy ${key}: art pending → tinted ${res.key}`);
    } else {
      enemies[key] = rt;
      notes.push(`enemy ${key}: ${rt.spec.file} missing`);
    }
  }

  // Towers with no tier file yet draw a tinted similar tower.
  const ownTowers = Object.fromEntries(towerList) as Record<string, TowerArtRuntime & { hasArt: boolean }>;
  const towers: Partial<Record<TowerType, TowerArtRuntime>> = {};
  for (const [type, rt] of Object.entries(ownTowers)) {
    let out: TowerArtRuntime = rt;
    if (!rt.hasArt) {
      const res = resolveTowerTiers(manifest, type, has);
      const src = ownTowers[res.source];
      if (!res.own && src) {
        out = {
          spec: rt.spec,
          tiers: src.tiers,
          tierFiles: res.tierFiles,
          tint: mulTint(src.tint, res.tint),
          fallbackOf: res.source,
          rings: src.rings,
          attack: [null, null, null],
          idle: [null, null, null],
          turrets: [null, null, null],
        };
        notes.push(`tower ${type}: art pending → tinted ${res.source}`);
      } else {
        notes.push(`tower ${type}: art missing`);
      }
    } else if (!lazyTowerUpgrades) {
      rt.tierFiles.forEach((f, i) => {
        if (i > 0 && f !== rt.spec.tiers[i]) notes.push(`tower ${type}: T${i + 1} art pending → ${f ?? 'none'}`);
      });
    }
    towers[type as TowerType] = out;
  }
  // Release pixel-probe scratch buffer once art loading finishes.
  if (sharedProbeCanvas) {
    sharedProbeCanvas.width = 1;
    sharedProbeCanvas.height = 1;
  }
  return { manifest, map: { key: mapRes.key, texture: map, overlays }, plot, ui, uiKit, towers, enemies, notes, present, baseUrl: base, hero };
}

/**
 * Collects every unique `TextureSource` referenced by `LoadedArt` (map, overlays, plot, UI kit,
 * all tower tiers/sheets/turrets, and all enemy walk/attack sheets) for ahead-of-wave GPU upload.
 */
export function collectArtTextureSources(
  art: LoadedArt, enemyKeys: Iterable<string> = [], combatTextures: readonly Texture[] = [],
): TextureSource[] {
  const seen = new Set<TextureSource>();
  const add = (tex: Texture | null | undefined): void => {
    if (!tex || tex === Texture.EMPTY) return;
    seen.add(tex.source);
  };
  const addList = (list: readonly (Texture | null | undefined)[] | undefined): void => {
    if (!list) return;
    for (let i = 0; i < list.length; i++) add(list[i]);
  };
  const addEnemyCore = (en: EnemyArtRuntime): void => {
    if (en.sheet) for (const seq of en.sheet.seqs) addList(seq);
    add(en.base);
    addList(en.frames);
    add(en.back);
    add(en.mound);
    addList(en.death?.frames);
  };
  const addEnemyAttack = (en: EnemyArtRuntime): void => {
    addList(en.attack?.frames);
  };
  // Upload walk + death sheets of early-wave enemies first (every wave draws them right away);
  // melee attack sheets warm right after T1 towers so they never delay early death clips.
  for (const key of enemyKeys) if (art.enemies[key]) addEnemyCore(art.enemies[key]);
  // Cover every build choice at tier I before warming upgrades.
  for (let tier = 0; tier < 3; tier++) {
    for (const tw of Object.values(art.towers)) {
      if (!tw) continue;
      add(tw.tiers[tier]);
      addList(tw.attack[tier]?.frames);
      addList(tw.idle[tier]?.frames);
      const turret = tw.turrets?.[tier];
      add(turret?.body);
      addList(turret?.frames);
    }
  }
  addList(combatTextures);
  for (const key of enemyKeys) if (art.enemies[key]) addEnemyAttack(art.enemies[key]);
  for (const en of Object.values(art.enemies)) {
    addEnemyCore(en);
    addEnemyAttack(en);
  }
  add(art.map.texture);
  add(art.plot?.texture);
  for (const t of Object.values(art.map.overlays)) add(t);
  for (const t of Object.values(art.ui)) add(t);
  if (art.uiKit) for (const t of Object.values(art.uiKit)) add(t);
  const h = art.hero;
  if (h) for (const sq of [h.idle, h.down, h.up, h.side, h.attack, h.death]) addList(sq?.frames);
  return [...seen];
}
