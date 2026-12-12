// python3 qa/withPreview.py --port=4693 node qa/qaRewards.mjs --workers=1
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const arg = key => process.argv.find(a => a.startsWith('--' + key + '='))?.split('=')[1];
const base = arg('base') ?? 'http://127.0.0.1:4381';
const out = arg('out') ?? '.review/rewards';
mkdirSync(out, { recursive: true });
const problems = [];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const only = arg('only');
const run = id => !only || only.includes(id);
let page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
page.on('pageerror', error => problems.push(error.message));
const wait = (ms = 650) => page.waitForTimeout(ms);
const shot = name => page.screenshot({ path: out + '/' + name + '.jpg', type: 'jpeg', quality: 90 });
const open = async (level, lang = 'tr', numbers = true, earned = 0) => {
  await page.goto(base + '/2d.html?hero=bran&desktop=0&lang=' + lang + '&level=' + level + '&earned=' + earned + '&numbers=' + Number(numbers) + '#numbers=' + Number(numbers));
  await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90000 });
  await wait();
};
const state = () => page.evaluate(() => window.__p0.state());
const seedFixture = () => {
  // One isolated Playwright context. Do not carry a completed run's XP, level
  // or newly earned unlocks into the control run or the old-save fixtures.
  if (location.pathname !== '/2d.html') return;
  localStorage.clear();
  sessionStorage.clear();
  for (const key of ['coach', 'spechint', 'towerhint']) localStorage.setItem('skyhold2d_' + key + '_v1', 'done');
  const earned = Number(new URLSearchParams(location.search).get('earned'));
  if (earned) {
    const ids = Array.from({ length: 55 }, (_, i) => i ? 'i' + String(i).padStart(2, '0') : 'l1c');
    const bestStars = ids.map((_, i) => Math.max(0, Math.min(3, earned - 3 * i)));
    localStorage.setItem('skyhold_isles_progress2d_v1', JSON.stringify({
      ids, progress: { version: 2, unlockedLevelIndex: Math.ceil(earned / 3), bestStars, clears: bestStars.map(s => Number(!!s)),
        bestLives: bestStars.map(s => s ? 19 : 0), challengeClears: ids.map(() => []), workshop: { treasury: 1 } },
    }));
  }
  localStorage.setItem('skyhold_isles_settings_v1', JSON.stringify({ damageNumbers: location.hash !== '#numbers=0' }));
};
await page.addInitScript(seedFixture);
try {
  if (run('4')) {
    await open('i54');
    await page.evaluate(() => {
      const p = window.__p0;
      p.freeze(true);
      p.setLives(200);
      p.skipToWave(21);
    });
    await wait(2000);
    await page.evaluate(() => {
      const p = window.__p0;
      p.skipToWave(22);
      p.replay.probe(w => { window.live = w; });
      // One render per call. Batch the approach to avoid filling the GPU queue with
      // intermediate frames before measuring the HUD, especially under SwiftShader.
      p.replay.step(1);
      const delay = window.live.level.waves[21].groups.find(g => g.enemyType === 'dune_wyrm').startDelay;
      p.replay.step(Math.max(1, Math.ceil(delay * 10) - 1));
      for (let i = 0; i < 10 && !p.state().feel.bossBar.shown; i++) p.replay.step(1);
      p.replay.step(20);
      p.freeze(false);
    });
    await wait(1250);
    for (const [width, height] of [[844, 390], [667, 375], [932, 430]]) {
      await page.setViewportSize({ width, height });
      await wait(450);
      const { bar, toast } = await page.evaluate(() => ({ bar: window.__p0.state().feel.bossBar, toast: window.__p0.newFoe()?.rect }));
      console.log(width, { bar, toast });
      await shot('i54-' + width);
      assert.equal(bar.pips, 3);
      assert.ok(toast && bar.slot.x - bar.slot.w / 2 > toast.x + toast.w);
    }
    await page.evaluate(() => window.__p0.freeze(true));
    for (const target of [2, 1, 0, 1]) {
      const result = await page.evaluate(n => {
        const p = window.__p0;
        const enemies = () => window.live.enemyPool.items.filter(e => e.active && e.hp > 0);
        const head = enemies().find(e => e.type === 'dune_wyrm');
        if (n < head.linkedAlive) enemies().find(e => e.type === 'wyrm_coil').hp = 0;
        else head.hp = head.maxHp * 0.49;
        p.replay.step(3);
        return { count: enemies().filter(e => e.type === 'wyrm_coil').length, bar: p.state().feel.bossBar };
      }, target);
      console.log('coil', result);
      assert.equal(result.count, target);
      assert.equal(result.bar.pips, target);
    }
    await shot('i54-molt');
    await page.setViewportSize({ width: 844, height: 390 });
  }

  if (run('5')) for (const level of ['i31', 'i38']) {
    const runs = [];
    for (const enabled of [true, false]) {
      await open(level, enabled ? 'tr' : 'en', enabled);
      await page.evaluate(() => {
        const p = window.__p0;
        p.freeze(true);
        p.replay.restart();
        p.setGold(9000);
        p.setLives(120);
        for (let plot = 0; plot < 24; plot++) p.replay.cmd({ k: 'build', type: ['archer', 'cannon', 'frost'][plot % 3], plot });
        p.replay.probe(w => {
          window.live = w;
          window.damage = 0;
          w.events.on('enemyHit', e => { window.damage += e.damage; });
          p.replay.probe(null);
        });
        p.skipToWave(12);
        p.replay.step(1);
      });
      await wait(1200);
      const sample = async (count, capture) => page.evaluate(({ count, capture }) => {
        const p = window.__p0;
        const m = window.stats ??= { before: 0, after: 0, frames: 0, peak: 0 };
        for (let i = 0; i < count; i++) {
          p.replay.step(2);
          const d = p.state().damagePopups;
          m.before += d.pairs.before;
          m.after += d.pairs.after;
          m.peak = Math.max(m.peak, d.active);
          m.frames++;
          if (capture && d.pairs.before >= 6 && d.active >= 6) break;
        }
        return m;
      }, { count, capture });
      const first = await sample(100, enabled);
      if (enabled) await shot(level + '-lanes');
      const stats = await sample(130 - first.frames, false);
      const final = await page.evaluate(() => {
        const p = window.__p0;
        const sampleHash = window.live.exportReplay().summary.stateHash;
        for (let step = 0; step < 80 && window.live.outcome === 'ongoing'; step++) p.replay.step(60);
        const replay = window.live.exportReplay();
        return { ...replay.summary, damage: window.damage, sampleHash, hero: replay.hero, seed: replay.seed };
      });
      assert.notEqual(final.outcome, 'ongoing');
      console.log(level, enabled, JSON.stringify({ stats, final }));
      if (enabled) assert.ok(stats.before > 0 && stats.after <= stats.before * 0.2);
      else assert.equal(stats.peak, 0);
      runs.push(final);
    }
    assert.deepEqual(runs[0], runs[1]);
  }

  if (run('6')) for (const level of ['l1c', 'i09']) {
    await open(level, level === 'l1c' ? 'tr' : 'en');
    await page.evaluate(() => {
      const p = window.__p0;
      p.freeze(true);
      if (location.search.includes('i09')) document.documentElement.classList.add('pu-reduce-motion');
      p.replay.probe(w => {
        window.live = w;
        for (let i = 0; i < 2; i++) w.events.emit('waveCompleted', { waveIndex: i, bonus: 0 });
        p.replay.probe(null);
      });
      p.replay.step(1);
    });
    assert.equal((await state()).honors.progress, 0);
    await page.evaluate(() => {
      window.live.events.emit('waveCompleted', { waveIndex: 2, bonus: 0 });
      window.__p0.replay.step(1);
    });
    const start = (await state()).honors.progress;
    assert.ok(level === 'i09' ? start === 1 : start > 0 && start < 1);
    await wait();
    await page.evaluate(() => window.__p0.replay.step(35));
    console.log(level, (await state()).honors);
    assert.equal((await state()).honors.count, level === 'l1c' ? 8 : 4);
    await shot(level + '-streak');
    await page.evaluate(() => {
      const ev = window.live.events;
      ev.emit('enemyLeaked', { enemyType: 'grunt', livesLost: 1, x: 0, y: 0, z: 0 });
      ev.emit('waveCompleted', { waveIndex: 3, bonus: 0 });
      window.__p0.replay.step(2);
    });
    assert.equal((await state()).honors.progress, 1);
    await page.evaluate(() => window.__p0.replay.restart());
    assert.equal((await state()).honors.progress, 0);
  }
  if (run('6')) for (const [level, cap] of [['i25', 48], ['i26', 56], ['i27', 50]]) {
    await open(level);
    const result = await page.evaluate(() => {
      const p = window.__p0;
      p.freeze(true);
      p.replay.probe(w => { window.live = w; p.replay.probe(null); });
      p.replay.step(1);
      const ev = window.live.events;
      let waveIndex = 0;
      const clear = () => ev.emit('waveCompleted', { waveIndex: waveIndex++, bonus: 0 });
      const leak = () => ev.emit('enemyLeaked', { enemyType: 'grunt', livesLost: 1, x: 0, y: 0, z: 0 });
      const step = frames => { p.replay.step(frames); return p.state().honors; };
      const before = p.state().pan;
      clear(); clear();
      const two = step(1);
      leak(); clear(); clear(); clear();
      const broken = step(1);
      clear();
      const start = step(1);
      const settled = step(20);
      leak(); clear(); clear(); clear(); clear();
      const again = step(1);
      return { two, broken, start, settled, again, before, after: p.state().pan, fx: p.ambient() };
    });
    assert.equal(result.two.progress, 0);
    assert.equal(result.broken.progress, 0);
    assert.ok(result.start.progress > 0);
    assert.equal(result.settled.progress, 1);
    assert.ok(result.settled.count > 0);
    assert.deepEqual(result.settled, result.again);
    assert.deepEqual(result.before, result.after);
    assert.ok(result.fx.activeParticles <= cap);
    await shot(level + '-streak');
    await page.evaluate(() => window.__p0.replay.restart());
    assert.equal((await state()).honors.progress, 0);
    console.log(level, result.settled, result.fx.activeParticles, cap);
  }
  if (run('7')) {
    for (const [earned, lang] of [[34, 'tr'], [35, 'en'], [60, 'tr'], [90, 'en']]) {
      await page.goto(base + '/2d.html?screen=workshop&desktop=0&earned=' + earned + '&lang=' + lang);
      const strip = page.getByTestId('ws2d-honors');
      await strip.waitFor({ timeout: 30000 });
      await strip.scrollIntoViewIfNeeded();
      await wait();
      const n = [35, 60, 90].filter(k => earned >= k).length;
      console.log('workshop', earned, (await strip.innerText()).replaceAll('\n', ' '));
      await shot('workshop-' + earned);
      assert.equal(await strip.locator('.earned').count(), n);
      assert.equal(await strip.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && [...e.querySelectorAll('img')].every(i => i.naturalWidth > 0)), true);
      if (earned === 90) {
        const refund = page.getByTestId('ws2d-refund');
        await refund.tap();
        await refund.tap();
        await wait();
        assert.ok(await refund.isDisabled());
        assert.equal(await strip.locator('.earned').count(), n);
      }
      const level = earned === 34 ? 'i01' : earned === 35 ? 'i02' : earned === 60 ? 'i09' : 'i19';
      await open(level, lang, true, earned);
      await wait(1000);
      const keep = (await state()).keepHonors;
      console.log(level, keep);
      await shot(level + '-stars-' + earned);
      assert.deepEqual(keep, ['royal', 'roof'].slice(0, n));
      if (earned === 90) {
        await page.evaluate(() => window.__p0.forceEnd('won'));
        await page.waitForFunction(() => !!window.__p0.state().end);
        await wait(2900);
        const skip = page.locator('[data-testid$="-skip"]').filter({ hasText: /^Skip$/ }).first();
        if (await skip.isVisible()) await skip.tap();
        await wait(2200);
        assert.equal(await skip.isVisible(), false);
        await shot('victory-seal');
        assert.equal((await state()).end.seal, true);
        await page.evaluate(() => { window.__p0.replay.restart(); window.__p0.forceEnd('lost'); });
        await page.waitForFunction(() => !!window.__p0.state().end);
        assert.equal((await state()).end.seal, false);
      }
    }

    // The 90th star arrives on the board just won, even without reloading.
    await page.close();
    page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    page.on('pageerror', error => problems.push(error.message));
    await page.addInitScript(seedFixture);
    await page.goto(base + '/2d.html?level=i29&hero=bran&desktop=1&earned=89&lang=tr');
    await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90000 });
    await wait(1500);
    await shot('i29-desktop');
    await page.evaluate(() => window.__p0.forceEnd('won'));
    await page.waitForFunction(() => !!window.__p0.state().end?.seal, null, { timeout: 20000 });
    await wait(3100);
    const skip = page.locator('[data-testid$="-skip"]').first();
    if (await skip.isVisible()) await skip.click();
    await wait(2100);
    const stars = await page.evaluate(() => JSON.parse(localStorage.getItem('skyhold_isles_progress2d_v1')).progress.bestStars.reduce((sum, n) => sum + n, 0));
    console.log('desktop i29', { stars, seal: (await state()).end.seal });
    assert.equal(stars, 90);
    await shot('victory-desktop');
  }
  assert.deepEqual(problems, []);
} finally {
  if (problems.length) console.log(problems);
  await browser.close();
}
