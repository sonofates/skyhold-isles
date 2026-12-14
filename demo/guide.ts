import type { Game2D } from '../src/render2d/game2d.ts';
import { getTowerTierStats } from '../src/data/towers.ts';
import { hardOverlaps, hardShapes } from '../src/render2d/fullBleed.ts';

// The horn can move to either side of the screen or above the path. Keep
// the dismissible briefing away from it, the first target and the gates.
function positionTip(tip: HTMLButtonElement, game: Game2D) {
  const { width: w, height: h, top } = tip.getBoundingClientRect();
  const shapes = hardShapes(game.level.layout2d!);
  const { hornBox, buttons } = game.dock;
  const gap = 8;
  const center = (innerWidth - w) / 2;
  let best = Infinity;
  for (const y of [top, Math.max(top, hornBox.y + hornBox.h + gap), innerHeight - h - 82]) {
    if (y < top || y + h > innerHeight - 70) continue;
    for (const x of [center, gap, innerWidth - w - gap, buttons.x - w - gap]) {
      if (x < gap || x + w > innerWidth - gap) continue;
      if ([hornBox, buttons].some(b => x < b.x + b.w + gap && x + w + gap > b.x &&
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

export function buildGuide(tr: boolean) {
  const marker = document.createElement('div');
  marker.className = 'build-focus';
  const confirm = document.createElement('button');
  confirm.className = 'gold build-confirm';
  marker.hidden = confirm.hidden = true;
  document.body.append(marker, confirm);
  const brief = document.createElement('button');
  brief.className = 'route-tip';
  const tips: Record<string, string> = {
    i03: tr ? '3. dalgada zırhlılar geliyor. Viraja bir Top kur.' : 'Armor arrives in wave 3. Put a Cannon on the bend.',
    i05: tr ? '2. dalgada uçanlar geliyor. Hava hattına Okçu kur.' : 'Flyers arrive in wave 2. Place an Archer under their flight path.',
    i07: tr ? 'İki geçit var. İkisini de gören bir yere kule kur.' : 'Two crossings. Build where a tower can cover both.',
  };
  brief.onclick = () => brief.remove();
  brief.hidden = true;
  document.body.append(brief);
  let tipDock: Game2D['dock'] | undefined;
  let warned = false;
  let active = false;
  return {
    guard(game: Game2D) {
      if (active) return false;
      if (warned) return true;
      warned = active = true;
      const panel = document.createElement('dialog');
      panel.className = 'rescue-card';
      const heading = document.createElement('h1');
      heading.textContent = tr ? 'Henüz savunman yok. Önce kule kuralım mı?' : 'No defense yet, build first?';
      const back = document.createElement('button');
      back.className = 'gold';
      back.textContent = tr ? 'Geri dön' : 'Go back';
      back.onclick = () => {
        active = false;
        panel.close();
      };
      const start = document.createElement('button');
      start.className = 'back';
      start.textContent = tr ? 'Yine de başla' : 'Start anyway';
      start.onclick = () => panel.close('start');
      panel.append(heading, back, start);
      panel.onclose = () => {
        active = false;
        panel.remove();
        if (panel.returnValue === 'start') game.command({ k: 'wave' });
      };
      document.body.append(panel);
      panel.showModal();
      return false;
    },
    frame(game: Game2D) {
      const type = game.ring.selectedBuild;
      const visible = !game.stepper.paused && !active;
      if (brief.isConnected) {
        const tip = tips[game.level.id];
        if (!tip || game.world.waveSystem.state !== 'preFirstWave') brief.remove();
        else {
          brief.hidden = !visible || game.ringOpen;
          if (!brief.textContent) brief.textContent = tip + '  ×';
          if (!brief.hidden && tipDock !== game.dock) {
            tipDock = game.dock;
            brief.style.marginTop = '';
            positionTip(brief, game);
          }
        }
      }
      const first = visible && !game.world.towers.length && game.world.waveSystem.state === 'preFirstWave';
      marker.hidden = !first || !!type;
      confirm.hidden = !visible || !type;
      if (first && !type) {
        const point = game.buildRingOpen ? game.buildTokenScreen('archer') : game.plotScreen(0);
        if (!point) marker.hidden = true;
        else {
          const size = game.buildRingOpen ? 53 : 44;
          marker.style.cssText = 'width:'+size+'px;height:'+size+'px;left:'+point.x+'px;top:'+point.y+'px';
        }
      }
      if (type && visible) {
        const price = getTowerTierStats(type, 1).upgradeCost;
        const label = (tr ? 'Kur' : 'Build') + ' · ' + price;
        if (confirm.textContent !== label) confirm.textContent = label;
        const { x, y } = game.ring.buildCentre;
        confirm.style.left = x + 'px';
        confirm.style.top = y + 'px';
        confirm.onclick ??= () => game.confirmBuild();
      }
    },
  };
}
