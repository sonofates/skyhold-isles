// python3 qa/withPreview.py --port=4693 node qa/qaPilots.mjs --workers=1
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const arg = key => process.argv.find(a => a.startsWith('--' + key + '='))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4381';
const out = arg('out') ?? '.review/pilots';
mkdirSync(out, { recursive: true });
const problems = [];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const lang of ['tr', 'en']) {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    page.on('pageerror', error => problems.push(error.message));
    const wait = () => page.waitForTimeout(650);
    const shot = async name => {
      await wait();
      await page.screenshot({ path: out + '/' + lang + '-' + name + '.jpg', type: 'jpeg', quality: 88 });
    };
    const open = async level => {
      await page.goto(base + '/2d.html?hero=bran&desktop=0&lang=' + lang + '&level=' + level);
      await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90000 });
      await wait();
    };
    const state = () => page.evaluate(() => window.__p0.state());
    const tap = async p => { await page.touchscreen.tap(p.x, p.y); await wait(); };
    await page.addInitScript(() => localStorage.setItem('skyhold2d_coach_v1', 'done'));
    await open('l1c');
    await page.evaluate(() => {
      const p = window.__p0;
      p.setGold(600);
      p.replay.cmd({ k: 'build', type: 'archer', plot: 7 });
      p.replay.probe(w => {
        w.waveSystem.currentWaveIndex = 3;
        w.waveSystem.state = 'betweenWaves';
        w.waveSystem.interWaveTimer = 65;
        p.replay.probe(null);
      });
      p.replay.step(1);
    });
    await shot('air-current');
    await tap(await page.evaluate(() => window.__p0.plotScreen(12)));
    const menu = (await state()).ring;
    assert.equal(menu.plot, 12);
    await tap(menu.tokens[0]);
    await shot('air-added');
    assert.ok((await state()).ring.rangeShown);

    // Play a real flyer wave twice. The shortened lives budget only speeds up the loss.
    await open('i03');
    for (const run of [1, 2]) {
      const log = await page.evaluate(() => {
        const p = window.__p0;
        p.setLives(6);
        p.skipToWave(11);
        const leaks = {};
        p.replay.probe(w => {
          w.events.on('enemyLeaked', e => {
            const r = leaks[e.enemyType] ??= { count: 0, lives: 0 };
            r.count++;
            r.lives += e.livesLost;
          });
          p.replay.probe(null);
        });
        for (let i = 0; i < 75 && p.state().outcome === 'ongoing'; i++) p.replay.step(10);
        p.replay.step(30);
        return leaks;
      });
      await page.waitForFunction(() => !!window.__p0.state().end, null, { timeout: 15000 });
      const { end, retryLoss } = await state();
      console.log(lang, run, JSON.stringify({ log, tip: end.tip, retryLoss }));
      await shot('defeat-' + run);
      assert.ok(end.tip);
      assert.equal(end.tip.lives, Math.max(...Object.values(log).map(x => x.lives)));
      assert.equal(end.tip.count, log[end.tip.enemy].count);
      if (run === 1) await tap(end.buttons.find(b => b.action === 'retry'));
      else assert.equal(retryLoss.current, log[retryLoss.enemy].lives);
    }

    await page.evaluate(() => {
      const ids = ['l1c', 'i01', 'i02', 'i03', 'i04', 'i05'];
      localStorage.setItem('skyhold_isles_progress2d_v1', JSON.stringify({
        ids, progress: { version: 2, unlockedLevelIndex: 5, bestStars: [3,3,2,2,2,0], clears: [1,1,1,1,1,0],
          bestLives: [18,18,16,16,16,0], challengeClears: ids.map(() => []) },
      }));
    });
    for (const [index, rule] of [[2, 'quietGuns'], [3, 'thaw'], [4, 'staticFree']]) {
      await page.goto(base + '/2d.html?screen=brief&island=' + index + '&desktop=0&lang=' + lang);
      const hint = page.getByTestId('brief2d-rematch');
      await hint.waitFor({ timeout: 20000 });
      assert.equal(await hint.getAttribute('data-rule'), rule);
      await page.getByTestId('brief2d-ch-' + rule).tap();
      await shot('i0' + index + '-rematch');
    }
    await page.close();
  }
  assert.deepEqual(problems, []);
} finally {
  await browser.close();
}
