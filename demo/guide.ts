import type { Game2D } from '../src/render2d/game2d.ts';
import { getTowerTierStats } from '../src/data/towers.ts';
import { mountWaveTip } from '../src/render2d/ui/waveTip.ts';

export function buildGuide(tr: boolean) {
  const marker = document.createElement('div');
  marker.className = 'build-focus';
  const confirm = document.createElement('button');
  confirm.className = 'demo-action gold build-confirm';
  marker.hidden = confirm.hidden = true;
  document.body.append(marker, confirm);
  const waveTip = mountWaveTip();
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
      back.className = 'demo-action gold';
      back.textContent = tr ? 'Geri dön' : 'Go back';
      back.onclick = () => {
        active = false;
        panel.close();
      };
      const start = document.createElement('button');
      start.className = 'demo-action back';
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
      waveTip(game, visible && game.world.outcome === 'ongoing');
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
