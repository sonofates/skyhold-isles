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
function words(info: Invite, tr: boolean) {
  const number = DEMO_IDS.indexOf(info.island) + 1;
  const island = (tr && DATA_TR.islands[info.island]?.name) || getLevelById(info.island)!.name;
  const label = tr
    ? 'Ada ' + number + ' · ' + info.wave + '. dalga'
    : 'Island ' + number + ' · Wave ' + info.wave;
  const title = tr ? 'Bu adayı kurtar' : 'Rescue this island';
  const message = tr
    ? 'Kale düşmeden 15 saniye önce komutayı al.'
    : 'Take command 15 seconds before the keep falls.';
  return { island, label, title, message };
}
export function landing(info: Invite, tr: boolean, origin: string) {
  const { code, attempts, wins } = info;
  const { island, label, title, message } = words(info, tr);
  const path = escape(origin);
  const og = escape(title + ' · ' + island + ' | Skyhold Isles');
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
<meta property="og:image" content="${path}/og/${code}.png?lang=${tr ? 'tr' : 'en'}">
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
<p>${message}</p>
<div class="counts" data-code="${code}" aria-live="polite">
<span>${tr ? '' : 'Attempts '}<b id="attempts">${attempts}</b>${tr ? ' deneme' : ''}</span>
<span>${tr ? '' : 'Wins '}<b id="wins">${wins}</b>${tr ? ' zafer' : ''}</span>
</div>
<a class="gold" href="/2d.html?rescue=${code}">${tr ? 'Savunmayı devral' : 'Take command'}</a>
<a class="back" href="/2d.html">${tr ? 'Tüm adalar' : 'All islands'}</a>
</div></section></main><script type="module" src="/counts.js"></script></body>
</html>`;
}

let registered = false;
export async function card(info: Invite, tr: boolean) {
  const { createCanvas, loadImage, GlobalFonts } = await import('@napi-rs/canvas');
  if (!registered) {
    GlobalFonts.register(decode('latin'), 'Fredoka');
    GlobalFonts.register(decode('ext'), 'Fredoka');
    registered = true;
  }
  const canvas = createCanvas(1200, 630);
  const ctx = canvas.getContext('2d');
  const [bg, logo, island] = await Promise.all(['sky', 'logo', info.island].map((k) => loadImage(decode(k))));
  const ratio = Math.max(1200 / bg.width, 630 / bg.height);
  ctx.drawImage(bg, 0, 0, bg.width * ratio, bg.height * ratio);
  const shade = ctx.createLinearGradient(0, 0, 1200, 320);
  shade.addColorStop(0, '#09233afa');
  shade.addColorStop(0.56, '#092e46eb');
  shade.addColorStop(1, '#073e535e');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1200, 630);
  ctx.strokeStyle = '#ffda8bb0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(20, 20, 1160, 590, 35);
  ctx.stroke();
  ctx.shadowColor = '#021f2edd';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 14;
  const fit = (img: typeof logo, x: number, y: number, w: number, h: number) => {
    const scale = Math.min(w / img.width, h / img.height);
    ctx.drawImage(
      img,
      x + (w - img.width * scale) / 2,
      y + (h - img.height * scale) / 2,
      img.width * scale,
      img.height * scale,
    );
  };
  fit(logo, 60, 57, 305, 147);
  fit(island, 665, 66, 480, 478);
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 2;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const text = (value: string, y: number, size: number, color: string) => {
    ctx.font = '700 ' + size + 'px Fredoka';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1e2233';
    ctx.fillStyle = color;
    ctx.strokeText(value, 71, y, 603);
    ctx.fillText(value, 71, y, 603);
  };
  const w = words(info, tr);
  text(w.label, 265, 36, '#ffcf72');
  text(w.title, 344, 76, '#fff8d9');
  text(w.island, 427, 50, '#ffe098');
  text(tr ? 'Son 15 saniye senin!' : 'The last 15 seconds are yours!', 536, 36, '#abf5eb');
  return new Uint8Array(canvas.toBuffer('image/png'));
}
