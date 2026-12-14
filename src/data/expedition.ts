import { VOYAGE_V1_PRESSURE } from './difficulty.ts';
import { NEUTRAL_RUN_MODIFIERS, type RunModifiers } from './runModifiers.ts';

/**
 * v1 charts are part of the save format. Append new charts, never reorder a saved one.
 * Each fork is sheltered first, then a heavily airborne crossing. The next stop is
 * always shared so either path gets the same fight with a different opening budget.
 */
export const CHARTS = [
  [['i03'], ['i12', 'i05'], ['i15'], ['i26', 'i11'], ['i31'], ['i36']],
  [['i06'], ['i18', 'i04'], ['i16'], ['i25', 'i14'], ['i33'], ['i45']],
  [['i02'], ['i17', 'i07'], ['i20'], ['i28', 'i13'], ['i37'], ['i27']],
] as const;
export const STOPS = 6;
export const AIR_GOLD = 100;
const AIR_HP = 1.1;

// Campaign encounters scale for a hero and Workshop. This mode only has towers
// and spells. Keep its base health curve isolated, then apply the sky-route risk.
const VOYAGE_HEALTH: Readonly<Record<string, number>> = {
  i03: 0.9, i12: 0.7, i05: 0.8, i15: 0.65, i26: 0.7, i11: 1, i31: 0.55, i36: 0.6,
  i06: 0.8, i18: 0.7, i04: 0.9, i16: 0.8, i25: 0.6, i14: 0.9, i33: 0.65, i45: 0.35,
  i02: 0.8, i17: 0.55, i07: 0.8, i20: 0.8, i28: 0.6, i13: 0.7, i37: 0.65, i27: 0.8,
};

export interface Voyage {
  readonly id: string;
  readonly serial: number;
  readonly chart: number;
  /** A committed destination may be one ahead of the won stops (quit or loss). */
  readonly route: readonly string[];
  readonly stars: readonly number[];
  readonly abandoned: boolean;
}

export interface Expedition {
  readonly version: 1;
  readonly last: Voyage;
  /** Best score per complete island sequence, not per attempt or per save. */
  readonly records: Readonly<Record<string, number>>;
}

export function underway(v?: Voyage): boolean {
  return !!v && !v.abandoned && v.stars.length < STOPS;
}

export function availableChart(previous: Expedition | undefined, accessible: (id: string) => boolean): number {
  const from = (previous?.last.chart ?? -1) + 1;
  for (let i = 0; i < CHARTS.length; i++) {
    const chart = (from + i) % CHARTS.length;
    if (CHARTS[chart].every(stop => stop.every(accessible))) return chart;
  }
  return -1;
}

export function launch(previous: Expedition | undefined, id: string, accessible: (id: string) => boolean): Expedition | null {
  const chart = availableChart(previous, accessible);
  if (underway(previous?.last) || chart < 0) return null;
  const last = { id, serial: (previous?.last.serial ?? 0) + 1, chart, route: [], stars: [], abandoned: false };
  return { version: 1, last, records: previous?.records ?? {} };
}

export function destinations(v: Voyage): readonly string[] {
  if (!underway(v)) return [];
  const i = v.stars.length;
  return v.route[i] ? [v.route[i]] : CHARTS[v.chart][i];
}

export function choose(e: Expedition, island: string): Expedition | null {
  const v = e.last;
  if (!destinations(v).includes(island)) return null;
  if (v.route.length > v.stars.length) return e;
  return { ...e, last: { ...v, route: [...v.route, island] } };
}

export function crossing(v: Voyage, island: string) {
  const i = v.stars.length;
  const chart: readonly (readonly string[])[] = CHARTS[v.chart];
  const air = chart[i]?.[1] === island;
  const bonus = i > 0 && chart[i - 1][1] === v.route[i - 1] ? AIR_GOLD : 0;
  return { air, bonus, hp: (VOYAGE_HEALTH[island] ?? 1) * (air ? AIR_HP : 1) };
}

/** One source for the playable fight, gold preview and headless sweep. */
export function voyageModifiers(v: Voyage, island: string): RunModifiers {
  const normal = { ...NEUTRAL_RUN_MODIFIERS, ...VOYAGE_V1_PRESSURE[island] };
  const { bonus, hp } = crossing(v, island);
  return { ...normal, itemsDisabled: true,
    startGoldBonus: normal.startGoldBonus + bonus, enemyHpMul: normal.enemyHpMul * hp };
}

export function score(v: Voyage): number {
  return v.stars.reduce((sum, n) => sum + n, 0);
}

export function abandon(e: Expedition): Expedition {
  return underway(e.last) ? { ...e, last: { ...e.last, abandoned: true } } : e;
}

/** The route doesn't change when a committed stop is won. Bind both the battle and
 * open confirmation dialogs to the exact progress they displayed. */
export function ticket(v: Voyage): string {
  return [v.id, v.chart, ...v.route, v.stars.join('')].join('.');
}

export function ready(v: Voyage, token: string, island: string): boolean {
  return underway(v) && v.route[v.stars.length] === island && ticket(v) === token;
}

export function finishStop(e: Expedition, token: string, island: string, stars: number): Expedition | null {
  if (!ready(e.last, token, island) || !validStars(stars)) return null;
  const last = { ...e.last, stars: [...e.last.stars, stars] };
  if (last.stars.length < STOPS) return { ...e, last };
  const key = last.route.join('.');
  return { ...e, last, records: { ...e.records, [key]: Math.max(e.records[key] ?? 0, score(last)) } };
}

function validStars(n: unknown): boolean {
  return Number.isInteger(n) && Number(n) >= 1 && Number(n) <= 3;
}

function validRoute(chart: number, route: readonly string[]): boolean {
  const stops: readonly (readonly string[])[] | undefined = CHARTS[chart];
  return !!stops && route.length <= STOPS && route.every((id, i) => stops[i].includes(id));
}

function readRecords(raw: unknown): Record<string, number> {
  const records: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return records;
  for (const [key, n] of Object.entries(raw)) {
    if (!Number.isInteger(n) || n < STOPS || n > STOPS * 3 || key.length !== STOPS * 4 - 1) continue;
    const ids = key.split('.');
    if (ids.length === STOPS && CHARTS.some((_, i) => validRoute(i, ids))) records[key] = n;
  }
  return records;
}

export function readExpedition(raw: unknown): Expedition | undefined {
  const e = raw as Partial<Expedition> | null;
  if (e?.version !== 1 || !e.last) return;
  const { id, serial, chart, route, stars, abandoned } = e.last;
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(id)
    || !Number.isSafeInteger(serial) || serial < 1 || !Number.isInteger(chart)
    || !Array.isArray(route) || !validRoute(chart, route)
    || !Array.isArray(stars) || stars.length > route.length || route.length > stars.length + 1
    || !stars.every(validStars) || typeof abandoned !== 'boolean' || (abandoned && stars.length === STOPS)) return;
  const last = { id, serial, chart, route: [...route], stars: [...stars], abandoned };
  const records = readRecords(e.records);
  if (stars.length === STOPS) {
    const key = route.join('.');
    records[key] = Math.max(records[key] ?? 0, score(last));
  }
  return { version: 1, last, records };
}

/**
 * One whole attempt wins. Never zip two routes or take per-island star maxima.
 * Completion and abandonment close an attempt even when an older client later syncs.
 * Forked offline attempts with the same serial use a stable tie-break independent of merge order.
 */
function rank(v: Voyage): string {
  return [String(v.serial).padStart(16, '0'), Number(!underway(v)), v.stars.length,
    v.route.length, score(v).toString().padStart(2, '0'), ticket(v)].join('/');
}

export function mergeExpeditions(a?: Expedition, b?: Expedition): Expedition | undefined {
  const left = readExpedition(a);
  const right = readExpedition(b);
  if (!left || !right) return left ?? right;
  const last = rank(left.last) > rank(right.last) ? left.last : right.last;
  const records = { ...left.records };
  for (const [key, n] of Object.entries(right.records)) records[key] = Math.max(n, records[key] ?? 0);
  return { version: 1, last, records };
}
