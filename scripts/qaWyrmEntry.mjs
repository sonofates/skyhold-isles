// python3 qa/withPreview.py --port=4693 node scripts/qaWyrmEntry.mjs
// Use the real frame clock through the final wave. Replaying hundreds of
// one-frame steps here would benchmark queued WebGL submits instead of play.
/* global window, document, localStorage, requestAnimationFrame, performance */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { log } from 'node:console';
import process from 'node:process';
import { chromium } from 'playwright';

const arg = k => process.argv.find(a => a.startsWith('--' + k + '='))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4693';
const out = arg('out') ?? '.review';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const rows = [];
try {
  for (const [direct, quality] of [[true, 'high'], [false, 'high'], [false, 'high'], [false, 'high'], [false, 'low']]) {
    const page = await browser.newPage({
      viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      if (m.text().includes('[art2d] enemy art')) errors.push(m.text());
    });
    await page.addInitScript(() => {
      for (const k of ['coach', 'towerhint', 'spechint']) localStorage.setItem('skyhold2d_' + k + '_v1', 'done');
    });
    await page.goto(base + '/2d.html?level=i54&lang=tr&hero=bran&desktop=0&quality=' + quality);
    await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 65000 });
    await page.waitForTimeout(800);
    const row = await page.evaluate(async direct => {
      const p = window.__p0;
      p.freeze(true);
      p.setLives(200);
      let world, entered;
      p.replay.probe(w => {
        world = w;
        p.replay.probe(null);
      });
      p.replay.step(1);
      const final = world.level.waves.length;
      world.events.on('enemySpawned', e => {
        if (e.enemyType === 'dune_wyrm') entered = performance.now();
      });
      if (direct) p.skipToWave(final);
      else {
        p.skipToWave(final - 1);
        // Clear only the preceding wave, then use the same next-wave call as the horn.
        p.replay.probe(w => {
          if (w.waveSystem.currentWaveOneBased !== final - 1) return;
          for (const e of w.enemyPool.items) if (e.active) e.hp = 0;
        });
        p.freeze(false);
        const until = performance.now() + 55000;
        while (world.waveSystem.state !== 'betweenWaves') {
          if (performance.now() > until || world.waveSystem.currentWaveOneBased === final) throw Error('Missed intermission');
          await new Promise(r => requestAnimationFrame(r));
        }
        p.replay.probe(null);
        if (!world.startNextWave()) throw Error('Failed to call final wave');
      }
      p.freeze(false);
      const start = performance.now();
      const frames = [];
      let last = start;
      while (!entered || performance.now() - entered < 3000) {
        if (performance.now() - start > 50000) throw Error('No Wyrm');
        await new Promise(r => requestAnimationFrame(r));
        const now = performance.now();
        frames.push([now, now - last]);
        last = now;
      }
      p.freeze(true);
      const stats = values => {
        const sorted = values.map(v => v[1]).sort((a, b) => a - b);
        return { frames: sorted.length, p95: +sorted[Math.ceil(sorted.length * 0.95) - 1].toFixed(1),
          max: +sorted.at(-1).toFixed(1), over250: sorted.filter(t => t > 250).length };
      };
      const s = p.state();
      return { wave: world.waveSystem.currentWaveOneBased, pips: s.feel.bossBar.pips, quality: s.quality,
        arrivalMs: Math.round(entered - start), total: stats(frames),
        arrival: stats(frames.filter(([t]) => t >= entered - 2000)), uploads: p.textureWarmup?.() };
    }, direct);
    log(direct ? 'skip' : 'horn', JSON.stringify({ ...row, errors }));
    rows.push({ direct, ...row, errors });
    writeFileSync(out + '/wyrm-entry.json', JSON.stringify(rows, null, 2));
    assert.equal(row.wave, 22);
    assert.equal(row.pips, 3);
    assert.equal(row.quality, quality);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
