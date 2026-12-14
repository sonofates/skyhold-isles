// Build with node scripts/steamCapsules.mjs [output directory]. Only existing game art.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdir, writeFile } from 'node:fs/promises';
import { argv } from 'node:process';
import { join } from 'node:path';

const output = argv[2] ?? 'qa-out/capsules';
await mkdir(output, {recursive: true});
const asset = name => loadImage('public/art2d/' + name + '.webp');
const [sky, logo, wren] = await Promise.all(['ui/title/keyart','ui/title/logo','heroes/wren/portrait'].map(asset));
for (const [w, h] of [[920,430], [462,174], [184,69], [120,45]]) {
  const canvas = createCanvas(w,h);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  if (w === 920) {
    const height = w * sky.height / sky.width;
    ctx.drawImage(sky, 0, (h-height)*0.40, w, height);
    const width = w*0.47;
    ctx.drawImage(logo, w*0.025, h*0.14, width, width*logo.height/logo.width);
  } else {
    // A close profile and the two-line wordmark retain their silhouettes at 120 px.
    ctx.drawImage(sky, 0, 0, sky.width*0.42, sky.height*0.39, 0, 0, w, h);
    ctx.fillStyle = '#09365252';
    ctx.fillRect(0, 0, w, h);
    const d = h*1.43;
    ctx.drawImage(wren, -h*0.32, -h*0.13, d, d);
    const width = w*0.62;
    const height = width * logo.height / logo.width;
    ctx.drawImage(logo, w*0.38, (h-height)/2, width, height);
  }
  await writeFile(join(output, 'capsule-'+w+'x'+h+'.png'), canvas.toBuffer('image/png'));
}
