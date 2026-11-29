/**
 * Data / art consistency audit (report only).
 *
 *   node --import tsx scripts/audit/dataArtAudit.ts
 *
 * - every 2D island wave names a known foe, a valid lane, sane counts; every chapter slot is in the pool;
 * - every foe a run can show (waves + ENEMY_SPAWNS closure) has its OWN art (not the '*' stand-in);
 * - every file path in public/art2d/manifest.json (recursively) exists, and every sheet / turret JSON's
 *   image (and body) exists next to it;
 * - literal `/art2d/…` URLs in src/render2d, painted icons, item icons exist;
 * - towers / specializations / abilities / heroes / items / soldiers have text (EN + TR), a price and art;
 * - codex lore covers every foe / tower; desktop/achievements.json matches the catalog.
 *
 * Prints findings; exit 1 when any.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { EnemyType, TowerType } from '../../src/core/types.ts';
import { ENEMY_DEFS, ENEMY_TYPES } from '../../src/data/enemies.ts';
import { ENEMY_MELEE } from '../../src/data/soldiers.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { groundLaneCount } from '../../src/data/levels/types.ts';
import { CAMPAIGN_ORDER, CHAPTERS, PLAYABLE_ISLAND_IDS, PROLOGUE } from '../../src/data/chapters.ts';
import { ALL_TOWER_TYPES, TOWER_DEFS, getTowerTierStats, specializationsFor } from '../../src/data/towers.ts';
import { HERO_DEFS, HERO_IDS } from '../../src/data/heroes.ts';
import { ITEMS, ITEM_IDS } from '../../src/data/market.ts';
import { ABILITY_IDS } from '../../src/data/abilities.ts';
import { DATA_TR } from '../../src/i18n/dataTr.ts';
import { HEROES_TR } from '../../src/i18n/heroesTr.ts';
import { EN } from '../../src/i18n/en.ts';
import { ENEMY_LORE, TOWER_LORE } from '../../src/ui/content/codexData.ts';
import { ENEMY_SPAWNS, runEnemyTypes } from '../../src/render2d/enemyArtSet.ts';
import { enemyArtFor, parseManifest } from '../../src/render2d/manifest.ts';
import { exportAchievementManifest } from '../../src/platform/achievements.ts';

const ROOT = join(import.meta.dirname, '../..');
const ART = join(ROOT, 'public/art2d');
const findings: string[] = [];
const note = (s: string): void => {
  findings.push(s);
};
const RAW = JSON.parse(readFileSync(join(ART, 'manifest.json'), 'utf8')) as Record<string, unknown>;
const M = parseManifest(RAW);

// --- 1. islands and waves ---------------------------------------------------------------------
const ids2d = new Set(LEVELS_2D.map((l) => l.id));
for (const id of CAMPAIGN_ORDER) if (!ids2d.has(id)) note(`[chapters] campaign slot ${id} has no island in LEVELS_2D (silently skipped by orderByChapters)`);
for (const id of PLAYABLE_ISLAND_IDS) if (!ids2d.has(id)) note(`[chapters] playable island ${id} is not in LEVELS_2D`);
for (const l of LEVELS_2D) if (!CAMPAIGN_ORDER.includes(l.id)) note(`[chapters] ${l.id} is in LEVELS_2D but in no chapter`);
for (const c of [PROLOGUE, ...CHAPTERS]) {
  if (!(c.nameKey in EN)) note(`[chapters] ${c.id} nameKey ${c.nameKey} missing`);
  if (!(c.blurbKey in EN)) note(`[chapters] ${c.id} blurbKey ${c.blurbKey} missing`);
}
const dupIds = LEVELS_2D.map((l) => l.id).filter((id, i, a) => a.indexOf(id) !== i);
if (dupIds.length) note(`[levels] duplicate island ids ${dupIds.join(', ')}`);

for (const l of LEVELS_2D) {
  const lanes = groundLaneCount(l);
  if (l.waves.length === 0) note(`[levels] ${l.id} has no waves`);
  l.waves.forEach((w, wi) => {
    if (w.groups.length === 0) note(`[levels] ${l.id} wave ${wi + 1} has no groups`);
    for (const g of w.groups) {
      const where = `${l.id} wave ${wi + 1} ${g.enemyType}`;
      if (!Object.hasOwn(ENEMY_DEFS, g.enemyType)) note(`[levels] ${where}: unknown enemy type`);
      if (!Object.hasOwn(ENEMY_MELEE, g.enemyType)) note(`[levels] ${where}: no ENEMY_MELEE profile`);
      if (!(g.count > 0) || !Number.isInteger(g.count)) note(`[levels] ${where}: count ${g.count}`);
      if (!(g.spawnInterval > 0)) note(`[levels] ${where}: spawnInterval ${g.spawnInterval}`);
      if (!(g.startDelay >= 0)) note(`[levels] ${where}: startDelay ${g.startDelay}`);
      if (g.lane !== undefined && (g.lane < 0 || g.lane >= lanes || !Number.isInteger(g.lane))) note(`[levels] ${where}: lane ${g.lane} but island has ${lanes} ground lane(s)`);
    }
  });
}

// --- 2. foe art (own sheet, not the stand-in) -------------------------------------------------
const standIn = M.enemyMap['*']?.art;
const ownArt = (t: EnemyType): string | null => {
  const e = enemyArtFor(M, t, ENEMY_DEFS[t]?.flying ?? false);
  const own = M.enemyMap[t] !== undefined;
  return own && M.enemies[e.art] ? e.art : null;
};
for (const t of ENEMY_TYPES) if (!ownArt(t)) note(`[art] foe ${t} has no own enemyMap entry (drawn as stand-in ${standIn})`);
for (const [parent, kids] of Object.entries(ENEMY_SPAWNS)) for (const k of kids ?? []) if (!Object.hasOwn(ENEMY_DEFS, k)) note(`[spawns] ${parent} spawns unknown ${k}`);
for (const l of LEVELS_2D) for (const t of runEnemyTypes(l)) if (!ownArt(t)) note(`[art] ${l.id}: ${t} can appear but has no own art`);
for (const k of Object.keys(M.enemyMap)) if (!k.startsWith('*') && !Object.hasOwn(ENEMY_DEFS, k)) note(`[art] enemyMap.${k} names no foe type (stale)`);

// --- 3. every path in the manifest exists --------------------------------------------------------
const FILE_RE = /\.(webp|png|jpg|jpeg|json|avif)$/i;
let pathCount = 0;
function walkManifest(v: unknown, at: string): void {
  if (typeof v === 'string') {
    if (!FILE_RE.test(v)) return;
    pathCount++;
    const p = join(ART, v);
    if (!existsSync(p)) {
      note(`[manifest] ${at} → ${v} does not exist under public/art2d`);
      return;
    }
    if (v.endsWith('.json')) {
      const j = JSON.parse(readFileSync(p, 'utf8')) as Record<string, unknown>;
      const imgs: string[] = [];
      if (typeof j.image === 'string') imgs.push(j.image);
      else if (typeof j.frameW === 'number') imgs.push(v.slice(v.lastIndexOf('/') + 1).replace(/\.json$/, '.png'));
      const meta = j.meta as { image?: unknown } | undefined;
      if (meta && typeof meta.image === 'string') imgs.push(meta.image);
      if (typeof j.body === 'string') imgs.push(j.body);
      for (const img of imgs) if (!existsSync(join(dirname(p), img))) note(`[manifest] ${at} → ${v}: image ${img} missing next to it`);
    }
    return;
  }
  if (Array.isArray(v)) v.forEach((x, i) => walkManifest(x, `${at}[${i}]`));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walkManifest(x, at ? `${at}.${k}` : k);
}
walkManifest(RAW, '');

// --- 4. literal art URLs in the 2D code ------------------------------------------------------------
function walkTs(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walkTs(p, out);
    else if (p.endsWith('.ts')) out.push(p);
  }
  return out;
}
const pub = (url: string): string => join(ROOT, 'public', url.replace(/^\//, ''));
for (const file of walkTs(join(ROOT, 'src/render2d'))) {
  const text = readFileSync(file, 'utf8');
  const rel = relative(ROOT, file);
  for (const m of text.matchAll(/['"`](\/art2d\/[^'"`$]+\.(?:webp|png|json))['"`]/g)) {
    const line = text.slice(0, m.index).split('\n').length;
    if (!existsSync(pub(m[1]))) note(`[url] ${rel}:${line} ${m[1]} does not exist`);
  }
  for (const m of text.matchAll(/\b(painted|sealArt)\('([\w-]+)'\)/g)) {
    const url = m[1] === 'painted' ? `/art2d/ui/icon-${m[2]}.webp` : `/art2d/ui/seal-${m[2]}.webp`;
    const line = text.slice(0, m.index).split('\n').length;
    if (!existsSync(pub(url))) note(`[url] ${rel}:${line} ${url} does not exist`);
  }
}
for (const id of ITEM_IDS) for (const d of [1, 2]) if (!existsSync(pub(`/art2d/items/${id}@${d}x.webp`))) note(`[item] ${id}: icon /art2d/items/${id}@${d}x.webp missing`);

// --- 5. towers, specializations, abilities ------------------------------------------------------
const buildRing = (RAW.buildRing as string[] | undefined) ?? [];
for (const type of ALL_TOWER_TYPES) {
  const d = TOWER_DEFS[type];
  if (!d.name || !d.shortDesc) note(`[tower] ${type}: no EN name / shortDesc`);
  if (!DATA_TR.towers[type]) note(`[tower] ${type}: no TR text`);
  if (!TOWER_LORE[type]) note(`[tower] ${type}: no codex lore`);
  if (!M.towers[type]) note(`[tower] ${type}: no manifest tower art`);
  if (!buildRing.includes(type)) note(`[tower] ${type}: not in manifest.buildRing`);
  for (const tier of [1, 2, 3] as const) {
    const s = getTowerTierStats(type, tier);
    if (!(s.upgradeCost > 0)) note(`[tower] ${type} tier ${tier}: price ${s.upgradeCost}`);
  }
  for (const b of specializationsFor(type as TowerType)) {
    if (!(b.cost > 0)) note(`[spec] ${b.id}: price ${b.cost}`);
    if (!b.name || !b.description) note(`[spec] ${b.id}: no EN text`);
    if (!DATA_TR.specs[b.id]) note(`[spec] ${b.id}: no TR text`);
    const art = (RAW.towerSpecializations as Record<string, { portrait?: string }> | undefined)?.[b.id];
    if (!art?.portrait) note(`[spec] ${b.id}: no portrait in manifest.towerSpecializations`);
    for (const a of b.abilities) {
      if (!a.name || !a.description) note(`[ability] ${a.id}: no EN text`);
      if (!DATA_TR.abilities[a.id]) note(`[ability] ${a.id}: no TR text`);
    }
  }
}
const rawSpecs = (RAW.towerSpecializations ?? {}) as Record<string, unknown>;
const specIds = new Set(ALL_TOWER_TYPES.flatMap((t) => specializationsFor(t).map((b) => b.id)));
for (const k of Object.keys(rawSpecs)) if (!specIds.has(k)) note(`[spec] manifest.towerSpecializations.${k} is stale`);
for (const id of ABILITY_IDS) {
  if (!(RAW.abilities as Record<string, unknown>)[id]) note(`[ability] global ability ${id}: no manifest art`);
}

// --- 6. heroes ----------------------------------------------------------------------------------
const rawHeroes = (RAW.heroes ?? {}) as Record<string, { portrait?: string; select?: string; skills?: Record<string, string>; branches?: Record<string, string> }>;
for (const id of HERO_IDS) {
  const d = HERO_DEFS[id];
  const a = rawHeroes[id];
  if (!HEROES_TR[id]) note(`[hero] ${id}: no TR text`);
  if (!a) {
    note(`[hero] ${id}: no manifest art`);
    continue;
  }
  if (!a.portrait || !a.select) note(`[hero] ${id}: no portrait / select art`);
  const skillKeys = [d.passive.kind, ...d.actives.map((x) => x.kind)];
  for (const k of skillKeys) if (!a.skills?.[k]) note(`[hero] ${id}: no skill icon for ${k} (manifest has ${Object.keys(a.skills ?? {}).join(', ')})`);
}

// --- 7. market items ------------------------------------------------------------------------------
for (const id of ITEM_IDS) {
  const it = ITEMS[id] as { price?: number; cost?: number };
  const price = it.price ?? it.cost;
  if (!(typeof price === 'number' && price > 0)) note(`[item] ${id}: no positive price (${JSON.stringify(it).slice(0, 80)})`);
}

// --- 8. codex -----------------------------------------------------------------------------------
for (const t of ENEMY_TYPES) if (!ENEMY_LORE[t]) note(`[codex] foe ${t}: no ENEMY_LORE`);
for (const t of Object.keys(ENEMY_DEFS)) if (!(ENEMY_TYPES as readonly string[]).includes(t)) note(`[codex] ENEMY_DEFS.${t} missing from ENEMY_TYPES (codex / art tests skip it)`);

// --- 9. achievements --------------------------------------------------------------------------------
const shipped = JSON.parse(readFileSync(join(ROOT, 'desktop/achievements.json'), 'utf8')) as { id: string; name: string; description: string }[];
const catalog = exportAchievementManifest();
if (JSON.stringify(shipped) !== JSON.stringify(catalog)) {
  const a = new Map(shipped.map((x) => [x.id, x]));
  const b = new Map(catalog.map((x) => [x.id, x]));
  for (const [id] of b) if (!a.has(id)) note(`[achievements] ${id} in the catalog, not in desktop/achievements.json`);
  for (const [id] of a) if (!b.has(id)) note(`[achievements] ${id} in desktop/achievements.json, not in the catalog`);
  for (const [id, x] of b) {
    const y = a.get(id);
    if (y && (y.name !== x.name || y.description !== x.description)) note(`[achievements] ${id} text differs: json "${y.name}: ${y.description}" vs catalog "${x.name}: ${x.description}"`);
  }
}
const dupAch = catalog.map((x) => x.id).filter((id, i, arr) => arr.indexOf(id) !== i);
if (dupAch.length) note(`[achievements] duplicate ids ${dupAch.join(', ')}`);
for (const x of catalog) if (!/^[A-Z0-9_]+$/.test(x.id) || x.id.length > 64) note(`[achievements] id ${x.id} is not a Steam-safe API name`);

console.log(`checked ${LEVELS_2D.length} islands, ${pathCount} manifest file paths, ${catalog.length} achievements`);
for (const f of findings) console.log(f);
console.log(findings.length === 0 ? 'data/art audit: clean' : `data/art audit: ${findings.length} finding(s)`);
process.exitCode = findings.length ? 1 : 0;
