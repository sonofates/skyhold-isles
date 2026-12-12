// Run via qa/withPreview.py. Use --out=dir [--low] for reduced motion + low quality.
// Wait for drawn tiers on the same plot instead of sleeping through async texture uploads.
/* global window, document, Image, innerWidth, innerHeight */
import process from 'node:process';
import { Buffer } from 'node:buffer';
import console from 'node:console';
import { chromium } from 'playwright';
import fs from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const arg = (name) => process.argv.find((a) => a.startsWith('--' + name + '='))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4381';
const out = arg('out') ?? '/tmp/skyhold-towers';
fs.mkdirSync(out, { recursive: true });
const prefix = join(out, process.argv.includes('--low') ? 'low' : 'high');
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 2000, height: 1000 } });
const errors = [];
page.on('console', (m) => {
  if (/could not|error|fail/i.test(m.text())) console.log(m.text().slice(0, 170));
});
page.on('pageerror', (e) => errors.push(e.message));
try {
  const low = process.argv.includes('--low');
  await page.goto(base + '/2d.html?level=i46&desktop=1&lang=tr&quality=' + (low ? 'low' : 'high'));
  await page.waitForFunction(() => window.__p0?.spec && !document.getElementById('boot'), null, { timeout: 60000 });
  await page.waitForTimeout(700);
  const plot = await page.evaluate((low) => {
    const p = window.__p0;
    if (low) document.documentElement.classList.add('pu-reduce-motion');
    const plots = Array.from({ length: p.state().plots.count }, (_, i) => ({ i, ...p.plotScreen(i) }));
    return plots
      .filter((a) => a.x > 400 && a.x < 1600 && a.y > 275 && a.y < 720)
      .sort(
        (a, b) =>
          Math.min(...plots.filter((c) => c.i !== b.i).map((c) => Math.hypot(c.x - b.x, c.y - b.y))) -
          Math.min(...plots.filter((c) => c.i !== a.i).map((c) => Math.hypot(c.x - a.x, c.y - a.y)))
      )[0];
  }, low);
  console.log('plot', plot);
  const families = {
    archer: ['farwatch', 'swallow'],
    tesla: ['relay', 'stormheart'],
    cannon: ['honeycomb', 'bellfoundry'],
    frost: ['snowbell', 'rimeglass'],
    mortar: ['cinderkiln', 'cloudbreak'],
    ballista: ['loom', 'anchor'],
    beacon: ['tailwind', 'horizon'],
    barracks: ['gateward', 'briar'],
    sunlens: ['prism', 'flare'],
  };
  const all = [],
    images = [];
  const act = async (k, value) =>
    page.evaluate(
      ([k, plot, v]) => {
        const p = window.__p0;
        p.setGold(99999);
        const t = p.spec().towers[0];
        const cmd = { k, id: t?.id, plot, type: v, spec: v };
        const ok = p.replay.cmd(cmd);
        if (!ok) throw Error('rejected ' + JSON.stringify(cmd));
        p.replay.step(1);
      },
      [k, plot.i, value]
    );
  const shot = async (label) => {
    const tier = { I: 1, II: 2, III: 3 }[label.split(' ')[1]] ?? 4;
    await page.waitForFunction((t) => window.__p0.spec().art[0]?.tier === t, tier, { timeout: 45000 });
    await page.evaluate(() => window.__p0.replay.step(13));
    const a = await page.evaluate((low) => {
      if (low && !document.documentElement.classList.contains('pu-reduce-motion'))
        throw Error('Reduced motion was reset');
      return window.__p0.spec().art[0];
    }, low);
    assert(a && Math.max(Math.abs(a.dx), Math.abs(a.dy), Math.abs(a.dw)) < 0.01, JSON.stringify(a));
    all.push(a);
    const src = await page.evaluate((plot) => {
      const p = window.__p0;
      p.replay.step(1);
      const orig = [...document.querySelectorAll('canvas')].sort((a, b) => b.width - a.width)[0];
      const canvas = document.createElement('canvas');
      canvas.width = 216;
      canvas.height = 285;
      const k = orig.width / innerWidth,
        l = orig.height / innerHeight;
      canvas
        .getContext('2d')
        .drawImage(
          orig,
          (Math.round(plot.x) - 108) * k,
          (Math.round(plot.y) - 235) * l,
          216 * k,
          285 * l,
          0,
          0,
          216,
          285
        );
      return canvas.toDataURL().split(',')[1];
    }, plot);
    images.push([label, src]);
  };
  for (const [type, branches] of Object.entries(families)) {
    for (let i = 0; i < 2; i++) {
      await act('build', type);
      if (!i) {
        await shot(type + ' I');
      }
      await act('upgrade');
      if (!i) {
        await shot(type + ' II');
      }
      await act('upgrade');
      if (!i) {
        await shot(type + ' III');
      }
      await act('spec', branches[i]);
      await page.waitForFunction((id) => window.__p0.spec().art[0]?.specialization === id, branches[i], {
        timeout: 60000,
      }).catch(async (error) => {
        console.error(branches[i], await page.evaluate(() => [window.__p0.spec().art, window.__p0.textureWarmup()]));
        throw error;
      });
      await page.waitForTimeout(350);
      await shot(branches[i]);
      await act('sell');
    }
    console.log(type, 'ok');
  }
  for (const mono of [false, true]) {
    const data = await page.evaluate(
      async ([images, mono]) => {
        const c = document.createElement('canvas');
        c.width = 5 * 216;
        c.height = (images.length / 5) * 285;
        const g = c.getContext('2d');
        for (const [j, [title, src]] of images.entries()) {
          const img = new Image();
          img.src = 'data:image/png;base64,' + src;
          await img.decode();
          const x = (j % 5) * 216,
            y = Math.floor(j / 5) * 285;
          g.filter = mono ? 'grayscale(1)' : 'none';
          g.drawImage(img, x, y);
          g.fillStyle = '#201d1b';
          g.fillRect(x, y, 216, 24);
          g.fillStyle = '#fff';
          g.font = 'bold 14px sans-serif';
          g.fillText(title, x + 10, y + 17);
        }
        return c.toDataURL('image/jpeg', 0.96).split(',')[1];
      },
      [images, mono]
    );
    fs.writeFileSync(prefix + (mono ? '-mono' : '') + '.jpg', Buffer.from(data, 'base64'));
  }
  console.log(
    'frames',
    all.length,
    'flourishes',
    await page.evaluate(() => window.__p0.spec().flourishes),
    'errors',
    errors
  );
  fs.writeFileSync(prefix + '.json', JSON.stringify(all, null, 2));
  assert.equal(all.length, 45);
  assert.equal(new Set(all.map((a) => a.specialization).filter(Boolean)).size, 18);
  assert.equal(await page.evaluate(() => window.__p0.spec().flourishes), 18);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
