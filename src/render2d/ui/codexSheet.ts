/**
 * Painted Codex for the 2D isles: a ribbon board with Foes / Towers tabs, a grid of medallion
 * tiles (the painted sprites) on the left and the chosen entry on a parchment card on the right.
 *
 * Numbers come from the shared codex data (src/ui/content/codexData.ts: stats, tiers) and the data
 * tables; every word comes from the i18n dictionaries / data lookups, so the Codex reads in the
 * player's language. It replaces the 3D build's DOM codex on the 2D page (that one has English text
 * baked in and the 3D slate look). In 2D every entry counts as met (no sighting log yet).
 */
import type { TowerType } from '../../core/types.ts';
import { ALL_TOWER_TYPES, defaultTargetingFor, getTowerTierStats, specializationsFor, sunBeamFullHeatSec, TOWER_DEFS } from '../../data/towers.ts';
import { towerUnlockChapter } from '../../data/towerUnlock.ts';
import {
  counterTowers,
  enemyCounter,
  enemyDesc,
  enemyName,
  signatureDesc,
  signatureName,
  specDesc,
  specName,
  specRole,
  tagName,
  towerDesc,
  towerName,
  towerShortName,
  towerStrong,
  towerWeak,
} from '../../i18n/data.ts';
import { num, pct, t, type MsgKey } from '../../i18n/index.ts';
import { allEnemyEntries, eliteEntry, speedClass, towerEntry, type CodexEliteEntry, type CodexEnemyEntry } from '../../ui/content/codexData.ts';
import { ELITE_MODIFIERS, ENEMY_DEFS } from '../../data/enemies.ts';
import { el, glyph, img, KIT, openSheet, plank, sealBadge, type Sheet } from './dom.ts';
import { ARMORED_MIN, foeMarks } from './foeMarks.ts';
import { SEAL_GLYPHS, type IconName } from './paintedIcons.ts';
import { abilityBlock, changeList, price } from './specCard2d.ts';
import { branchChanges, shownRate, shownRateGain } from './specInfo.ts';
import { retainFocus } from './retainFocus.ts';

export type CodexTab2D = 'enemies' | 'towers';

export interface CodexSheetOptions {
  readonly available?: (type: TowerType) => boolean;
  /** Painted sprite URL for an enemy / tower id (null = blank medallion). */
  readonly enemyUrl: (id: string) => string | null;
  /** Stand-in portraits tried in order when an enemy's image fails (its painting is still pending). */
  readonly enemyFallbackUrls?: (id: string) => readonly string[];
  readonly towerUrl: (id: string) => string | null;
  /** Tier-IV branch portrait URL (null / absent = blank medallion). */
  readonly specUrl?: (id: string) => string | null;
  /** Entry ids met in play (default: all). */
  readonly isSeen?: (id: string) => boolean;
  /** The run's Workshop fire-rate rank per tower family (default: none); tier lines include it. */
  readonly towerRateMul?: (type: TowerType) => number;
  readonly onClose?: () => void;
}

type FoeEntry = CodexEnemyEntry | CodexEliteEntry;

const ROMAN = ['I', 'II', 'III'] as const;

/**
 * Foes whose timed pulse keeps its clock while they are stunned (heal / ward pulse, Dreadnought and
 * Tempest tower jams): a stun stops them walking, not the ability. A design rule, stated on their
 * cards (docs/audit-logic.md U1); tests/sim/stunHoldsAbilities.test.ts pins the sim side.
 */
export const STUN_KEEPS_ABILITY: ReadonlySet<string> = new Set(['healer', 'warden', 'boss', 'tempest']);

const SPEED_KEY: Record<ReturnType<typeof speedClass>, MsgKey> = {
  slow: 'codex.speed.slow',
  steady: 'codex.speed.steady',
  quick: 'codex.speed.quick',
  swift: 'codex.speed.swift',
};

/**
 * Localised tier line, e.g. "18 dmg · 65/min · range 6" (shots per minute as the sim fires them, with the
 * family's Workshop fire-rate rank `workshopMul`).
 */
export function tierLine(type: TowerType, tier: 1 | 2 | 3, workshopMul = 1): string {
  const s = getTowerTierStats(type, tier);
  const parts: string[] = [];
  if (TOWER_DEFS[type].role === 'support') {
    // The haste speeds up the reload; towers fire on whole ticks, so the real gain is a range.
    parts.push(t('codex.tier.fireRate', { p: shownRateGain(1 + (s.auraRate ?? 0)) }));
    if (s.auraRange) parts.push(t('codex.tier.range', { p: pct(s.auraRange) }));
    parts.push(t('codex.tier.aura', { r: num(s.range) }));
    return parts.join(t('common.sep'));
  }
  parts.push(t('codex.tier.dmg', { n: num(s.damage) }), t('codex.tier.rate', { n: num(shownRate(s.fireRate, 1, workshopMul)) }), t('codex.tier.reach', { r: num(s.range) }));
  if (s.splashRadius > 0) parts.push(t('codex.tier.splash', { r: num(s.splashRadius) }));
  if (s.slowRatio > 0) parts.push(t('codex.tier.slow', { p: pct(s.slowRatio) }));
  // chainCount = foes hit per bolt (the first target included): the bolt jumps one fewer time.
  if (s.chainCount > 1) parts.push(t('codex.tier.jumps', { n: s.chainCount - 1 }));
  if (s.armorPierce) parts.push(t('codex.tier.pierce', { n: s.armorPierce }));
  // Sun Lens: how hot the beam gets and how long it takes on one foe.
  if (s.beamRampMax) parts.push(t('codex.tier.heat', { n: pct(s.beamRampMax), s: num(Math.round(sunBeamFullHeatSec(s) * 10) / 10) }));
  return parts.join(t('common.sep'));
}

function stat(label: string, value: string): HTMLElement {
  return el('div', 'pu-cx-stat', {}, el('strong', 'pu-ink', {}, value), el('span', 'pu-ink-soft', {}, label));
}

function enemyStats(e: FoeEntry): HTMLElement {
  const row = el('div', 'pu-cx-stats');
  if (e.kind === 'elite') {
    // Formatted here in the player's language (TR "×1,75"), not the 3D codex's English strings.
    const m = ELITE_MODIFIERS;
    row.append(
      stat(t('codex.stat.health'), t('spec.times', { n: num(m.hpMul) })),
      stat(t('codex.stat.armor'), e.stats[1].value), // "+1": a whole number, same in every language
      stat(t('codex.stat.bounty'), t('spec.times', { n: num(m.rewardMul) })),
    );
    return row;
  }
  const d = ENEMY_DEFS[e.id];
  row.append(
    stat(t('codex.stat.health'), String(d.maxHp)),
    stat(t('codex.stat.speed'), t(SPEED_KEY[speedClass(d.speed)])),
    stat(t('codex.stat.armor'), d.armor > 0 ? String(d.armor) : t('codex.none')),
    stat(t('codex.stat.bounty'), t('codex.gold', { n: d.reward })),
    stat(t('codex.stat.lives'), String(d.livesCost)),
  );
  return row;
}

function towerStats(id: TowerType): HTMLElement {
  const d = TOWER_DEFS[id];
  const t1 = getTowerTierStats(id, 1);
  const row = el('div', 'pu-cx-stats');
  row.append(
    stat(t('codex.stat.cost'), t('codex.gold', { n: t1.upgradeCost })),
    stat(t('codex.stat.targets'), d.role === 'support' ? t('codex.targets.support') : d.hitsFlyers ? t('codex.targets.both') : t('codex.targets.ground')),
    stat(t('codex.stat.range'), num(t1.range)),
  );
  if (d.role !== 'support') row.append(stat(t('codex.stat.damage'), num(t1.damage)));
  return row;
}

/** A labelled note with a round seal: "How to stop it", "Strong at", "Watch out". */
function note(icon: IconName, label: string, text: string, tone: 'good' | 'warn' = 'good'): HTMLElement {
  // Painted wax seals carry their own backing; other glyphs sit on the round wooden button.
  let seal: HTMLSpanElement;
  if (SEAL_GLYPHS.has(icon)) seal = sealBadge(icon);
  else {
    seal = el('span', 'pu-round', { 'aria-hidden': 'true' });
    seal.append(glyph(icon));
  }
  return el('div', `pu-rule pu-cx-note ${tone}`, {}, seal, el('div', 'pu-ink', {}, label, el('small', 'pu-ink-soft', {}, text)));
}

function tags(list: readonly string[]): HTMLElement {
  return el('div', 'pu-cx-tags pu-ink-soft', {}, list.map(tagName).join(t('common.sep')));
}

export function openCodex2D(opts: CodexSheetOptions, tab: CodexTab2D = 'enemies'): Sheet {
  const sheet = openSheet(t('codex.title'), { cls: 'pu-meta pu-codex', testid: 'codex', onClose: opts.onClose });
  const seen = opts.isSeen ?? (() => true);
  const foes: FoeEntry[] = [...allEnemyEntries(), eliteEntry()];
  // Every 2D family, the 2D-only Barracks included (the shared list is the 3D build's).
  const towers = ALL_TOWER_TYPES.map(towerEntry);
  let selected = foes[0].id as string;

  const tabs = el('div', 'pu-tabs pu-cx-tabs', { role: 'tablist' });
  const count = el('div', 'pu-cx-count pu-meta-foot pu-ink-soft');
  const grid = el('div', 'pu-cx-grid', { role: 'list' });
  const detail = el('div', 'pu-cx-detail pu-card', { 'data-testid': 'codex-detail' });
  const tabBtns = new Map<CodexTab2D, HTMLButtonElement>();
  for (const [id, key] of [
    ['enemies', 'codex.foes'],
    ['towers', 'codex.towers'],
  ] as const) {
    const b = plank(t(key), { kind: 'small', testid: `codex-tab-${id}` });
    b.setAttribute('role', 'tab');
    b.addEventListener('click', () => {
      if (tab === id) return;
      tab = id;
      selected = id === 'enemies' ? foes[0].id : towers[0].id;
      render();
    });
    tabBtns.set(id, b);
    tabs.append(b);
  }
  sheet.body.append(tabs, el('div', 'pu-cx', {}, el('div', 'pu-cx-side', {}, grid, count), detail));

  // An enemy whose own painting is pending falls back, image by image, to its stand-in's sprite.
  const art = (url: string, id: string): HTMLImageElement => {
    const i = img(url, '', 'pu-cx-art');
    const rest = [...(opts.enemyFallbackUrls?.(id) ?? [])];
    if (rest.length > 0) {
      const next = (): void => {
        const u = rest.shift();
        if (u) i.src = u;
        else i.removeEventListener('error', next);
      };
      i.addEventListener('error', next);
    }
    return i;
  };

  const tile = (id: string, label: string, url: string | null, locked: boolean, boss: boolean): HTMLButtonElement => {
    const b = el('button', `pu-cx-tile${id === selected ? ' active' : ''}${locked ? ' locked' : ''}${boss ? ' boss' : ''}`, {
      type: 'button',
      role: 'listitem',
      'data-testid': `codex-tile-${id}`,
      'aria-pressed': String(id === selected),
    });
    const face = el('span', 'pu-cx-medal');
    if (url) face.append(art(url, id));
    else if (id === 'elite') face.append(img(KIT.star, '', 'pu-cx-art star'));
    b.append(face, el('span', 'pu-cx-name pu-ink', {}, locked ? '? ? ?' : label));
    b.addEventListener('click', () => {
      selected = id;
      render();
    });
    return b;
  };

  const head = (url: string | null, kicker: string, name: string, star = false, id = ''): HTMLElement => {
    const face = el('span', 'pu-cx-medal big');
    if (url) face.append(art(url, id));
    else if (star) face.append(img(KIT.star, '', 'pu-cx-art star'));
    return el('div', 'pu-cx-head', {}, face, el('div', '', {}, el('div', 'pu-cx-kicker pu-ink-soft', {}, kicker), el('div', 'pu-cx-title pu-ink', {}, name)));
  };

  const foeDetail = (e: FoeEntry): void => {
    if (!seen(e.id)) {
      detail.append(head(null, t('codex.notMet'), t('codex.unknown')), el('p', 'pu-cx-desc pu-ink-soft', {}, t('codex.unknownDesc')));
      return;
    }
    if (e.kind === 'elite') {
      detail.append(
        head(null, t('codex.kicker.variant'), t('codex.elite.name'), true),
        tags(e.tags),
        el('p', 'pu-cx-desc pu-ink', {}, t('codex.elite.desc')),
        enemyStats(e),
        note('medal', t('codex.howToStop'), t('codex.elite.counter')),
      );
      return;
    }
    const kicker = e.isBoss ? t('codex.kicker.boss') : e.flying ? t('codex.kicker.flyer') : t('codex.kicker.foe');
    // The same shape marks as the wave chips and the foe card (crown / wing / shield), so they are learnt here.
    const tagRow = tags(e.tags);
    const marks = foeMarks({ flying: e.flying, armored: ENEMY_DEFS[e.id].armor >= ARMORED_MIN, boss: e.isBoss }, 'pu-cx-marks');
    if (marks) tagRow.prepend(marks);
    detail.append(
      head(opts.enemyUrl(e.id), kicker, enemyName(e.id), false, e.id),
      tagRow,
      el('p', 'pu-cx-desc pu-ink', {}, enemyDesc(e.id)),
      enemyStats(e),
      note('medal', t('codex.howToStop'), enemyCounter(e.id, opts.available)),
    );
    const picks = counterTowers(e.id, opts.available);
    if (picks.length) {
      const examples = el('div', 'pu-cx-examples');
      for (const type of picks) {
        const url = opts.towerUrl(type);
        const cost = getTowerTierStats(type, 1).upgradeCost;
        const link = el('button', 'pu-cx-example pu-ink', { type: 'button', 'data-counter': type },
          url ? img(url, '', 'pu-cx-tower') : null,
          el('span', 'pu-cx-example-label', {}, towerShortName(type),
            el('small', 'pu-ink-soft', {}, img(KIT.gold), String(cost))),
          el('span', 'pu-cx-more', { 'aria-hidden': 'true' }, '›'));
        link.addEventListener('click', () => {
          tab = 'towers';
          selected = type;
          render();
          const active = grid.querySelector<HTMLElement>('.pu-cx-tile.active');
          active?.focus({ preventScroll: true });
          active?.scrollIntoView?.({ block: 'nearest' });
        });
        examples.append(link);
      }
      detail.append(el('h3', 'pu-cx-example-title pu-ink', {}, t('codex.counterTowers')), examples);
    }
    if (STUN_KEEPS_ABILITY.has(e.id)) detail.append(note('lock', t('codex.watchOut'), t('codex.stunKeeps'), 'warn'));
  };

  const towerDetail = (id: TowerType): void => {
    const entry = towers.find((x) => x.id === id)!;
    const tiers = el('div', 'pu-cx-tiers');
    for (const tier of [1, 2, 3] as const) {
      tiers.append(
        el(
          'div',
          'pu-cx-tier',
          {},
          el('span', 'pu-ledger-num pu-letter', {}, ROMAN[tier - 1]),
          el('span', 'pu-ink-soft', {}, tierLine(id, tier, opts.towerRateMul?.(id) ?? 1)),
          el('span', 'pu-cx-cost pu-ink', {}, img(KIT.gold), String(getTowerTierStats(id, tier).upgradeCost)),
        ),
      );
    }
    detail.append(
      head(opts.towerUrl(id), t('codex.kicker.tower'), towerName(id)),
      tags(entry.tags),
      el('p', 'pu-cx-desc pu-ink', {}, towerDesc(id)),
      towerStats(id),
      // [sky6-tower] Towers that join later in the campaign (the Sun Lens: chapter six) say when.
      ...(towerUnlockChapter(id) !== null ? [note('medal', t('codex.towerNewIn', { n: towerUnlockChapter(id)! }), t('codex.towerJoins', { n: towerUnlockChapter(id)! }))] : []),
      // A tower that is not built on 'first' (the Sun Lens: 'strongest') says so.
      ...(defaultTargetingFor(id) === 'strongest' ? [el('p', 'pu-cx-desc pu-ink-soft', {}, t('codex.aimsStrongest'))] : []),
      note('trophy', t('codex.strongAt'), towerStrong(id)),
      note('lock', t('codex.watchOut'), towerWeak(id), 'warn'),
      el('div', 'pu-cx-sub pu-letter', {}, t('codex.tiers')),
      tiers,
      note('crown', t('codex.signature', { name: signatureName(id) }), signatureDesc(id)),
      el('div', 'pu-cx-sub pu-letter', {}, t('codex.specs')),
      el('p', 'pu-cx-desc pu-ink-soft', {}, t('codex.specsNote')),
      specCards(id),
    );
  };

  /** Both tier-IV branches of a family: portrait, name, role, price, what changes, the ability. */
  const specCards = (id: TowerType): HTMLElement => {
    const box = el('div', 'pu-cx-specs', { 'data-testid': 'codex-specs' });
    for (const b of specializationsFor(id)) {
      const url = opts.specUrl?.(b.id) ?? null;
      const face = el('span', 'pu-cx-medal big pu-spec-medal');
      if (url) face.append(img(url, '', 'pu-cx-art pu-spec-art'));
      box.append(
        el(
          'section',
          'pu-card pu-spec-col',
          { 'data-testid': `codex-spec-${b.id}` },
          el(
            'div',
            'pu-spec-head',
            {},
            face,
            el('div', 'pu-spec-titles', {}, el('div', 'pu-cx-title pu-ink pu-spec-name', {}, specName(b.id)), el('div', 'pu-ink-soft pu-spec-role', {}, specRole(b.id)), price(b.cost)),
          ),
          el('p', 'pu-cx-desc pu-ink pu-spec-desc', {}, specDesc(b.id)),
          changeList(branchChanges(id, b, opts.towerRateMul?.(id))),
          el('div', 'pu-cx-sub pu-letter pu-spec-sub', {}, t('spec.unlocks')),
          abilityBlock(id, b, opts.towerRateMul?.(id)),
        ),
      );
    }
    return box;
  };

  const render = (): void => {
    const restoreFocus = retainFocus(sheet.body);
    for (const [id, b] of tabBtns) b.setAttribute('aria-selected', String(id === tab));
    const met = foes.filter((e) => seen(e.id)).length;
    count.textContent = tab === 'enemies' ? t('codex.met', { seen: met, n: foes.length }) : t('codex.towerCount', { n: towers.length });
    grid.replaceChildren();
    detail.replaceChildren();
    if (tab === 'enemies') {
      for (const e of foes) {
        const label = e.kind === 'elite' ? t('codex.elite.tile') : enemyName(e.id);
        grid.append(tile(e.id, label, e.kind === 'enemy' ? opts.enemyUrl(e.id) : null, !seen(e.id), e.kind === 'enemy' && e.isBoss));
      }
      const e = foes.find((x) => x.id === selected) ?? foes[0];
      foeDetail(e);
    } else {
      for (const tw of towers) grid.append(tile(tw.id, towerShortName(tw.id), opts.towerUrl(tw.id), false, false));
      towerDetail((towers.find((x) => x.id === selected) ?? towers[0]).id);
    }
    detail.scrollTop = 0;
    restoreFocus();
  };
  render();
  requestAnimationFrame(() => tabBtns.get(tab)?.focus({ preventScroll: true }));
  return sheet;
}
