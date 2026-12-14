import type { EnemyType } from '../../core/types.ts';
import type { LevelDef } from '../../data/levels/types.ts';
import { enemyName, towerShortName, type TowerAvailable } from '../../i18n/data.ts';
import { getLocale, t } from '../../i18n/index.ts';
import { WAVE_COUNTERS } from '../../i18n/waveCounters.ts';
import { hardOverlaps, hardShapes } from '../fullBleed.ts';
import type { Rect } from '../uiLayout.ts';
import type { Game2D } from '../game2d.ts';
import './waveTip.css';

export function firstAppearances(level: LevelDef): EnemyType[][] {
  const seen = new Set<EnemyType>();
  return level.waves.map(wave => {
    const fresh: EnemyType[] = [];
    for (const { enemyType, count } of wave.groups) {
      if (count <= 0 || seen.has(enemyType)) continue;
      seen.add(enemyType);
      fresh.push(enemyType);
    }
    return fresh;
  });
}

export function counterLine(type: EnemyType, available: TowerAvailable): string {
  const [en, tr, ...options] = WAVE_COUNTERS[type];
  const tower = options.find(available);
  const tip = getLocale() === 'tr' ? tr : en;
  return enemyName(type) + ' · ' + tip + (tower ? ' (' + towerShortName(tower) + ')' : '');
}

// The horn can move to either side of the screen or above the path. Keep
// the dismissible briefing away from it, the first target and the gates.
function positionTip(tip: HTMLButtonElement, game: Game2D) {
  const { width: w, height: h, top } = tip.getBoundingClientRect();
  const shapes = hardShapes(game.level.layout2d!);
  const { hornBox, buttons, plaque, banner, info } = game.dock;
  const gap = 8;
  const center = (innerWidth - w) / 2;
  let best = Infinity;
  for (const y of [top, banner.y + banner.h + gap, Math.max(top, hornBox.y + hornBox.h + gap), innerHeight - h - 82]) {
    if (y < top || y + h > innerHeight - 70) continue;
    for (const x of [center, gap, innerWidth - w - gap, buttons.x - w - gap]) {
      if (x < gap || x + w > innerWidth - gap) continue;
      if ([hornBox, buttons, banner, plaque, info].some(b => x < b.x + b.w + gap && x + w + gap > b.x &&
          y < b.y + b.h + gap && y + h + gap > b.y)) continue;
      const hits = hardOverlaps(shapes, game.map.fit, { x, y, w, h });
      const score = hits.reduce((s, o) => s + (o.kind === 'road' ? 1 : o.kind === 'plot' && o.index !== 0 ? 10 : 1000), 0);
      if (score < best) {
        tip.style.left = (x + w / 2) + 'px';
        tip.style.marginTop = (y - top) + 'px';
        best = score;
      }
    }
  }
}

export function mountWaveTip() {
  const brief = document.createElement('button');
  brief.type = 'button';
  brief.className = 'route-tip';
  brief.setAttribute('aria-live', 'polite');
  brief.hidden = true;
  document.body.append(brief);
  let dismissed = -1;
  let index = -1;
  let dock: Game2D['dock'] | undefined;
  let rect: Rect | null = null;
  let fresh: EnemyType[][] | undefined;
  brief.onclick = () => {
    dismissed = index;
    brief.hidden = true;
  };
  return (game: Game2D, visible: boolean) => {
    const ws = game.world.waveSystem;
    const next = ws.state === 'preFirstWave' ? 0 : ws.currentWaveIndex + 1;
    if (!visible || dismissed === next || game.ringOpen || game.stepper.paused ||
        (ws.state !== 'preFirstWave' && ws.state !== 'betweenWaves')) {
      brief.hidden = true;
      return null;
    }
    if (index !== next) {
      index = next;
      const available: TowerAvailable = type => !game.world.isTowerBanned(type) && !game.world.isTowerLocked(type);
      const routes: Record<string, string> = {
        i03: available('cannon') ? t('hint.armorRoute') : '',
        i05: available('archer') ? t('hint.flightRoute') : '',
        i07: t('hint.crossings'),
      };
      const lines = (fresh ??= firstAppearances(game.level))[index]?.map(type => counterLine(type, available)) ?? [];
      if (index === 0 && routes[game.level.id]) lines.unshift(routes[game.level.id]);
      brief.textContent = lines.length ? lines.join('\n') + '  ×' : '';
      dock = undefined;
    }
    brief.hidden = !brief.textContent;
    if (!brief.hidden && dock !== game.dock) {
      dock = game.dock;
      brief.style.marginTop = '';
      positionTip(brief, game);
      const { x, y, width, height } = brief.getBoundingClientRect();
      rect = { x, y, w: width, h: height };
    }
    return brief.hidden ? null : rect;
  };
}
