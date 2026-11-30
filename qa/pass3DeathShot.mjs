// Reuses the caller's single Playwright page; never starts another browser.
// await captureWardenDeath(page, 'http://127.0.0.1:4482');
import { mkdirSync, writeFileSync } from 'node:fs';

export async function captureWardenDeath(page, base = 'http://127.0.0.1:4482') {
  const shots = 'docs/pass3/shots/flow';
  const results = 'docs/pass3/results/flow';
  mkdirSync(shots, { recursive: true });
  mkdirSync(results, { recursive: true });
  await page.goto(`${base}/2d.html?level=i10&melee=1&manual=1&tier=1&types=warden&crowd=1&kill=1&quality=high&lang=en&dpr=1`);
  await page.waitForFunction(() => window.__meleeScene && window.__p0 && !document.getElementById('boot'), null, { timeout: 180000 });
  await page.evaluate(() => {
    window.__deathShot = { world: null, uid: null };
    window.__p0.replay.probe(world => {
      const state = window.__deathShot;
      if (state.world) return;
      state.world = world;
      world.events.on('meleeSwing', event => {
        if (event.attacker !== 'enemy' || state.uid !== null) return;
        state.uid = event.attackerId;
      });
    });
  });
  let ready = false;
  for (let batch = 0; batch < 150 && !ready; batch++) {
    ready = await page.evaluate(() => {
      for (let n = 0; n < 12; n++) {
        window.__meleeScene.step(1);
        if (window.__deathShot.uid !== null) return true;
      }
      return false;
    });
  }
  if (!ready) throw new Error('No Warden melee swing within 30 simulated seconds');
  // Complete two render updates while the wind-up plays, then freeze this exact pose.
  await page.evaluate(() => window.__meleeScene.step(2));
  await page.waitForTimeout(80);
  const clip = await page.evaluate(() => {
    const scene = window.__meleeScene;
    const p = scene.toScreen(scene.rally.x, scene.rally.z);
    const width = Math.min(620, innerWidth), height = Math.min(420, innerHeight);
    return { x: Math.max(0, Math.min(innerWidth - width, p.x - width / 2)), y: Math.max(0, Math.min(innerHeight - height, p.y - height * 0.7)), width, height };
  });
  const shot = name => page.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 80, clip });
  await shot('warden-attack');
  const before = await page.evaluate(() => window.__p0.state().fx.deathClips);
  const target = await page.evaluate(() => {
    const { world, uid } = window.__deathShot;
    const enemy = world.enemyPool.items.find(e => e.active && e.uid === uid);
    if (!enemy) throw new Error('Warden disappeared before the death capture');
    const info = { uid, type: enemy.type, hp: enemy.hp, shield: enemy.shield };
    // Real damage + next-tick death cleanup emits the normal enemyKilled event.
    world.enemySystem.applyDamage(enemy, 100000, true);
    window.__meleeScene.step(2);
    return info;
  });
  await page.waitForTimeout(80);
  await shot('warden-death-blend');
  await page.evaluate(() => window.__meleeScene.step(10));
  await page.waitForTimeout(80);
  await shot('warden-death');
  const after = await page.evaluate(() => window.__p0.state().fx.deathClips);
  if (after !== before + 1) throw new Error(`Expected one new painted death clip; ${before} → ${after}`);
  const result = { target, deathClipsBefore: before, deathClipsAfter: after, clip, method: 'Single manual melee scene: capture attack wind-up, apply lethal damage through EnemySystem, capture crossfade and frame 2 of death.' };
  writeFileSync(`${results}/warden-death.json`, JSON.stringify(result, null, 2));
  return result;
}
