// One Chromium / one page. All 46 campaign battles, real routing/save/story hooks, accelerated
// through the existing QA stepper. Extra gold/lives isolate renderer/flow coverage from balance;
// npm run qa:bot -- --jobs=2 exercises the unmodified economy separately.
// node --import tsx qa/pass3Flow.mjs --base=http://127.0.0.1:4482
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { LEVELS_2D } from '../src/data/levels2d/index.ts';
import { chapterOf } from '../src/data/chapters.ts';
import { runEnemyTypes } from '../src/render2d/enemyArtSet.ts';

const arg = (k, d) => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const base = arg('base', 'http://127.0.0.1:4482');
const out = 'docs/pass3/results/flow';
const shots = 'docs/pass3/shots/flow';
mkdirSync(out, { recursive: true });
mkdirSync(shots, { recursive: true });
const report = { method: 'Real campaign routes and save; QA accelerated frames, extra gold and topped-up lives. Balance verified separately.', islands: [], cards: [], errors: [], failures: [] };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await page.addInitScript(() => performance.setResourceTimingBufferSize(5000));
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
page.on('pageerror', e => report.errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
page.on('response', r => { if (r.status() >= 400) report.errors.push(`${r.status()} ${r.url()}`); });
page.on('requestfailed', r => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') report.errors.push(`${r.failure()?.errorText} ${r.url()}`); });
const shot = name => page.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 65, timeout: 60000 });
const click = id => page.locator(`[data-testid="${id}"]`).click({ force: true });
const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyhold_isles_progress2d_v1')));
const flush = () => writeFileSync(`${out}/campaign.json`, JSON.stringify(report, null, 2));
async function cards() {
  for (let tries = 0; tries < 16; tries++) {
    await page.waitForTimeout(220);
    const ids = ['story2d-next', 'ending2d-next', 'roll2d-skip', 'chapter2d-next', 'chapter2d-map', 'chapter2d-go', 'campaign2d-go'];
    const id = await page.evaluate(ids => ids.find(id => {
      const e = document.querySelector(`[data-testid="${id}"]`);
      return e && e.getBoundingClientRect().width && !e.closest('.closing');
    }), ids);
    if (!id) break;
    report.cards.push({ island: new URL(page.url()).searchParams.get('level'), id, text: (await page.locator('body').innerText()).slice(0, 900) });
    if (id === 'ending2d-next' && !report.endingShot) { await shot('ending'); report.endingShot = true; }
    if (id === 'roll2d-skip') {
      // Respect the real roll's opening input guard, and inspect an actual visible credits frame.
      await page.waitForTimeout(500);
      await page.evaluate(() => { window.__roll.seek(0.42); window.__roll.pause(true); });
      await shot('credits');
    }
    if (id === 'campaign2d-go') { await page.waitForTimeout(900); await shot('campaign-complete-card'); }
    if (id.startsWith('chapter2d-')) await shot(`chapter-card-${report.cards.filter(x => x.id.startsWith('chapter2d-')).length}`);
    await click(id);
  }
}
async function startBot(level) {
  await page.evaluate(script => {
    const p = window.__p0;
    p.setGold(10000);
    window.__flow = { types: [], waves: [], heap: [] };
    const seen = new Set();
    let cursor = 0;
    let observed = false;
    p.replay.probe(w => {
      if (!observed) { observed = true; w.events.on('enemySpawned', e => seen.add(e.enemyType)); }
      w.lives = Math.max(w.lives, 20);
      for (let i = 0; i < w.enemyPool.getActiveCount(); i++) {
        const e = w.enemyPool.items[w.enemyPool.getActiveIndex(i)];
        if (e.active) seen.add(e.type);
      }
      window.__flow.types = [...seen];
      const wave = w.waveSystem.currentWaveOneBased;
      if (!window.__flow.waves.includes(wave)) window.__flow.waves.push(wave);
      while (cursor < script.length) {
        const a = script[cursor];
        if (a.action === 'build') {
          if (!w.grid.canPlaceTower(a.col, a.row)) { cursor++; continue; }
          if (!p.replay.cmd({ k: 'build', plot: a.col, type: a.towerType ?? 'archer' })) break;
        } else {
          const t = w.getTowerById(w.grid.getTowerIdAt(a.col, a.row));
          if (!t || t.tier >= 3) { cursor++; continue; }
          if (!p.replay.cmd({ k: 'upgrade', id: t.id })) break;
        }
        cursor++;
      }
      if (w.waveSystem.canStartNextWave()) p.replay.cmd({ k: 'wave' });
    });
  }, level.scriptedBuildOrder ?? []);
}
try {
  await page.goto(`${base}/2d.html?title=1&lang=en`);
  await page.waitForFunction(() => window.__title?.state().phase === 'tap', null, { timeout: 120000 });
  await click('title2d-tap');
  await page.waitForFunction(() => window.__title?.state().phase === 'menu');
  await page.waitForTimeout(500); // Title deliberately ignores the opening tap for 350 ms.
  await click('title2d-new');
  await page.waitForSelector('[data-testid="worldmap2d"]');
  await cards();
  await shot('fresh-map');
  for (let i = 0; i < LEVELS_2D.length; i++) {
    const level = LEVELS_2D[i];
    if (!page.url().includes(`level=${level.id}&`) && !page.url().endsWith(`level=${level.id}`)) {
      await page.waitForSelector('[data-testid="worldmap2d"]', { timeout: 120000 });
      await cards();
      await page.evaluate(id => {
        const b = document.querySelector(`[data-testid="map2d-island-${id}"]`);
        b?.click();
      }, level.id);
      await page.waitForSelector('[data-testid="brief2d-play"]');
      await click('brief2d-play');
    }
    await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 180000 });
    const playableMs = await page.evaluate(() => Math.round(performance.now()));
    await cards();
    // Skip the coach only after capturing it; manual tutorial interactions are a separate probe.
    if (i === 0) await shot('first-battle-coach');
    const coachSkip = page.locator('[data-testid="coach2d-skip"]');
    if (await coachSkip.count()) await coachSkip.click({ force: true });
    await startBot(level);
    let state;
    let captured = false;
    const finale = chapterOf(level.id)?.finale === level.id;
    let sampledWave = 0;
    for (let n = 0; n < 240; n++) {
      state = await page.evaluate(() => { window.__p0.replay.step(50); return window.__p0.state(); });
      if (level.id === 'i45' && state.wave !== sampledWave) {
        sampledWave = state.wave;
        await cdp.send('HeapProfiler.collectGarbage');
        const metrics = (await cdp.send('Performance.getMetrics')).metrics;
        await page.evaluate(sample => window.__flow.heap.push(sample), {
          wave: sampledWave,
          heapMB: metrics.find(m => m.name === 'JSHeapUsedSize').value / 1048576,
          listeners: metrics.find(m => m.name === 'JSEventListeners').value,
          nodes: metrics.find(m => m.name === 'Nodes').value,
        });
      }
      if (!captured && finale && state.wave >= level.waves.length - 1 && state.enemies > 0) {
        await shot(`battle-${level.id}`); captured = true;
      }
      if (state.outcome !== 'ongoing') break;
    }
    if (state.outcome !== 'won') throw new Error(`${level.id}: did not finish: ${JSON.stringify(state)}`);
    await page.waitForTimeout(300);
    await cdp.send('HeapProfiler.collectGarbage');
    const result = await page.evaluate(() => ({
      ...window.__flow,
      state: { wave: window.__p0.state().wave, ticks: window.__p0.state().ticks, lives: window.__p0.state().lives, towers: window.__p0.state().towers },
      gpu: window.__p0.gpu(0),
      resources: performance.getEntriesByType('resource').filter(r => r.name.includes('/art2d/')).map(r => ({ file: r.name.split('/art2d/')[1], bytes: r.encodedBodySize, ms: Math.round(r.duration) })),
      loadMs: Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),
    }));
    const stored = await save();
    result.id = level.id;
    result.playableMs = playableMs;
    result.expectedTypes = [...runEnemyTypes(level)];
    result.progress = { unlocked: stored.progress.unlockedLevelIndex, clears: stored.progress.clears[i], stars: stored.progress.bestStars[i], campaignComplete: stored.progress.campaignComplete };
    if (result.progress.clears !== 1) report.failures.push(`${level.id}: expected exactly one persisted clear, got ${result.progress.clears}`);
    if (!(result.progress.stars >= 1 && result.progress.stars <= 3)) report.failures.push(`${level.id}: invalid saved stars ${result.progress.stars}`);
    if (i < LEVELS_2D.length - 1 && result.progress.unlocked !== i + 1) report.failures.push(`${level.id}: frontier ${result.progress.unlocked} != ${i + 1}`);
    report.islands.push(result); flush();
    await cards();
    if (i === LEVELS_2D.length - 1) {
      await page.waitForTimeout(1200); await cards();
      await page.waitForSelector('[data-testid="worldmap2d"]', { timeout: 120000 });
      await cards(); await shot('campaign-complete-map');
    } else {
      await page.waitForTimeout(700);
      const action = await page.evaluate(() => window.__p0.state().end?.buttons.find(b => b.action === 'next') ?? window.__p0.state().end?.buttons.find(b => b.action === 'menu'));
      if (!action) throw new Error(`${level.id}: no next/map end action`);
      await page.mouse.click(action.x, action.y);
      await cards();
      await page.waitForURL(u => !u.search.includes(`level=${level.id}&`) && !u.search.endsWith(`level=${level.id}`));
      if (action.action === 'menu') { await page.waitForSelector('[data-testid="worldmap2d"]'); await cards(); }
    }
    console.log(`${i + 1}/46 ${level.id}: waves=${result.state.wave}, seen=${result.types.length}, frontier=${result.progress.unlocked}, files=${result.resources.length}`);
  }
  report.finalSave = await save();
  if (!report.finalSave.progress.campaignComplete) report.failures.push('Campaign-complete save flag missing');
  if (!report.cards.some(c => c.id === 'campaign2d-go')) report.failures.push('Campaign-complete card missing');
  if (report.cards.filter(c => c.id === 'ending2d-next').length !== 3) report.failures.push('Expected three ending beats');
} catch (e) {
  report.failures.push(String(e));
  await shot('campaign-failure').catch(() => {});
} finally {
  flush();
  await browser.close();
}
console.log(JSON.stringify({ islands: report.islands.length, errors: report.errors, failures: report.failures }));
process.exitCode = report.errors.length || report.failures.length || report.islands.length !== 46 ? 1 : 0;
