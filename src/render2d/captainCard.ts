import { t } from '../i18n/index.ts';
import { HUD_FONT, loadHudFonts } from './hudFont.ts';
import { el, showDialog } from './ui/dom.ts';
import { resultAction } from './ui/resultAction.ts';
import './captainCard.css';

/** A keepsake of the displayed result. No player identity, score, seed or invitation. */
export interface CaptainResult {
  island: string;
  name: string;
  won: boolean;
  lives: number;
  lost: number;
  stars: number;
  wave: number;
  waves: number;
  gold: number;
  stopped: number;
  streak: number;
  rescue: boolean;
  endless: boolean;
}

export function captainTitle(r: CaptainResult) {
  if (r.won && r.lives === 1) return [t('end.lastLife'), t('end.lastLifeNote')];
  if (r.won && r.rescue) return [t('end.rescuer'), t('end.rescuerNote')];
  if (r.won && r.lost === 0) return [t('end.unyielding'), t('end.unyieldingNote')];
  if (!r.won && !r.endless && r.wave === r.waves)
    return [t('end.lastWatch'), t('end.lastWatchNote')];
  if (r.streak >= 3) return [t('end.surge'), t('end.surgeNote', { n: r.streak })];
  if (r.won) return [t('end.guardian'), t('end.guardianNote', { n: r.lives })];
  if (r.gold >= 200) return [t('end.treasurer'), t('end.treasurerNote', { n: r.gold })];
  if (r.stopped > 0) return [t('end.vanguard'), t('end.vanguardNote', { n: r.stopped })];
  return [t('end.lookout'), t('end.lookoutNote', { n: r.wave })];
}

function picture(path: string) {
  const img = new Image();
  img.src = '/art2d/ui/' + path + '.webp';
  return img.decode().then(() => img).catch(() => null);
}

async function postcard(r: CaptainResult, title: string, detail: string, result: string) {
  const [sea, island, ship, logo, star] = await Promise.all([
    picture('sea@0.5x'), picture('island-' + r.island), picture('ship'), picture('title/logo'),
    r.won ? picture('star') : null, loadHudFonts(),
  ]);
  const canvas = el('canvas', '', { width: 1200, height: 660 });
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#164e63';
  g.fillRect(0, 0, 1200, 660);
  if (sea) g.drawImage(sea, 0, 0, 1320, 660);
  const shade = g.createLinearGradient(0, 0, 1200, 0);
  shade.addColorStop(0, '#051b36ef');
  shade.addColorStop(.44, '#06273bc9');
  shade.addColorStop(.77, '#06384926');
  shade.addColorStop(1, '#06364e77');
  g.fillStyle = shade;
  g.fillRect(0, 0, 1200, 660);
  g.strokeStyle = '#ffdb87';
  g.lineWidth = 6;
  g.strokeRect(12, 12, 1176, 636);
  g.lineWidth = 2;
  g.strokeRect(23, 23, 1154, 614);
  g.lineJoin = g.lineCap = 'round';
  g.save();
  g.lineWidth = 5;
  g.setLineDash([11, 16]);
  g.strokeStyle = '#fff4bfda';
  g.beginPath();
  g.moveTo(660, 620);
  g.bezierCurveTo(650, 496, 829, 620, 889, 484);
  g.stroke();
  g.restore();
  const draw = (image: HTMLImageElement | null, x: number, y: number, w: number) => {
    if (!image) return;
    g.save();
    g.shadowColor = '#031a2fa6';
    g.shadowBlur = 18;
    g.shadowOffsetY = 12;
    g.drawImage(image, x, y, w, w * image.naturalHeight / image.naturalWidth);
    g.restore();
  };
  const line = (text: string, x: number, y: number, size: number, max: number, color: string) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 ' + size + 'px ' + HUD_FONT;
    const fit = size * Math.min(1, max / Math.max(1, g.measureText(text).width));
    g.font = '700 ' + fit + 'px ' + HUD_FONT;
    g.lineWidth = fit * .13;
    g.strokeStyle = '#112136';
    g.strokeText(text, x, y, max);
    g.fillStyle = color;
    g.fillText(text, x, y, max);
  };
  if (logo) draw(logo, 147, 47, 374);
  else line('Skyhold Isles', 334, 145, 62, 500, '#ffdc82');
  if (r.won) draw(island, 710, 146, 366);
  else draw(island, 681, 93, 425);
  draw(ship, 671, 484, 124);
  if (star) for (let i = 0; i < r.stars; i++) {
    const offset = i - (r.stars - 1) / 2;
    draw(star, 853 + 89 * offset, 40 + Math.abs(offset) * 16, 80);
  }
  line(title, 334, 319, 86, 564, '#ffdc82');
  line(detail, 334, 404, 35, 560, '#fff6df');
  line(result, 334, 541, 47, 548, '#a8f7df');
  line(r.name, 965, 562, 44, 375, '#fff6df');
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob =>
    blob ? resolve(blob) : reject(new Error('jpeg')), 'image/jpeg', .89));
}

export function showCaptainCard(r: CaptainResult) {
  if (document.querySelector('dialog.captain-card[open]')) return;
  const [title, detail] = captainTitle(r);
  const result = r.endless ? t('end.endlessWave', { n: r.wave }) :
    t(r.won ? 'end.victory' : 'end.defeat') + ' · ' + t('end.waveOf', { n: r.wave, total: r.waves });
  const alt = [r.name, result, title, detail, r.won ? t('common.starsOf3', { n: r.stars }) : ''].filter(Boolean).join(' · ');
  const dialog = el('dialog', 'captain-card', { 'aria-label': t('end.cardTitle') });
  const image = el('img', '', { alt, width: 1200, height: 660 });
  const close = resultAction('button', t('common.close'), 'close');
  close.autofocus = true;
  const status = el('div', '', { role: 'status' }, title);
  const actions = el('div', 'captain-actions', {}, close);
  dialog.append(status, actions);
  document.body.append(dialog);
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    if (image.src) URL.revokeObjectURL(image.src);
    dialog.remove();
  };
  showDialog(dialog);
  void postcard(r, title, detail, result).then(blob => {
    if (!dialog.open) return;
    image.src = URL.createObjectURL(blob);
    dialog.prepend(image);
    status.textContent = '';
    const filename = 'skyhold-isles-' + r.island + (blob.type === 'image/jpeg' ? '.jpg' : '.png');
    const save = resultAction('a', t('end.saveCard'), 'download');
    save.href = image.src;
    save.download = filename;
    actions.append(save);
    // Encode before the tap. Web Share needs an unspent user activation.
    if (!navigator.canShare || !navigator.share) return;
    const files = [new File([blob], filename, { type: blob.type })];
    if (!navigator.canShare({ files })) return;
    const share = resultAction('button', t('end.shareCard'), 'share');
    share.onclick = async () => {
      try {
        await navigator.share({ files, title: 'Skyhold Isles · ' + title });
      } catch (e) {
        if (!(e instanceof DOMException && e.name === 'AbortError')) status.textContent = t('end.saveInstead');
      }
    };
    actions.append(share);
  }).catch(() => { status.textContent = t('end.cardError'); });
}
