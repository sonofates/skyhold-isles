import { AIR_GOLD, CHARTS, STOPS, abandon, availableChart, choose, crossing, destinations, launch, score,
  ticket, underway, voyageModifiers } from '../../data/expedition.ts';
import { runStartingGold } from '../../data/runModifiers.ts';
import { earnedSteamAchievementIds } from '../../platform/achievements.ts';
import { islandName } from '../../i18n/data.ts';
import { t } from '../../i18n/index.ts';
import { el, img, KIT, medal, plank, sealBadge, starsRow } from './dom.ts';
import type { MetaContext } from './metaScreens.ts';
import { canPlayEndless } from './modes2d.ts';
import { updateExpedition2D } from './progress2d.ts';
import { navigateWithVeil } from './transition2d.ts';
import { playableStop, voyageEnabled, voyageHref } from './voyageRun.ts';
import './voyage.css';

function badges(ctx: MetaContext): HTMLElement {
  const { progress: p, levels } = ctx;
  const earned = new Set(earnedSteamAchievementIds(p, levels));
  const list = el('div', 'pu-v-badges', {}, el('strong', '', {}, t('voyage.goals')));
  const add = (id: string, icon: string, label: string, target?: string, endless = false): void => {
    const done = earned.has(id);
    const link = target && !done && playableStop(p, target, levels);
    const row = el(link ? 'button' : 'div', 'pu-v-goal' + (done ? ' earned' : ''),
      { 'data-testid': 'goal-' + id, 'data-earned': String(done) },
      sealBadge(icon), el('span', '', {}, label), done ? img(KIT.confirm, t('voyage.done')) : null);
    if (link) {
      const index = levels.findIndex(l => l.id === target);
      row.append(el('span', 'pu-v-arrow', { 'aria-hidden': true }, '›'));
      row.addEventListener('click', () => navigateWithVeil(location.pathname + '?screen=brief&island=' + index
        + (endless ? '&pick=endless' : '&diff=normal')));
    }
    list.append(row);
  };
  const skyhold = levels.find(l => l.id === 'i09');
  if (skyhold) add('EXP_I09_MASTERY', 'crown', t('voyage.crown', { name: islandName(skyhold) }), skyhold.id);
  const endless = levels.find(l => playableStop(p, l.id, levels) && canPlayEndless(l.id, p, levels));
  add('ENDLESS_BRONZE_MEDAL', 'endless', t('voyage.bronze'), endless?.id, true);
  const final = levels.find(l => l.id === 'i54' && playableStop(p, l.id, levels));
  const frontier = final ?? levels.find((l, i) => l.id >= 'i46' && l.id <= 'i54' && playableStop(p, l.id, levels)
    && !p.clears[i]) ?? levels[Math.min(p.unlockedLevelIndex, levels.length - 1)];
  if (frontier) add('BOSS_I54_CLEARED', 'islands',
    t(final ? 'voyage.finale' : 'voyage.frontier', { name: islandName(frontier) }), frontier.id);
  add('EXP_FIRST_CLEAR', 'trophy', t('voyage.first'));
  add('EXP_TWO_ROUTES', 'medal', t('voyage.two'));
  return list;
}

export function voyagePage(ctx: MetaContext, redraw: () => void): HTMLElement {
  const { progress: p, levels } = ctx;
  const e = p.expedition;
  const v = e?.last;
  const scores = Object.values(e?.records ?? {});
  const active = v && underway(v);
  const accessible = (id: string): boolean => playableStop(p, id, levels);
  const next = availableChart(e, accessible);
  const chart = CHARTS[v?.chart ?? next];
  const root = el('div', 'pu-voyage pu-ink', { 'data-testid': 'voyage' });
  const notice = el('div', 'pu-v-error', { role: 'alert' });
  function saved(ok: boolean): void {
    if (!ok) {
      notice.textContent = t('voyage.failed');
      return;
    }
    ctx.onChange();
    redraw();
  }
  const head = el('div', 'pu-v-head', {}, el('strong', '', {}, t('voyage.title')),
    el('span', '', {}, t('voyage.routes', { n: scores.length })),
    el('span', '', {}, img(KIT.star), t('voyage.best', { n: Math.max(0, ...scores) })));
  root.append(head, notice);
  if (chart) {
    const trail = el('div', 'pu-v-trail');
    chart.forEach((stop, i) => {
      const chosen = v?.route[i] ?? (stop.length === 1 ? stop[0] : undefined);
      const island = levels.find(l => l.id === chosen && accessible(l.id));
      const current = !!active && i === v.stars.length;
      const marker = medal(island ? ctx.thumb(island) : null, 'calc(var(--s) * 5.2)', current);
      if (!island) marker.append(el('b', 'pu-letter', {}, '?'));
      trail.append(el('div', 'pu-v-mark' + (current ? ' current' : ''), { title: island && islandName(island) },
        marker, v?.stars[i] ? starsRow(v.stars[i]) : el('span', '', {}, String(i + 1))));
    });
    root.append(trail);
  }
  const actions = el('div', 'pu-v-actions');
  if (active && e) {
    const stops = destinations(v);
    const choices = el('div', 'pu-v-choices');
    root.append(el('strong', '', {}, t('voyage.stop', { n: v.stars.length + 1 }),
      stops.length > 1 ? t('common.sep') + t('voyage.pick') : ''), choices);
    for (const id of stops) {
      const island = levels.find(l => l.id === id && accessible(id));
      if (!island) continue;
      const { air, bonus } = crossing(v, id);
      const gold = runStartingGold(island.startingGold, voyageModifiers(v, id));
      const name = islandName(island);
      const sail = plank(v.route.length > v.stars.length ? t('voyage.resume')
        : stops.length === 1 ? t('voyage.sail') : t(air ? 'voyage.risk' : 'voyage.safe'),
        { kind: 'primary', testid: 'voyage-play-' + id });
      sail.setAttribute('aria-label', name + t('common.sep') + sail.textContent);
      sail.addEventListener('click', () => {
        const selected = choose(e, id);
        if (!selected || !updateExpedition2D((current, fresh) =>
          current && ticket(current.last) === ticket(v) && voyageEnabled(fresh) && playableStop(fresh, id)
            ? choose(current, id) : null)) {
          saved(false);
          return;
        }
        navigateWithVeil(voyageHref(selected.last));
      });
      choices.append(el('div', 'pu-v-option', {},
        el('div', 'pu-v-destination', {}, medal(ctx.thumb(island), 'calc(var(--s) * 5.8)'),
          el('div', '', {}, el('strong', '', {}, name),
            el('span', '', {}, img(KIT.gold), t('voyage.gold', { n: gold })))),
        air ? t('voyage.riskNote', { n: AIR_GOLD }) : bonus ? t('voyage.extra', { n: bonus })
          : stops.length > 1 ? t('voyage.safeNote') : null, sail));
    }
    if (!choices.childElementCount) choices.append(t('voyage.unavailable'));
    const quit = plank(t('voyage.quit'), { kind: 'small', testid: 'voyage-abandon' });
    quit.addEventListener('click', () => {
      const yes = plank(t('voyage.yes'), { kind: 'small', testid: 'voyage-confirm' });
      const no = plank(t('voyage.no'), { kind: 'small', testid: 'voyage-cancel' });
      yes.addEventListener('click', () => saved(updateExpedition2D(current =>
        current && underway(current.last) && ticket(current.last) === ticket(v) ? abandon(current) : null)));
      no.addEventListener('click', () => { actions.replaceChildren(quit); quit.focus(); });
      actions.replaceChildren(t('voyage.ask'), no, yes);
      no.focus();
    });
    actions.append(quit);
  } else {
    root.append(el('strong', 'pu-v-result', { 'data-testid': 'voyage-result' },
      !v ? t('voyage.intro') : v.stars.length === STOPS ? t('voyage.complete') + t('common.sep')
        + t('voyage.total', { n: score(v) }) : t('voyage.closed', { n: v.stars.length })));
    const start = plank(t(e ? 'voyage.next' : 'voyage.start'), { kind: 'primary', testid: 'voyage-start', icon: 'play' });
    start.addEventListener('click', () => saved(updateExpedition2D((current, fresh) =>
      voyageEnabled(fresh) ? launch(current, crypto.randomUUID(), id => playableStop(fresh, id)) : null)));
    actions.append(next < 0 ? t('voyage.unavailable') : start);
  }
  root.append(el('div', 'pu-ink-soft', {}, t('voyage.rules')), actions);
  const goals = badges(ctx);
  if (active) {
    const toggle = plank(t('voyage.goals'), { kind: 'small', testid: 'voyage-badges' });
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      const show = !goals.isConnected;
      toggle.setAttribute('aria-expanded', String(show));
      if (show) {
        root.append(goals);
        goals.scrollIntoView({ block: 'nearest' });
      } else goals.remove();
    });
    root.append(el('div', 'pu-v-actions', {}, toggle, actions));
  } else root.append(goals);
  return root;
}
