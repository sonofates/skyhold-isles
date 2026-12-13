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
export function landing(info: Invite, origin: string, sample = false) {
  const { code, attempts, wins } = info;
  const tr = info.locale === 'tr';
  const { island, label, title, message, owner } = words(info);
  const first = tr ? 'İlk kurtaran sen ol!' : 'Be the first to rescue it!';
  const more = tr ? 'Sen de kurtarabilir misin?' : 'Can you rescue it too?';
  const path = escape(origin);
  const page = sample ? '/sample/' + info.locale + '/' : '/play/' + code;
  const picture = sample ? page + 'card.jpg' : '/og/' + code + '.jpg';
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
<meta property="og:description" content="${message}">
<meta property="og:url" content="${path}${page}">
<meta property="og:image" content="${path}${picture}">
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
<p>${sample ? timer : message}</p>
${
  sample
    ? `<a class="gold" href="/2d.html?lang=${info.locale}">${tr ? 'Demoyu oyna' : 'Play the demo'}</a>`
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
<a class="gold" href="/2d.html?rescue=${code}">${tr ? 'Savunmayı devral' : 'Take command'}</a>
<a class="back" href="/2d.html">${tr ? 'Tüm adalar' : 'All islands'}</a>`
}
</div></section></main>${sample ? '' : '<script type="module" src="/counts.js"></script>'}</body>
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
  const { label, island, owner } = words(info);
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

  // Focus on the gate and the closest attackers. Distant units must not pull
  // the camera back to the whole island. Keep the real coordinates throughout.
  const px = (v: number) => width / 2 + v * layout.pxPerUnit;
  const py = (v: number) => height / 2 + v * layout.pxPerUnit;
  const gx = px(layout.goal.x),
    gy = py(layout.goal.z);
  const [fx, fy, fw, fh] = front?.rect ?? [gx - 105, gy - 132, 210, 185];
  const byDistance = (p: { x: number; z: number }) => (px(p.x) - gx) ** 2 + (py(p.z) - gy) ** 2;
  const actors = positions
    .map((p) => ({ ...p, u: px(p.x), v: py(p.z) }))
    .sort((a, b) => byDistance(a) - byDistance(b));
  const x = 567,
    y = 43,
    w = 590,
    h = 544;
  const pad = 32;
  let left = Math.min(gx - 110, fx - pad),
    right = Math.max(gx + 110, fx + fw + pad);
  let top = Math.min(gy - 158, fy - 70),
    bottom = Math.max(gy + 102, fy + fh + pad);
  const zoom = (l: number, r: number, t: number, b: number) => Math.min(1.65, w / (r - l), h / (b - t));
  for (const p of [...actors.filter((p) => !p.tower).slice(0, 2), ...actors.filter((p) => p.tower)]) {
    const l = Math.min(left, p.u - 64),
      r = Math.max(right, p.u + 64);
    const t = Math.min(top, p.v - (p.tower ? 130 : 84)),
      b = Math.max(bottom, p.v + 35);
    if (zoom(l, r, t, b) >= (p.tower ? 0.95 : 0.8)) {
      left = l;
      right = r;
      top = t;
      bottom = b;
    }
  }
  const scale = Math.max(w / width, h / height, zoom(left, right, top, bottom));
  const ox = x - Math.min(width * scale - w, Math.max(0, ((left + right) * scale - w) / 2));
  const oy = y - Math.min(height * scale - h, Math.max(0, ((top + bottom) * scale - h) / 2));
  const sizeOf = (p: (typeof actors)[number]) =>
    p.tower ? 126 : p.type === 'boss' ? 108 : p.type === 'brute' ? 83 : 68;
  const visible = (p: (typeof actors)[number]) => {
    const ax = ox + p.u * scale - x,
      ay = oy + p.v * scale - y,
      size = sizeOf(p);
    return ax >= size * 0.35 && ax <= w - size * 0.35 && ay >= size * 0.8 && ay <= h - 12;
  };
  const context =
    actors.some((p) => p.tower && !visible(p)) ||
    (scene.enemies.length > 0 && !actors.some((p) => !p.tower && visible(p)));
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
    for (const p of [...actors].sort((a, b) => a.v - b.v)) {
      const ax = dx + p.u * k,
        ay = dy + p.v * k;
      const size = mini ? (p.tower ? 33 : 12) : sizeOf(p);
      fit(p.key, ax - size / 2, ay - size * 0.9, size, size);
    }
    ctx.restore();
    ctx.strokeStyle = '#ffda8b';
    ctx.lineWidth = mini ? 3 : 6;
    ctx.stroke();
  }
  view(x, y, w, h, scale, ox, oy, false);
  if (context) {
    // Put the overview in the least occupied corner. Show all actual towers
    // even when the last stand and the player's defenses are far apart.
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
        actors.reduce((n, p) => n + (overlaps(p.u, p.v - 30, 46) ? (p.tower ? 20 : 1) : 0), 0)
      );
    };
    const { cx, cy } = corners.sort((a, b) => cost(a) - cost(b))[0];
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
