import { WAVE_COUNTERS } from '../../src/i18n/waveCounters.ts';
import { checkBundle } from '../checkBundle.mjs';
import { Buffer } from 'node:buffer';
import { narrowEffects } from './effects.mjs';
import { probe } from './parity.ts';
import { build } from 'esbuild';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { basename, dirname, relative, resolve } from 'node:path';
import process from 'node:process';
import { log } from 'node:console';
import assert from 'node:assert/strict';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { ENEMY_DEFS, ELITE_MODIFIERS } from '../../src/data/enemies.ts';
import { ENEMY_MELEE, SOLDIER_FORMATION, SOLDIER_RULES } from '../../src/data/soldiers.ts';
import { TOWER_DEFS, specializationsFor } from '../../src/data/towers.ts';
import { HERO_DEFS } from '../../src/data/heroes.ts';
import { NO_ENDLESS_MUTATORS } from '../../src/data/endlessMutators.ts';
import { EN } from '../../src/i18n/en.ts';
import { TR } from '../../src/i18n/tr.ts';
import { DATA_TR } from '../../src/i18n/dataTr.ts';
import { HEROES_TR, HERO_ROLE_EN } from '../../src/i18n/heroesTr.ts';
import { DEMO_IDS } from '../../src/challenge/ids.ts';

const ids = [...DEMO_IDS];
assert.deepEqual(
  LEVELS_2D.slice(0, 10).map((l) => l.id),
  ids,
);
const levels = LEVELS_2D.slice(0, 10).map((level) => ({
  ...level,
  scriptedBuildOrder: undefined,
  weakBuildOrder: undefined,
}));
const towers = ['archer', 'cannon', 'tesla', 'frost', 'mortar', 'ballista', 'beacon', 'barracks'];
const enemies = new Set(levels.flatMap((l) => l.waves.flatMap((w) => w.groups.map((g) => g.enemyType))));
if (enemies.has('splitter') || enemies.has('boss')) enemies.add('runner');
assert.deepEqual(enemies, new Set(['grunt', 'runner', 'brute', 'flyer', 'healer', 'boss', 'splitter']));
const specs = Object.fromEntries(towers.map((type) => [type, specializationsFor(type)]));
const select = (obj, predicate) => Object.fromEntries(Object.entries(obj).filter(([key]) => predicate(key)));
const allowed = (obj, keys) => select(obj, (key) => keys.includes(key));
const files = new Set();
const json = JSON.stringify;
const exportsOf = (records) =>
  Object.entries(records)
    .map(([k, v]) => 'export const ' + k + '=' + json(v) + ';')
    .join('\n');
const read = (path) => readFileSync(path, 'utf8');
const art = JSON.parse(read('public/art2d/manifest.json'));
const mapKeys = levels.map((l) => l.layout2d.image);
art.maps = select(art.maps, (k) => mapKeys.includes(k.split('@')[0]));
art.overlays = select(art.overlays, (k) => mapKeys.some((m) => k.startsWith(m + '-')));
art.uiKit = select(art.uiKit, (k) => !k.startsWith('island-'));
art.paintedUi = allowed(art.paintedUi, ['title', ...ids.map((id) => 'island-' + id)]);
art.towers = allowed(art.towers, towers);
art.towerSpecializations = allowed(
  art.towerSpecializations,
  Object.values(specs)
    .flat()
    .map((s) => s.id),
);
art.buildRing = art.buildRing.filter((t) => towers.includes(t));
art.enemyMap = select(art.enemyMap, (k) => k.startsWith('*') || enemies.has(k));
art.enemies = allowed(art.enemies, ['soldier', ...Object.values(art.enemyMap).map((v) => v.art ?? v)]);
art.heroes = { wren: art.heroes.wren };
const root = resolve('public/art2d');
function include(path) {
  const src = resolve(root, path);
  assert.ok(src.startsWith(root + '/') && existsSync(src), 'Missing allowed asset ' + path);
  if (files.has(src)) return;
  files.add(src);
  if (src.endsWith('.json')) {
    const meta = JSON.parse(read(src));
    delete meta.source;
    collect(meta, dirname(src));
    const sheet = src.replace(/\.json$/, '.webp');
    if (existsSync(sheet)) include(sheet);
  }
}
function collect(value, dir = root) {
  if (typeof value === 'string' && /\.(webp|png|jpg|json|mp3|ogg|webm|mp4)$/i.test(value)) {
    const local = resolve(dir, value);
    include(existsSync(local) ? local : value);
  } else if (value && typeof value === 'object') Object.values(value).forEach((v) => collect(v, dir));
}
collect(art);
for (const path of [
  'market/skyCrystal-large.webp',
  'ui/icon-play.webp',
  'ui/icon-map.webp',
  'ui/sea@0.5x.webp',
  'ui/ship.webp',
  'ui/pip-empty.webp',
  'ui/pip-filled.webp',
])
  include(path);
const tables = {};
for (const [name, dir] of Object.entries({
  AMBIENT_FX_TABLE: 'ambientFx',
  MAP_ANIM_TABLE: 'mapAnim',
  MAP_LIFE_TABLE: 'mapLife',
})) {
  const data = {};
  for (const id of ids) {
    const src = 'src/data/' + dir + '/' + id + '.json';
    if (existsSync(src)) data[id] = JSON.parse(read(src));
  }
  collect(data);
  tables[name] = data;
}
const tableCode = Object.entries(tables)
  .map(([name, data]) => 'export const ' + name + '=table(' + json(data) + ');')
  .join('\n');
const late = /\bi(?:[1-4]\d|5[0-4])\b|sunspire|glacier_warden|eclipse_sovereign|dune_wyrm|sunlens/i;
const messages = (obj) =>
  select(
    obj,
    (k) =>
      /^(rotate|codex\.tier|stat|hud|battle|tower|ab|hero|ring|spec|wave|end|defeat|game|hint|toast|key|common|speed|star|diff|pause|tip|action|controls|target|result|quality|enemy|ability|build|replay|menu|item|settings|help|confirm|alert|boss|toast|number|difficulty)\./.test(
        k,
      ) && !late.test(k + ' ' + obj[k]),
  );
const heroKeys = ['wren'];
const hidden = new Set([...Object.keys(ENEMY_DEFS).filter((id) => !enemies.has(id)), 'sunlens']);
const stubs = {
  // Demo uses only the opening plot fade. The full battle's decorative
  // sprites use Vite-only new URL() paths and are never mounted in demo.
  'render2d/openingScenery.ts': 'export const isOpeningIsland=id=>' + json(ids) + '.includes(id);',
  'render2d/sunBeamLayer.ts': 'export class SunBeamLayer {clear(){} sync(){} stats(){return {}}}',
  'render2d/fx/wyrmGuard.ts': 'export class WyrmMark {reset(){}}',
  'data/levels/index.ts':
    "export {parseLevelGrid,groundLaneCount} from './types.ts'; export const LEVELS=[];",
  'data/levels2d/index.ts':
    exportsOf({ LEVELS_2D: levels }) +
    'export const LEVEL_L1C=LEVELS_2D[0]; export const getLevelById=id=>LEVELS_2D.find(l=>l.id===id)??null;',
  'data/chapters.ts': exportsOf({ CAMPAIGN_ORDER: ids, CHAPTERS: [], PLAYABLE_ISLAND_IDS: ids }),
  'data/towerUnlock.ts':
    "export const towerUnlockedOn=t=>t!=='sunlens', towersIntroducedOn=()=>[], towerUnlockChapter=()=>null;",
  'data/enemies.ts': exportsOf({
    ENEMY_DEFS: allowed(ENEMY_DEFS, [...enemies]),
    ENEMY_TYPES: [...enemies],
    ELITE_MODIFIERS,
    CHAPTER_ENEMY_DEFS: {},
    CHAPTER_ENEMY_TYPES: [],
    CHAPTER4_ENEMY_TYPES: [],
    CHAPTER5_ENEMY_TYPES: [],
    CHAPTER6_ENEMY_TYPES: [],
  }),
  'data/soldiers.ts': exportsOf({
    ENEMY_MELEE: allowed(ENEMY_MELEE, [...enemies]),
    SOLDIER_RULES,
    SOLDIER_FORMATION,
  }),
  'data/endlessMutators.ts': exportsOf({ NO_ENDLESS_MUTATORS }),
  'render2d/islandTable.ts':
    'const table=data=>({get:id=>data[id],list:()=>Object.values(data)});' + tableCode,
  'platform/storage.ts':
    "export const isTouchDevice=()=>navigator.maxTouchPoints>0, loadSettings=()=>({masterVolume:0.65,muted:false,cameraShake:true,damageNumbers:true,quality:'auto',haptics:false});",
  'platform/haptics.ts': 'export const haptics={setEnabled(){},pulse(){}}, bindHaptics=()=>()=>{};',
  'platform/desktopShell.ts': 'export const isDesktopShell=()=>false;',
  'platform/platform.ts':
    'export const getPlatform=()=>({isSteam:false,isMobile:false,onPause:()=>()=>{},onResume:()=>()=>{}});',
  'platform/index.ts': "export {getPlatform} from './platform.ts';",
  'i18n/waveCounters.ts': exportsOf({ WAVE_COUNTERS: allowed(WAVE_COUNTERS, [...enemies]) }),
  'i18n/en.ts': exportsOf({ EN: messages(EN) }),
  'i18n/tr.ts': exportsOf({ TR: messages(TR) }),
  'i18n/dataTr.ts': exportsOf({
    DATA_TR: {
      islands: allowed(DATA_TR.islands, ids),
      towers: allowed(DATA_TR.towers, towers),
      enemies: allowed(DATA_TR.enemies, [...enemies]),
      specs: allowed(DATA_TR.specs, Object.keys(art.towerSpecializations)),
      abilities: allowed(
        DATA_TR.abilities,
        Object.values(specs).flatMap((list) => list.flatMap((s) => s.abilities.map((a) => a.id))),
      ),
      challenges: {},
      tags: {},
      upgrades: {},
      tiers: {},
      feats: {},
      branches: {},
      items: {},
    },
  }),
  'i18n/heroesTr.ts': exportsOf({
    HEROES_TR: allowed(HEROES_TR, heroKeys),
    HERO_ROLE_EN: allowed(HERO_ROLE_EN, heroKeys),
  }),
  'ui/content/codexData.ts': 'export const ENEMY_LORE={},TOWER_LORE={};',
  'data/workshop.ts': 'export const WORKSHOP_BRANCHES=[];',
  'data/challenges.ts': 'export const CHALLENGES={};',
  'sim/sunBeams.ts': 'export class SunBeamSystem {} export function releaseSunBeams(){}',
  'sim/sunspireFoes.ts':
    'export class SunspireFoes {linking=false;refreshLinks(){} clampMove(){} afterMove(){return false}}',
};
function substitute(source, pattern, value) {
  const next = source.replace(pattern, value);
  assert.notEqual(source, next, 'Demo content boundary changed ' + pattern);
  return next;
}
const plugin = {
  name: 'demo-content',
  setup(b) {
    b.onLoad({ filter: /paintedUi\.css$/ }, () => ({ contents: '', loader: 'css' }));
    b.onLoad({ filter: /\/src\/.*\.ts$/ }, ({ path }) => {
      const key = relative(resolve('src'), path);
      if (Object.hasOwn(stubs, key)) return { contents: stubs[key], loader: 'ts' };
      let s = read(path).replace(/\bENEMY_DEFS\.(\w+)\./g, (match, type) =>
        enemies.has(type) ? match : 'ENEMY_DEFS.' + type + '?.',
      );
      if (key === 'render2d/enemyArtSet.ts') {
        s = substitute(
          s,
          /export const ENEMY_SPAWNS[^=]*= \{[\s\S]*?\n\};/,
          "export const ENEMY_SPAWNS={boss:['runner'],splitter:['runner']};",
        );
      }
      if (key === 'render2d/specialFx.ts' || key === 'render2d/enemySpecials.ts') {
        s = narrowEffects(key, s, hidden);
      }
      if (key === 'data/towers.ts') {
        s = substitute(
          s,
          /export const ALL_TOWER_TYPES[^=]*=\s*\[[^\]]*\]/,
          'export const ALL_TOWER_TYPES=' + json(towers),
        );
        s = substitute(
          s,
          /export const TOWER_DEFS[^=]*= \{[\s\S]+?\n\};/,
          'export const TOWER_DEFS=' + json(allowed(TOWER_DEFS, towers)) + ';',
        );
        s = substitute(
          s,
          /const SPECIALIZATIONS = \{[\s\S]*?\n\}[^;]*;/,
          'const SPECIALIZATIONS=' + json(specs) + ';',
        );
      }
      if (key === 'data/heroes.ts') {
        s = substitute(s, /export const HERO_IDS[^=]*= \[[^\]]*\]/, "export const HERO_IDS=['wren']");
        s = substitute(
          s,
          /export const HERO_DEFS[^=]*= \{[\s\S]*?\n\};/,
          'export const HERO_DEFS=' + json({ wren: HERO_DEFS.wren }) + ';',
        );
      }
      if (key === 'render2d/starHonors.ts')
        s = s.replace(/i[1-5]\d: \[[^\]]+\],?/g, '').replace("id === 'i22' || id === 'i54'", 'false');
      if (key === 'data/difficulty.ts') s = substitute(s,
        /const formations = [\s\S]*?(?=export function isDifficultyId)/,
        'export const withCampaignTuning = base => base; export const campaignLevel = level => level;\n');
      if (key === 'sim/waveSystem.ts') {
        s = substitute(
          s,
          /export const ENDLESS_SPOTLIGHTS[\s\S]*?(?=function buildWaveQueueFromDef)/,
          "export function buildEndlessWaveDef(){throw Error('Unsupported wave')} export function endlessMutatorEffectsAt(){return NO_ENDLESS_MUTATORS}\n",
        );
      }
      return { contents: s, loader: 'ts' };
    });
  },
};
// Compile a headless twin with the same content boundary. Compare terminal state
// against the unrestricted engine on each allowed island before emitting assets.
const twin = await build({
  entryPoints: ['scripts/demo/parity.ts'],
  platform: 'node',
  format: 'esm',
  plugins: [plugin],
  bundle: true,
  write: false,
});
const narrowed = await import(
  'data:text/javascript;base64,' + Buffer.from(twin.outputFiles[0].contents).toString('base64')
);
const baseline = probe();
assert.deepEqual(narrowed.probe(), baseline, 'Demo gameplay drift');
// A comparison of two current engines alone cannot catch simultaneous drift.
assert.deepEqual(baseline.map(r => r.stateHash), [
  '5d9ba29f56337eef', '6f5507c4558b7b33', '5b6692d8eccd3a69', '768496d3e4038ccc', 'c3c6fd3d9a2f6f77',
  '6a4a53cb784fd192', '3c34c77218478343', '79dfe81dc4053c2b', 'aa298a8d012611ea', 'b4b79d9e274e15c4',
], 'Demo-4 baseline changed since the global tower pass');
log('10/10 demo hashes match');
const out = process.argv.includes('--preview') ? 'dist' : 'dist-demo';
const stage = mkdtempSync(resolve('.demo-stage-'));
const result = await build({
  entryPoints: ['demo/main.ts'],
  outdir: stage,
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  external: ['/art2d/*', '/fonts/*'],
  minify: true,
  sourcemap: false,
  metafile: true,
  plugins: [plugin],
  define: { __STORY_FULL__: 'false' },
  loader: { '.woff2': 'file', '.woff': 'file' },
});
const css = read(stage + '/main.css');
for (const [, path] of css.matchAll(/url\(["']?\/art2d\/([^)"']+)/g)) include(path);
// Real late-game effects cannot be reachable through the shared renderer.
for (const [input, entry] of Object.entries(result.metafile.inputs)) {
  if (/\/(sunBeamLayer|wyrmGuard|sunBeams|sunspireFoes)\.ts$/.test(input))
    assert.ok(entry.bytes < 200, 'Unexpected late effect module ' + input);
}
const modules = Object.keys(result.metafile.inputs).filter((k) => k.startsWith('src/'));
const forbidden = modules.filter((p) =>
  /levels2?d?\/(?:i\d|level\d|chapter|campaign)|\/story\/|\/expedition\.|\/daily\.|\/progression\.|\/voyage|\/ending/i.test(
    p,
  ),
);
assert.deepEqual(forbidden, [], 'Unexpected demo modules ' + forbidden.join(','));
mkdirSync(stage + '/fonts');
for (const weight of [400, 500, 600, 700]) {
  const file = '/fonts/fredoka-tr-' + weight + '.otf';
  copyFileSync('public' + file, stage + file);
}
mkdirSync(stage + '/art2d');
writeFileSync(stage + '/art2d/manifest.json', json(art));
for (const f of files) {
  const target = resolve(stage, 'art2d', relative(root, f));
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(f, target);
}
const connected =
  process.argv.includes('--local-api') ||
  Boolean(process.env.SKYHOLD_DATABASE_URL && process.env.SKYHOLD_SECRET);
const html = read('demo/index.html').replace('<html ', connected ? '<html data-service ' : '<html ');
for (const page of ['index', '2d']) writeFileSync(stage + '/' + page + '.html', html);
copyFileSync('demo/counts.js', stage + '/counts.js');
if (process.argv.includes('--preview')) {
  const { renderSamples } = await import('../server/samples.mjs');
  await renderSamples(stage, 'https://skyhold-isles-rescue-stage.vercel.app');
}
const paths = readdirSync(stage, { recursive: true }).filter((p) => typeof p === 'string');
const leak =
  /(?:^|[^a-zA-Z0-9])i(?:[1-4][0-9]|5[0-4])(?:[^a-zA-Z0-9]|$)|(?:map-|island-)i[1-5]\d|Dune Wyrm|Eclipse Sovereign|Glacier Warden|Uzun Sefer|Long Voyage/;
for (const path of paths) {
  assert.ok(!leak.test(path) && !path.endsWith('.map'), 'Prohibited file ' + path);
  if (/\.(js|html|css|json)$/.test(path)) {
    const source = read(stage + '/' + path);
    // Pixi shader descriptors use i32 for signed integers.
    const found = leak.exec(path === 'main.js' ? source.replace(/\bi32\b/g, 'int') : source);
    if (found)
      throw Error(path + ' contains prohibited content ' + source.slice(found.index - 25, found.index + 45));
  }
}
checkBundle(stage, 'demo', [...files].map(file => 'art2d/' + relative(root, file)));
mkdirSync('qa-out', { recursive: true });
writeFileSync('qa-out/demo-build.json', json({ ids, modules, paths, enemies: [...enemies] }));
// Never overlay a previous full build or ship stale chunks.
const prior = stage + '-previous';
if (existsSync(out)) {
  assert.ok(
    existsSync(out + '/main.js') && existsSync(out + '/2d.html'),
    'Expected an empty or demo output directory',
  );
  renameSync(out, prior);
}
renameSync(stage, out);
if (existsSync(prior)) rmSync(prior, { recursive: true });
log('Demo', ids, files.size, 'approved assets', modules.length, 'modules', basename(out));
