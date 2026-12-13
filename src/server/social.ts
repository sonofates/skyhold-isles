import { islandOwner, SHOW_TOTALS_AT } from '../challenge/profile.ts';
import { Buffer } from 'node:buffer';
import { getLevelById } from '../data/levels2d/index.ts';
import { DATA_TR } from '../i18n/dataTr.ts';
import { DEMO_IDS } from '../challenge/ids.ts';
import type { details } from './challenges.ts';

type Invite = Awaited<ReturnType<typeof details>>;
declare const __CARD__: Record<string, string>;
const decode = (key: string) => Buffer.from(__CARD__[key], 'base64');
const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function words(info: Invite) {
  const tr = info.locale === 'tr';
  const owner = islandOwner(info);
  const number = DEMO_IDS.indexOf(info.island) + 1;
  const island = (tr && DATA_TR.islands[info.island]?.name) || getLevelById(info.island)!.name;
  const label = tr
    ? 'Ada ' + number + ' · ' + info.wave + '. dalga'
    : 'Island ' + number + ' · Wave ' + info.wave;
  const title = tr ? 'Bu adayı kurtar' : 'Rescue this island';
  const message = tr
    ? 'Kale düşmeden ' + info.seconds + ' saniye önce komutayı al.'
    : 'Take command ' + info.seconds + ' seconds before the keep falls.';
  return { island, label, title, message, owner };
}
export function landing(info: Invite, origin: string) {
  const { code, attempts, wins } = info;
  const tr = info.locale === 'tr';
  const { island, label, title, message, owner } = words(info);
  const first = tr ? 'İlk kurtaran sen ol!' : 'Be the first to rescue it!';
  const more = tr ? 'Sen de kurtarabilir misin?' : 'Can you rescue it too?';
  const path = escape(origin);
  const og = escape(owner + ' · ' + title + ' | Skyhold Isles');
  return `<!doctype html>
<html lang="${tr ? 'tr' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${og}</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="Skyhold Isles">
<meta property="og:title" content="${og}">
<meta property="og:description" content="${message}">
<meta property="og:url" content="${path}/play/${code}">
<meta property="og:image" content="${path}/og/${code}.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:locale" content="${tr ? 'tr_TR' : 'en_US'}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${og}">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/main.css">
</head>
<body><main class="rescue-page">
<section class="rescue-card">
<img class="crest" src="/art2d/ui/title/logo.webp" alt="Skyhold Isles">
<img class="islet" src="/art2d/ui/island-${info.island}.webp" alt="">
<div class="story">
<div class="eyebrow">${escape(island)} · ${label}</div>
<h1>${title}</h1>
<strong>${escape(owner)}</strong>
<p>${message}</p>
<div class="counts" data-code="${code}" data-threshold="${SHOW_TOTALS_AT}" aria-live="polite">
<span id="first" ${attempts >= SHOW_TOTALS_AT || wins > 0 ? 'hidden' : ''}>${first}</span>
<span id="more" ${attempts >= SHOW_TOTALS_AT || wins === 0 ? 'hidden' : ''}>${more}</span>
<span id="totals" ${attempts < SHOW_TOTALS_AT ? 'hidden' : ''}>
<span>${tr ? '' : 'Attempts '}<b id="attempts">${attempts < SHOW_TOTALS_AT ? '' : attempts}</b>${tr ? ' deneme' : ''}</span>
<span>${tr ? '' : 'Wins '}<b id="wins">${attempts < SHOW_TOTALS_AT ? '' : wins}</b>${tr ? ' zafer' : ''}</span>
</span></div>
<a class="gold" href="/2d.html?rescue=${code}">${tr ? 'Savunmayı devral' : 'Take command'}</a>
<a class="back" href="/2d.html">${tr ? 'Tüm adalar' : 'All islands'}</a>
</div></section></main><script type="module" src="/counts.js"></script></body>
</html>`;
}

// Fredoka's Latin and Latin Extended subsets lack ş Ş ğ Ğ İ. Use the same
// companion face as the HUD instead of a platform-dependent system fallback.
export const cardFont = (size: number) => '700 ' + size + 'px Fredoka, FredokaTR';
let registered = false;
export async function card(info: Invite) {
  const { createCanvas, loadImage, GlobalFonts } = await import('@napi-rs/canvas');
  if (!registered) {
    GlobalFonts.register(decode('latin'), 'Fredoka');
    GlobalFonts.register(decode('ext'), 'Fredoka');
    if (!GlobalFonts.register(decode('tr'), 'FredokaTR')) throw Error('Missing Fredoka TR');
    registered = true;
  }
  const { scene, island: id } = info;
  const tr = info.locale === 'tr';
  const { title, label, island, owner } = words(info);
  const layout = getLevelById(id)!.layout2d!;
  const [width, height] = layout.imageSize;
  const front = layout.gates?.find((g) => g.role === 'goal')?.front;
  const positions = [
    ...scene.towers.map((t) => ({ ...t, key: t.type + t.tier, tower: true })),
    ...scene.enemies.map((e) => ({ ...e, key: e.type, tower: false })),
  ];
  const keys = new Set(['sky', 'logo', 'heart', 'gold', id, ...positions.map((p) => p.key)]);
  if (front) keys.add(front.art);
  const images = Object.fromEntries(
    await Promise.all([...keys].map(async (k) => [k, await loadImage(decode(k))] as const)),
  );
  const canvas = createCanvas(1200, 630);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(images.sky, 0, 0, 1200, 630);
  const shade = ctx.createLinearGradient(0, 0, 1200, 630);
  shade.addColorStop(0, '#09233af5');
  shade.addColorStop(0.6, '#092e46ea');
  shade.addColorStop(1, '#073e5366');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1200, 630);
  ctx.strokeStyle = '#ffda8bb0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(18, 18, 1164, 594, 36);
  ctx.stroke();
  const fit = (key: string, x: number, y: number, w: number, h: number) => {
    const img = images[key],
      scale = Math.min(w / img.width, h / img.height);
    ctx.drawImage(
      img,
      x + (w - img.width * scale) / 2,
      y + (h - img.height * scale) / 2,
      img.width * scale,
      img.height * scale,
    );
  };

  // Keep the gate and the nearest approaching enemies in frame, projected
  // using the exact map origin and world scale used by the live renderer.
  const px = (v: number) => width / 2 + v * layout.pxPerUnit;
  const py = (v: number) => height / 2 + v * layout.pxPerUnit;
  const gx = px(layout.goal.x),
    gy = py(layout.goal.z);
  const dist = (a: { x: number; z: number }) => (px(a.x) - gx) ** 2 + (py(a.z) - gy) ** 2;
  const near = [...scene.enemies].sort((a, b) => dist(a) - dist(b)).slice(0, 7);
  const xs = [gx, ...near.map((e) => px(e.x))],
    ys = [gy, ...near.map((e) => py(e.z))];
  const left = Math.min(...xs) - 120,
    right = Math.max(...xs) + 130;
  const top = Math.min(...ys) - 155,
    bottom = Math.max(...ys) + 88;
  const x = 590,
    y = 58,
    w = 552,
    h = 514;
  const scale = Math.max(w / width, h / height, Math.min(1.12, w / (right - left), h / (bottom - top)));
  const ox = x - Math.min(width * scale - w, Math.max(0, ((left + right) * scale) / 2 - w / 2));
  const oy = y - Math.min(height * scale - h, Math.max(0, ((top + bottom) * scale) / 2 - h / 2));
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 30);
  ctx.clip();
  ctx.drawImage(images[id], ox, oy, width * scale, height * scale);
  if (front) {
    const [fx, fy, fw, fh] = front.rect;
    ctx.drawImage(images[front.art], ox + fx * scale, oy + fy * scale, fw * scale, fh * scale);
  }
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = 4;
  ctx.shadowColor = '#24182ade';
  for (const p of positions.sort((a, b) => a.z - b.z)) {
    const size = p.tower ? 95 : p.type === 'boss' ? 103 : p.type === 'brute' ? 72 : 59;
    const ax = ox + px(p.x) * scale,
      ay = oy + py(p.z) * scale;
    fit(p.key, ax - size / 2, ay - size * 0.91, size, size);
  }
  ctx.restore();
  ctx.strokeStyle = '#ffda8b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 30);
  ctx.stroke();

  ctx.shadowColor = '#031728';
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 3;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const text = (value: string, line: number, size: number, color: string, start = 62, limit = 496) => {
    ctx.font = cardFont(size);
    const fitted = Math.min(size, Math.floor((size * limit) / Math.max(1, ctx.measureText(value).width)));
    if (fitted < size) ctx.font = cardFont(fitted);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#172038';
    ctx.fillStyle = color;
    ctx.strokeText(value, start, line, limit);
    ctx.fillText(value, start, line, limit);
  };
  fit('logo', 60, 48, 254, 132);
  text(owner, 229, 44, '#ffdc86');
  text(title, 302, 65, '#fff4d4');
  text(island, 378, 38, '#baffea');
  text(label + ' · ' + info.seconds + (tr ? ' sn' : 's'), 427, 32, '#ffffff');
  fit('heart', 61, 484, 59, 59);
  fit('gold', 279, 484, 59, 59);
  text(scene.lives + (tr ? ' can' : scene.lives === 1 ? ' life' : ' lives'), 516, 34, '#fff4d4', 132, 134);
  text(scene.gold + (tr ? ' altın' : ' gold'), 516, 34, '#ffdb7b', 350, 198);

  for (const quality of [88, 80, 72, 62, 50]) {
    const jpeg = canvas.toBuffer('image/jpeg', quality);
    if (jpeg.length < 250000) return new Uint8Array(jpeg);
  }
  throw Error('OG image exceeded the byte budget');
}
