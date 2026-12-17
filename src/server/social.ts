import { islandOwner, SHOW_TOTALS_AT } from '../challenge/profile.ts';
import { Buffer } from 'node:buffer';
import { getLevelById } from '../data/levels2d/index.ts';
import { DATA_TR } from '../i18n/dataTr.ts';
import { DEMO_IDS } from '../challenge/ids.ts';
import type { details } from './challenges.ts';

type Invite = Awaited<ReturnType<typeof details>>;
declare const __CARD__: Record<string, string>;
declare const __CARD_VERSION__: string;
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
export function landing(info: Invite, origin: string, sample = false) {
  const { code, attempts, wins } = info;
  const tr = info.locale === 'tr';
  const { island, label, title, message, owner } = words(info);
  const first = tr ? 'İlk kurtaran sen ol!' : 'Be the first to rescue it!';
  const more = tr ? 'Sen de kurtarabilir misin?' : 'Can you rescue it too?';
  const path = escape(origin);
  const page = sample ? '/sample/' + info.locale + '/' : '/play/' + code;
  const picture = (sample ? page + 'card.jpg' : '/og/' + code + '.jpg') + '?v=' + __CARD_VERSION__;
  const challenge = tr ? 'Ben kurtaramadım. Sen kurtarabilir misin?' : "I couldn't save it. Can you?";
  const attribution = info.displayName && info.displayName !== 'Kaptan' ? ' — ' + info.displayName : '';
  const timer = tr ? 'Kalenin düşmesine ' + info.seconds + ' sn' : 'Keep falls in ' + info.seconds + ' s';
  const og = escape(timer + ' · ' + owner + ' | Skyhold Isles');
  return `<!doctype html>
<html lang="${tr ? 'tr' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${og}</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="Skyhold Isles">
<meta property="og:title" content="${og}">
<meta property="og:description" content="${escape(challenge + attribution)}">
<meta property="og:url" content="${path}${page}">
<meta property="og:image" content="${path}${picture}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:locale" content="${tr ? 'tr_TR' : 'en_US'}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${og}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${path}${picture}">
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
<p>${sample ? timer : message}</p>
${
  sample
    ? `<a class="gold demo-action" href="/2d.html?lang=${info.locale}">${tr ? 'Demoyu oyna' : 'Play the demo'}</a>`
    : `
<div class="counts" data-code="${code}" data-threshold="${SHOW_TOTALS_AT}" aria-live="polite">
<span id="first" ${attempts >= SHOW_TOTALS_AT || wins > 0 ? 'hidden' : ''}>${first}</span>
<span id="more" ${attempts >= SHOW_TOTALS_AT || wins === 0 ? 'hidden' : ''}>${more}</span>
<span id="totals" ${attempts < SHOW_TOTALS_AT ? 'hidden' : ''}>
<span>${tr ? '' : 'Attempts '}<b id="attempts">${attempts < SHOW_TOTALS_AT ? '' : attempts}</b>${
        tr ? ' deneme' : ''
      }</span>
<span>${tr ? '' : 'Wins '}<b id="wins">${attempts < SHOW_TOTALS_AT ? '' : wins}</b>${
        tr ? ' zafer' : ''
      }</span>
</span></div>
<a class="gold demo-action" href="/2d.html?rescue=${code}">${tr ? 'Savunmayı devral' : 'Take command'}</a>
<a class="back demo-action" href="/2d.html">${tr ? 'Tüm adalar' : 'All islands'}</a>`
}
</div></section></main>${sample ? '' : '<script type="module" src="/counts.js"></script>'}</body>
</html>`;
}

// Use only the handoff. Advancing the sim for a better picture would change
// which towers, lives and attackers the recipient actually takes over.
export function rescueFrame({ scene, island }: Pick<Invite, 'scene' | 'island'>) {
  const layout = getLevelById(island)!.layout2d!;
  const [width, height] = layout.imageSize;
  const px = (v: number) => width / 2 + v * layout.pxPerUnit;
  const py = (v: number) => height / 2 + v * layout.pxPerUnit;
  const gx = px(layout.goal.x),
    gy = py(layout.goal.z);
  const [fx, fy, fw, fh] = layout.gates?.find((g) => g.role === 'goal')?.front?.rect ?? [
    gx - 105,
    gy - 132,
    210,
    185,
  ];
  const x = 567,
    y = 43,
    w = 590,
    h = 544;
  const actors = [
    ...scene.towers.map((t) => ({ ...t, key: t.type + t.tier, tower: true, size: 126 })),
    ...scene.enemies.map((e) => ({
      ...e,
      key: e.type,
      tower: false,
      size: e.type === 'boss' ? 108 : e.type === 'brute' ? 83 : 68,
    })),
  ]
    .map((p) => ({ ...p, u: px(p.x), v: py(p.z) }))
    .sort((a, b) => a.v - b.v);
  // Compare bounded crops with the keep fully inside the frame. Include both
  // pan limits and the centre. Prefer closer threats, towers and detail on ties.
  const minScale = Math.max(0.66, w / width, h / height);
  const maxScale = Math.max(minScale, Math.min(1.65, (w - 48) / fw, (h - 48) / fh));
  const near = actors
    .filter((p) => !p.tower)
    .sort((a, b) => (a.u - gx) ** 2 + (a.v - gy) ** 2 - ((b.u - gx) ** 2 + (b.v - gy) ** 2));
  const towers = actors.filter((p) => p.tower);
  const origins = (extent: number, start: number, size: number, span: number, k: number) => {
    const lo = Math.max(0, (start + size) * k + 24 - span);
    const hi = Math.min(extent * k - span, start * k - 24);
    return Array.from({ length: 11 }, (_, i) => (lo + hi) / 2 + ((hi - lo) * (i - 5)) / 10);
  };
  let best = -Infinity,
    scale = minScale,
    ox = 0,
    oy = 0;
  const inFrame = (p: (typeof actors)[number], k: number, dx: number, dy: number) => {
    const ax = dx + p.u * k - x,
      ay = dy + p.v * k - y;
    return (
      ax >= p.size * 0.5 + 5 &&
      ax <= w - p.size * 0.5 - 5 &&
      ay >= p.size * 0.9 + 5 &&
      ay <= h - p.size * 0.1 - 5
    );
  };
  for (let i = 0; i <= 16; i++) {
    const k = minScale + ((maxScale - minScale) * i) / 16;
    const xs = origins(width, fx, fw, w, k),
      ys = origins(height, fy, fh, h, k);
    for (const left of xs)
      for (const top of ys) {
        const dx = x - left,
          dy = y - top;
        let count = 0,
          proximity = 0,
          built = 0;
        for (let j = 0; j < near.length; j++)
          if (inFrame(near[j], k, dx, dy)) {
            count++;
            proximity += 1 / (j + 1);
          }
        for (const p of towers) if (inFrame(p, k, dx, dy)) built++;
        const balance = Math.abs(left - xs[5]) / w + Math.abs(top - ys[5]) / h;
        const score = count * 1000 + proximity * 10 + built * 3 + k - balance * 0.1;
        if (score > best) {
          best = score;
          scale = k;
          ox = dx;
          oy = dy;
        }
      }
  }
  const visible = actors.filter((p) => inFrame(p, scale, ox, oy));
  const needOverview =
    towers.some((p) => !visible.includes(p)) || (near.length > 0 && !visible.some((p) => !p.tower));
  let overview;
  if (needOverview) {
    const mw = 232,
      mh = (mw * height) / width;
    const corners = [x + 14, x + w - mw - 14].flatMap((cx) =>
      [y + h - mh - 14, y + 14].map((cy) => ({ cx, cy })),
    );
    const cost = ({ cx, cy }: (typeof corners)[number]) => {
      const overlaps = (u: number, v: number, r: number) =>
        ox + u * scale >= cx - r &&
        ox + u * scale <= cx + mw + r &&
        oy + v * scale >= cy - r &&
        oy + v * scale <= cy + mh + r;
      return (
        (overlaps(gx, gy, 108) ? 1000 : 0) +
        visible.reduce((n, p) => n + (overlaps(p.u, p.v - 30, 46) ? (p.tower ? 20 : 1) : 0), 0)
      );
    };
    const { cx, cy } = corners.sort((a, b) => cost(a) - cost(b))[0];
    overview = { cx, cy, mw, mh };
  }
  const incoming = near.length - visible.filter((p) => !p.tower).length;
  return { actors, visible, scale, ox, oy, x, y, w, h, overview, incoming };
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
  const { label, island, owner } = words(info);
  const layout = getLevelById(id)!.layout2d!;
  const [width, height] = layout.imageSize;
  const front = layout.gates?.find((g) => g.role === 'goal')?.front;
  const frame = rescueFrame(info);
  const { actors, visible, scale, ox, oy, x, y, w, h, overview, incoming } = frame;
  const [fx, fy, fw, fh] = front?.rect ?? [0, 0, 0, 0];
  const keys = new Set(['sky', 'logo', 'heart', 'gold', id, ...actors.map((p) => p.key)]);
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

  function view(
    vx: number,
    vy: number,
    vw: number,
    vh: number,
    k: number,
    dx: number,
    dy: number,
    mini: boolean,
  ) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(vx, vy, vw, vh, mini ? 15 : 28);
    ctx.clip();
    ctx.drawImage(images[id], dx, dy, width * k, height * k);
    if (front) ctx.drawImage(images[front.art], dx + fx * k, dy + fy * k, fw * k, fh * k);
    ctx.shadowOffsetY = mini ? 1 : 4;
    ctx.shadowBlur = mini ? 1 : 5;
    ctx.shadowColor = '#24182ade';
    for (const p of mini ? actors : visible) {
      const ax = dx + p.u * k,
        ay = dy + p.v * k;
      const size = mini ? (p.tower ? 33 : 12) : p.size;
      fit(p.key, ax - size / 2, ay - size * 0.9, size, size);
    }
    ctx.restore();
    ctx.strokeStyle = '#ffda8b';
    ctx.lineWidth = mini ? 3 : 6;
    ctx.stroke();
  }
  view(x, y, w, h, scale, ox, oy, false);
  if (overview) {
    const { cx, cy, mw, mh } = overview;
    view(cx, cy, mw, mh, mw / width, cx, cy, true);
  }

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
  fit('logo', 60, 43, 206, 109);
  if (incoming > 0) {
    const label = tr ? 'düşman yolda' : incoming === 1 ? 'enemy incoming' : 'enemies incoming';
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(280, 49, 254, 99, 23);
    const red = ctx.createLinearGradient(0, 49, 0, 148);
    red.addColorStop(0, '#bd3b29');
    red.addColorStop(1, '#771d25');
    ctx.fillStyle = red;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffc877';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.shadowOffsetY = 2;
    text('+' + incoming, 81, 49, '#ffebac', 407, 220);
    text(label, 123, 26, '#fff7dc', 407, 227);
    ctx.restore();
  }
  text(owner, 192, 39, '#ffdc86', 61, 470);
  text(tr ? 'Kalenin düşmesine' : 'Keep falls in', 269, 70, '#fff4d4', 58, 480);
  text(info.seconds + (tr ? ' sn' : ' s'), 360, 111, '#ffab56', 57, 485);
  text(island, 454, 34, '#baffea', 61, 470);
  text(label, 495, 27, '#ffffff');
  fit('heart', 62, 532, 42, 42);
  fit('gold', 258, 532, 42, 42);
  text(
    scene.lives + (tr ? ' can' : scene.lives === 1 ? ' life' : ' lives'),
    555,
    27,
    scene.lives <= 5 ? '#ff7373' : '#fff4d4',
    114,
    130,
  );
  text(scene.gold + (tr ? ' altın' : ' gold'), 555, 27, '#ffdb7b', 310, 198);

  for (const quality of [88, 80, 72, 62, 50]) {
    const jpeg = canvas.toBuffer('image/jpeg', quality);
    if (jpeg.length < 250000) return new Uint8Array(jpeg);
  }
  throw Error('OG image exceeded the byte budget');
}
