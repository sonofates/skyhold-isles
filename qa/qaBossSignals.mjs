// python3 qa/withPreview.py --port=4693 node qa/qaBossSignals.mjs
// Run against the painted web build. Synthetic encounters use the real spawn, death and leak paths.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.argv.find(a => a.startsWith('--base='))?.split('=')[1] ?? 'http://127.0.0.1:4381';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true });
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('skyhold_isles_settings_v1', JSON.stringify({ muted: true }));
    for (const key of ['coach', 'towerhint', 'spechint']) localStorage.setItem('skyhold2d_' + key + '_v1', 'done');
  });
  for (const level of ['i09', 'i54']) {
    await page.goto(base + '/2d.html?desktop=0&quality=low&lang=tr&level=' + level);
    await page.waitForFunction(() => !!window.__p0?.state && !document.getElementById('boot'), null, { timeout: 90000 });
    const result = await page.evaluate(level => {
      const p = window.__p0;
      p.freeze(true);
      const step = (n = 1) => {
        p.replay.step(n);
        return p.state().feel.bossBar;
      };
      let w;
      const restart = () => {
        p.replay.restart();
        p.setLives(200);
        p.replay.probe(world => { w = world; p.replay.probe(null); });
        step();
        p.skipToWave(1);
        return step();
      };
      const spawn = type => w.enemySystem.spawnEnemy(type, 5);
      const coils = head => w.enemyPool.items.filter(e => e.active && e.type === 'wyrm_coil' && e.linkUid === head.uid);
      const trace = [];
      const check = (name, condition) => {
        if (!condition) throw Error(name + ' ' + JSON.stringify(p.state().feel.bossBar));
        trace.push(name);
      };
      restart();
      if (level === 'i09') {
        const first = spawn('boss');
        spawn('boss');
        const pair = step();
        check('same-frame pair', pair.tracked === 2 && pair.crowns === 2 && pair.gateCrown);
        check('one second', step(8).gateCrown && !step(2).gateCrown);
        first.hp = 0;
        const one = step(2);
        check('surviving boss', one.tracked === 1 && !one.crowns && !one.gateCrown);
        const last = w.enemyPool.items.find(e => e.active && e.type === 'boss');
        last.dist = last.totalDist - 0.0001;
        check('boss leak', !step(3).shown);
        spawn('boss');
        const lead = w.enemyPool.items.find(e => e.active && e.type === 'boss');
        lead.hp = lead.maxHp * 0.45;
        const escorts = step(2);
        check('summons', lead.bossSummonedEscorts && escorts.tracked === 1 && !escorts.crowns && !escorts.gateCrown);
        spawn('boss');
        check('re-entry', step().gateCrown);
        check('restart', !restart().gateCrown && !step().shown);
      } else {
        const first = spawn('dune_wyrm');
        const second = spawn('dune_wyrm');
        check('two wyrms', step().tracked === 2);
        coils(first).find(e => e.linkIndex === 2).hp = 0;
        check('middle slot', step(2).mask === 5);
        first.hp = 0;
        const survivor = step(3);
        check('crumble and handover', survivor.tracked === 1 && survivor.mask === 7 && !survivor.exposed);
        second.hp = second.maxHp * 0.49;
        const intact = step(2);
        check('molt with all coils alive', second.bossPhase === 1 && intact.pips === 3 && !intact.restored);
        for (const coil of coils(second)) coil.hp = 0;
        check('exposed head', step(2).exposed);
        second.dist = second.totalDist - 0.0001;
        const leaked = step(3);
        check('head leak', !leaked.shown && !leaked.exposed && leaked.mask === 0);
        restart();
        const head = spawn('dune_wyrm');
        step();
        coils(head)[0].hp = 0;
        step(2);
        let killed = false;
        w.events.on('wyrmMolt', e => {
          if (!e.regrown) return;
          coils(head).find(c => c.linkIndex === head.linkIndex).hp = 0;
          killed = true;
        });
        head.hp = head.maxHp * 0.49;
        const lost = step();
        check('same-frame regrowth loss', killed && !lost.restored && lost.pips === 2);
        check('late check', !step(10).restored);
        const reset = restart();
        check('clear on restart', !reset.exposed && !reset.restored && !reset.shown);
      }
      return trace;
    }, level);
    console.log(level, result);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
