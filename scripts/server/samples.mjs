// Public, preview-only crawler fixtures. No player data or server credentials.
// Derive the card from a real verified defeat, without publishing a live invite.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { card, landing } from '../../.challenge/handler.mjs';
import { setupFor, REVISION } from '../../src/challenge/setup.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { EventBus } from '../../src/core/eventBus.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { chooseRescue } from '../../src/server/rescueSolver.ts';

export function sampleBattle() {
  const island = 'i01';
  const level = getLevelById(island);
  const setup = setupFor(island, 12345);
  const world = new SimWorld(level, new EventBus(), { ...setup, recordCommands: true });
  try {
    // A verified 15-second rescue with both defenses inside the v4 card frame.
    assert.ok(world.placeTowerOnPlot(14, 'archer'));
    assert.ok(world.placeTowerOnPlot(11, 'archer'));
    world.startNextWave();
    while (world.outcome === 'ongoing' && world.tick < 40000) world.fixedTick(1 / 60);
    assert.equal(world.outcome, 'lost');
    const log = world.exportReplay();
    const rescue = chooseRescue(
      { level, setup, revision: REVISION, maxTick: 144000, maxInputs: 2000, score: () => 0 },
      { revision: REVISION, inputs: log.commands, stateHash: log.summary.stateHash },
      world.tick,
    );
    assert.ok(rescue);
    const { scene, seconds } = rescue;
    assert.equal(scene.towers.length, 2);
    assert.ok(scene.enemies.length > 0);
    return { island, wave: scene.wave, scene, seconds, displayName: 'Emre', attempts: 0, wins: 0 };
  } finally {
    world.dispose();
  }
}

export async function renderSamples(out, origin) {
  const battle = sampleBattle();
  for (const locale of ['tr', 'en']) {
    const info = { ...battle, locale };
    const dir = out + '/sample/' + locale;
    await mkdir(dir, { recursive: true });
    const html = landing(info, origin, true);
    const jpeg = await card(info);
    assert.ok(jpeg.length < 250000);
    assert.ok(!html.includes('undefined') && !html.includes('counts.js') && !html.includes('/play/'));
    await writeFile(dir + '/index.html', html);
    await writeFile(dir + '/card.jpg', jpeg);
  }
}
