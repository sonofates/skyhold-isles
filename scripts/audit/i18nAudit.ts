/**
 * i18n audit (report only): cross-checks the UI dictionaries (src/i18n/en.ts, tr.ts) against the
 * call sites in src/, and the data-table translations (dataTr.ts, heroesTr.ts) against src/data.
 *
 *   node --import tsx scripts/audit/i18nAudit.ts   # findings, exit 1 when any
 *
 * What tests/i18n/coverage.test.ts already enforces (key parity, TR {param} parity, plurals carry
 * {n}) is not repeated here; this checks the call sites and the data tables it does not cover.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { EN, type Msg } from '../../src/i18n/en.ts';
import { TR } from '../../src/i18n/tr.ts';
import { DATA_TR } from '../../src/i18n/dataTr.ts';
import { HEROES_TR, HERO_ROLE_EN } from '../../src/i18n/heroesTr.ts';
import { HERO_DEFS } from '../../src/data/heroes.ts';
import { ITEM_IDS } from '../../src/data/market.ts';
import { WORKSHOP_UPGRADES } from '../../src/data/workshop.ts';
import { CHALLENGES } from '../../src/data/challenges.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import { TOWER_DEFS, specializationsFor } from '../../src/data/towers.ts';
import { FEATS } from '../../src/game/feats.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';

const ROOT = join(import.meta.dirname, '../..');
const findings: string[] = [];
const note = (s: string): void => {
  findings.push(s);
};

const forms = (m: Msg): string[] => (typeof m === 'string' ? [m] : [m.one, m.other]);
const placeholders = (m: Msg): Set<string> => new Set(forms(m).flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1])));

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.ts')) out.push(p);
  }
  return out;
}

const SRC_FILES = walk(join(ROOT, 'src')).filter((p) => !/src\/i18n\/(en|tr)\.ts$/.test(p));
const sources = SRC_FILES.map((p) => ({ file: relative(ROOT, p), text: readFileSync(p, 'utf8') }));

// ---------------------------------------------------------------------------------------------
// 1. t('key', { … }) call sites: params passed vs {placeholders} in the message.
// ---------------------------------------------------------------------------------------------

/** Top-level property names of an object literal body (shorthand and `k: v`), or null when it spreads. */
function objectKeys(body: string): string[] | null {
  if (/\.\.\./.test(body)) return null;
  const keys: string[] = [];
  let depth = 0;
  let cur = '';
  const parts: string[] = [];
  for (const ch of body) {
    if ('([{'.includes(ch)) depth++;
    if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  for (const p of parts) {
    const m = /^\s*['"]?(\w+)['"]?\s*(:|$)/.exec(p);
    if (m) keys.push(m[1]);
  }
  return keys;
}

/** Text from `start` up to the matching close paren of the call opened just before it. */
function callArgs(text: string, start: number): string {
  let depth = 1;
  let i = start;
  let quote: string | null = null;
  for (; i < text.length && depth > 0; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') depth--;
  }
  return text.slice(start, i - 1);
}

let callCount = 0;
let objCount = 0;
let varCount = 0;
function scanCalls(file: string, text: string): void {
  for (const m of text.matchAll(/\b(t|tIn)\(\s*(?:[\w.]+\s*,\s*)?'([a-zA-Z0-9_.]+)'/g)) {
    if (m[1] === 'tIn' && !/tIn\(\s*[\w.]+\s*,/.test(m[0])) continue;
    const key = m[2] as keyof typeof EN;
    const msg = EN[key];
    const line = text.slice(0, m.index).split('\n').length;
    if (msg === undefined) {
      // tsc rejects unknown literal keys; only reachable through casts.
      note(`[unknown-key] ${file}:${line} t('${key}') is not in en.ts`);
      continue;
    }
    callCount++;
    const args = callArgs(text, m.index! + m[0].length);
    const rest = args.replace(/^\s*,?\s*/, '');
    const want = placeholders(msg);
    for (const l of [TR[key]]) for (const p of placeholders(l)) want.add(p);
    const plural = typeof msg !== 'string' || typeof TR[key] !== 'string';
    if (rest === '') {
      if (want.size > 0) note(`[missing-params] ${file}:${line} t('${key}') passes no params; message needs {${[...want].join('}, {')}} (shown raw)`);
      continue;
    }
    const obj = /^\{([\s\S]*)\}\s*$/.exec(rest);
    if (!obj) {
      varCount++; // params built elsewhere (a variable); cannot check statically
      continue;
    }
    const keys = objectKeys(obj[1]);
    if (!keys) continue;
    objCount++;
    for (const p of want) if (!keys.includes(p)) note(`[missing-param] ${file}:${line} t('${key}') does not pass {${p}} (shown raw as "{${p}}")`);
    if (plural && !keys.includes('n')) note(`[plural-no-n] ${file}:${line} t('${key}') is plural but passes no n (always the "other" form)`);
    for (const k of keys) if (!want.has(k) && !(plural && k === 'n')) note(`[unused-param] ${file}:${line} t('${key}') passes {${k}} the message never shows`);
  }
}

// Self-test: the scanner must flag a dropped param and a bare call.
scanCalls('selftest', "x = t('hud.wave', { n: 3 }); y = t('brief.waves');");
if (findings.length !== 2) throw new Error('scanCalls self-test failed: ' + findings.join(' | '));
findings.length = 0;
callCount = 0;
objCount = 0;
for (const { file, text } of sources) scanCalls(file, text);

// ---------------------------------------------------------------------------------------------
// 2. Key reachability: EN keys no code names (literal or template prefix).
// ---------------------------------------------------------------------------------------------

const literalHits = new Set<string>();
const templates: RegExp[] = [];
for (const { text } of sources) {
  for (const m of text.matchAll(/'([a-zA-Z0-9_.]+)'|"([a-zA-Z0-9_.]+)"/g)) literalHits.add(m[1] ?? m[2]);
  for (const m of text.matchAll(/`([^`]*\$\{[^`]*)`/g)) {
    const tpl = m[1];
    // Key-shaped templates only (`market.${id}.name`): a static `word.` prefix, no spaces.
    if (!/^[a-zA-Z]\w*\.[\w.]*\$\{/.test(tpl) || /\s/.test(tpl.replace(/\$\{[^}]*\}/g, ''))) continue;
    const re = '^' + tpl.split(/\$\{[^}]*\}/).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\w+') + '$';
    templates.push(new RegExp(re));
  }
}
const orphanKeys = Object.keys(EN).filter((k) => !literalHits.has(k) && !templates.some((r) => r.test(k)));
for (const k of orphanKeys) note(`[orphan] en.ts '${k}' (and tr.ts) is never named in src, literally or by a key template: dead text`);

// ---------------------------------------------------------------------------------------------
// 3. Data tables (DATA_TR / HEROES_TR) vs src/data: missing / stale / mismatched.
// ---------------------------------------------------------------------------------------------

for (const id of ITEM_IDS) {
  for (const f of ['name', 'description'] as const) {
    const k = `market.${id}.${f}`;
    if (!(k in EN)) note(`[item-text] market item ${id} has no ${k} in en.ts`);
  }
}

const heroIds = Object.keys(HERO_DEFS) as (keyof typeof HERO_DEFS)[];
for (const id of heroIds) {
  const def = HERO_DEFS[id];
  const tr = HEROES_TR[id];
  if (!HERO_ROLE_EN[id]) note(`[hero] ${id}: no English role line (HERO_ROLE_EN)`);
  if (!tr) {
    note(`[hero] ${id}: no Turkish text (HEROES_TR)`);
    continue;
  }
  for (const f of ['name', 'title', 'shortDesc', 'role'] as const) if (!tr[f]?.trim()) note(`[hero] ${id}: empty TR ${f}`);
  if (!tr.passive?.name || !tr.passive?.desc) note(`[hero] ${id}: TR passive incomplete`);
  for (const s of [0, 1] as const) if (!tr.actives[s]?.name || !tr.actives[s]?.desc) note(`[hero] ${id}: TR active ${s} incomplete`);
  const branchIds = def.branches.map((b) => b.id);
  for (const b of branchIds) if (!tr.branches[b]?.name || !tr.branches[b]?.desc) note(`[hero] ${id}: TR branch ${b} missing`);
  for (const b of Object.keys(tr.branches)) if (!branchIds.includes(b)) note(`[hero] ${id}: TR branch ${b} is stale (no such branch)`);
  const nodeIds = def.skillTree.map((n) => n.id);
  for (const n of nodeIds) if (!tr.nodes[n]?.name || !tr.nodes[n]?.desc) note(`[hero] ${id}: TR node ${n} missing`);
  for (const n of Object.keys(tr.nodes)) if (!nodeIds.includes(n)) note(`[hero] ${id}: TR node ${n} is stale (no such skill node)`);
}
for (const id of Object.keys(HEROES_TR)) if (!(id in HERO_DEFS)) note(`[hero] HEROES_TR.${id} is stale (no such hero)`);

for (const u of WORKSHOP_UPGRADES) {
  const tr = DATA_TR.upgrades[u.id];
  if (!tr?.name) note(`[workshop] ${u.id}: no TR name`);
}
for (const id of Object.keys(DATA_TR.upgrades)) if (!WORKSHOP_UPGRADES.some((u) => u.id === id)) note(`[workshop] DATA_TR.upgrades.${id} is stale`);
for (const f of FEATS) if (!DATA_TR.feats[f.id]?.desc) note(`[feat] ${f.id}: no TR desc`);
for (const id of Object.keys(DATA_TR.feats)) if (!FEATS.some((f) => f.id === id)) note(`[feat] DATA_TR.feats.${id} is stale`);
for (const id of Object.keys(CHALLENGES)) if (!DATA_TR.challenges[id]?.desc) note(`[challenge] ${id}: no TR desc`);
for (const id of Object.keys(ENEMY_DEFS)) {
  const e = DATA_TR.enemies[id];
  if (e && (!e.name || !e.desc || !e.counter)) note(`[enemy] ${id}: TR entry incomplete (${['name', 'desc', 'counter'].filter((f) => !e[f as keyof typeof e]).join(', ')})`);
}
for (const id of Object.keys(TOWER_DEFS)) {
  const tt = DATA_TR.towers[id];
  if (tt) for (const [f, v] of Object.entries(tt)) if (!String(v).trim()) note(`[tower] ${id}: empty TR ${f}`);
}

// Island wave titles: the TR array must line up with the island's waves (islandWaveTitle()).
for (const l of LEVELS_2D) {
  const tr = DATA_TR.islands[l.id];
  if (!tr) continue;
  if (tr.waves && tr.waves.length !== l.waves.length) note(`[island] ${l.id}: ${tr.waves.length} TR wave titles for ${l.waves.length} waves`);
  if (tr.waves) l.waves.forEach((w, i) => { if (!w.name) note(`[island] ${l.id}: wave ${i + 1} has a TR title but no English name`); });
}

// ---------------------------------------------------------------------------------------------
// 4. Numbers in EN data text vs the TR translation (stale translations after a balance change).
// ---------------------------------------------------------------------------------------------

/** Numbers as written (TR uses a decimal comma), sorted, so "30%" vs "%30" compare equal. */
const nums = (s: string): string[] => [...s.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0].replace(',', '.')).sort();
function sameNumbers(where: string, en: string | undefined, tr: string | undefined): void {
  if (!en || !tr) return;
  const a = nums(en).join(' ');
  const b = nums(tr).join(' ');
  if (a !== b) note(`[numbers] ${where}: EN [${a}] vs TR [${b}]\n      EN: ${en}\n      TR: ${tr}`);
}
/** Checked by hand: the TR wording says the same thing without the digit. */
const NUMBERS_OK = new Set(['tip.livesDesc']); // EN "At 0 the island falls" = TR "Canın biterse ada düşer"
for (const k of Object.keys(EN) as (keyof typeof EN)[]) {
  if (NUMBERS_OK.has(k)) continue;
  const e = forms(EN[k]);
  const r = forms(TR[k]);
  sameNumbers(`en/tr '${k}'`, e[e.length - 1], r[r.length - 1]);
}
for (const id of heroIds) {
  const d = HERO_DEFS[id];
  const tr = HEROES_TR[id];
  if (!tr) continue;
  sameNumbers(`hero ${id} passive`, d.passive.description, tr.passive.desc);
  d.actives.forEach((a, i) => sameNumbers(`hero ${id} active ${a.id ?? i}`, a.description, tr.actives[i as 0 | 1]?.desc));
  for (const n of d.skillTree) sameNumbers(`hero ${id} node ${n.id}`, n.description, tr.nodes[n.id]?.desc);
}
for (const u of WORKSHOP_UPGRADES) u.rankText.forEach((txt, i) => sameNumbers(`workshop ${u.id} rank ${i + 1}`, txt, DATA_TR.upgrades[u.id]?.ranks[i]));
for (const f of FEATS) sameNumbers(`feat ${f.id}`, f.description, DATA_TR.feats[f.id]?.desc);
for (const [id, c] of Object.entries(CHALLENGES)) sameNumbers(`challenge ${id}`, c.description, DATA_TR.challenges[id]?.desc);
for (const [id, e] of Object.entries(ENEMY_DEFS)) sameNumbers(`enemy ${id} desc`, e.description, DATA_TR.enemies[id]?.desc);
for (const [id, d] of Object.entries(TOWER_DEFS)) {
  sameNumbers(`tower ${id} desc`, d.shortDesc, DATA_TR.towers[id]?.desc);
  sameNumbers(`tower ${id} signature`, d.signature.desc, DATA_TR.towers[id]?.sigDesc);
  for (const b of specializationsFor(id as keyof typeof TOWER_DEFS)) {
    sameNumbers(`spec ${b.id} desc`, b.description, DATA_TR.specs[b.id]?.desc);
    for (const a of b.abilities) sameNumbers(`ability ${a.id} desc`, a.description, DATA_TR.abilities[a.id]?.desc);
  }
}

console.log(`checked ${callCount} t() call sites with literal keys (${objCount} with an object literal of params, ${varCount} with params in a variable)`);
for (const f of findings) console.log(f);
console.log(findings.length === 0 ? 'i18n audit: clean' : `i18n audit: ${findings.length} finding(s)`);
process.exitCode = findings.length === 0 ? 0 : 1;
