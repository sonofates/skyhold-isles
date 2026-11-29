/**
 * Audit: numbers written into player-facing text vs the data / sim numbers behind them.
 *
 *   node --import tsx scripts/audit/numbersText.ts
 *
 * 1. Every number in an English data text (tower signatures, tier-IV branches and abilities,
 *    Workshop ranks, hero passives / skills / skill nodes, market items, challenges, endless
 *    mutators) must be derivable from the data it describes (a value, ×100 for ratios, 100 − ×100
 *    for falloffs, (×−1)·100 for multipliers) or from a sim constant listed in SIM_CONSTANTS below.
 * 2. Workshop rank text must state exactly what `effect(rank)` grants.
 * 3. The Turkish text of the same entry must carry the same numbers as the English.
 *
 * Prints every problem and exits 1 when there is one. Pure data imports (no DOM).
 */
import { CHALLENGES } from '../../src/data/challenges.ts';
import { ENDLESS_MUTATORS } from '../../src/data/endlessMutators.ts';
import { HERO_DEFS, HERO_IDS } from '../../src/data/heroes.ts';
import { ITEM_IDS, ITEMS, MARKET_RULES } from '../../src/data/market.ts';
import { ALL_TOWER_TYPES, getTowerTierStats, specializationsFor, TOWER_DEFS } from '../../src/data/towers.ts';
import { WORKSHOP_UPGRADES } from '../../src/data/workshop.ts';
import { DATA_TR } from '../../src/i18n/dataTr.ts';
import { EN } from '../../src/i18n/en.ts';
import { HEROES_TR } from '../../src/i18n/heroesTr.ts';
import { TR } from '../../src/i18n/tr.ts';

const problems: string[] = [];

/** Numbers in a text ({params} dropped, TR decimal comma → dot). */
function numbersIn(s: string): number[] {
  return [...s.replace(/\{\w+\}/g, '').matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.')));
}

/** Every number a data object can explain: values, ratios as %, falloffs as "loses N%", multipliers as "+N%". */
function candidates(...objs: readonly unknown[]): Set<number> {
  const out = new Set<number>();
  const add = (v: number): void => {
    for (const x of [v, Math.abs(v), v * 100, Math.abs(v) * 100, (1 - v) * 100, (v - 1) * 100]) out.add(Math.round(x * 1000) / 1000);
  };
  const walk = (o: unknown): void => {
    if (typeof o === 'number' && Number.isFinite(o)) add(o);
    else if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === 'object') Object.values(o).forEach(walk);
  };
  objs.forEach(walk);
  return out;
}

function checkText(tag: string, text: string, cand: Set<number>): void {
  for (const n of numbersIn(text)) {
    if (!cand.has(Math.round(n * 1000) / 1000)) problems.push(`${tag}: "${n}" in "${text}" matches no data value`);
  }
}

function sameNumbers(tag: string, en: string, tr: string | undefined): void {
  if (tr === undefined) return;
  const a = numbersIn(en).sort((x, y) => x - y).join(',');
  const b = numbersIn(tr).sort((x, y) => x - y).join(',');
  if (a !== b) problems.push(`${tag}: EN numbers [${a}] vs TR [${b}]\n    EN: ${en}\n    TR: ${tr}`);
}

/**
 * Numbers hard-coded in src/sim that some texts quote (not in the data tables). If one of these
 * changes in the sim, the text goes stale without this script noticing — keep them in sync by hand.
 */
const SIM_CONSTANTS: Readonly<Record<string, readonly number[]>> = {
  // heroSystem.ts: tinkerRange grantRange 0.08; volleySlow applySlow(0.30, 2.0); doubleVolley damage × 0.45;
  // twinArrow every 3rd shot; ringSlow 0.25; chillBolts 0.22 / 1.6 s; calmArmor +2; thunderBrittle × 1.3.
  tobb_clk_4: [8],
  wren_vol_4: [30, 2],
  wren_cap: [3, 45],
  mira_rng_4: [25],
  sela_und_3: [22, 1.6],
  sela_cal_3: [2],
  sela_cap: [30],
  // Deploy Gizmo base count 1 + countBonus 1.
  tobb_cap: [2],
  // tesla T3 "Every 6th discharge": overloadEvery; relay "every sixth … an eighth" (words).
};

// --- towers: signatures (tier III), branches, abilities -------------------------------------
for (const type of ALL_TOWER_TYPES) {
  const def = TOWER_DEFS[type];
  const t3 = getTowerTierStats(type, 3);
  checkText(`tower ${type} signature`, def.signature.desc, candidates(t3));
  sameNumbers(`tower ${type} signature TR`, def.signature.desc, DATA_TR.towers[type]?.sigDesc);
  sameNumbers(`tower ${type} desc TR`, def.shortDesc, DATA_TR.towers[type]?.desc);
  for (const b of specializationsFor(type)) {
    const branch = { ...t3, ...b.changes };
    checkText(`spec ${b.id}`, b.description, candidates(branch));
    sameNumbers(`spec ${b.id} TR`, b.description, DATA_TR.specs[b.id]?.desc);
    for (const a of b.abilities) {
      checkText(`ability ${a.id}`, a.description, candidates(branch, a.changes));
      sameNumbers(`ability ${a.id} TR`, a.description, DATA_TR.abilities[a.id]?.desc);
    }
  }
}

// --- Workshop: rank text states the effect exactly --------------------------------------------
for (const u of WORKSHOP_UPGRADES) {
  u.rankText.forEach((text, i) => {
    const rank = i + 1;
    const fx = u.effect(rank);
    const want: number[] = [];
    if (fx.startGoldBonus) want.push(fx.startGoldBonus);
    if (fx.killGoldMul) want.push(Math.round((fx.killGoldMul - 1) * 100));
    if (fx.bonusLives) want.push(fx.bonusLives);
    if (fx.abilityCooldownMul) want.push(Math.round((1 - fx.abilityCooldownMul) * 100));
    for (const m of Object.values(fx.towerFireRateMul ?? {})) want.push(Math.round(((m ?? 1) - 1) * 100));
    const got = numbersIn(text);
    if ([...new Set(want)].join(',') !== got.join(',')) problems.push(`workshop ${u.id} rank ${rank}: text "${text}" vs effect [${want}]`);
    sameNumbers(`workshop ${u.id} rank ${rank} TR`, text, DATA_TR.upgrades[u.id]?.ranks[i]);
  });
}

// --- heroes -----------------------------------------------------------------------------------
for (const id of HERO_IDS) {
  const d = HERO_DEFS[id];
  const tr = HEROES_TR[id];
  checkText(`hero ${id} passive`, d.passive.description, candidates(d.passive));
  sameNumbers(`hero ${id} passive TR`, d.passive.description, tr?.passive.desc);
  d.actives.forEach((a, i) => {
    checkText(`hero ${id} ${a.id}`, a.description, candidates(a));
    sameNumbers(`hero ${id} ${a.id} TR`, a.description, tr?.actives[i]?.desc);
  });
  for (const n of d.skillTree) {
    checkText(`hero ${n.id}`, n.description, candidates(n.patch, SIM_CONSTANTS[n.id] ?? []));
    sameNumbers(`hero ${n.id} TR`, n.description, tr?.nodes[n.id]?.desc);
  }
}

// --- market items (UI dictionary) -------------------------------------------------------------
for (const id of ITEM_IDS) {
  const key = `market.${id}.description` as keyof typeof EN;
  const text = EN[key] as string;
  checkText(`item ${id}`, text, candidates(ITEMS[id], MARKET_RULES.heartstoneCeiling));
  sameNumbers(`item ${id} TR`, text, TR[key] as string);
}
for (const key of ['market.full', 'market.fullShort'] as const) {
  if (!numbersIn(EN[key] as string).includes(MARKET_RULES.inventoryCap)) problems.push(`${key}: does not state inventoryCap ${MARKET_RULES.inventoryCap}`);
}

// --- challenges / endless mutators ------------------------------------------------------------
for (const c of Object.values(CHALLENGES)) {
  checkText(`challenge ${c.id}`, c.description, candidates(c.patch));
  sameNumbers(`challenge ${c.id} TR`, c.description, DATA_TR.challenges[c.id]?.desc);
}
for (const m of ENDLESS_MUTATORS) checkText(`mutator ${m.id}`, m.description, candidates(m));

if (problems.length) {
  console.log(`numbersText: ${problems.length} problem(s)`);
  for (const p of problems) console.log(` - ${p}`);
  process.exit(1);
}
console.log('numbersText: all quoted numbers match the data');
