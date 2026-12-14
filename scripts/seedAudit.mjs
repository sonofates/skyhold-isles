// Run after scripts/perception.mjs both. Each worker owns a disjoint shard of islands.
import { argv, stdout } from 'node:process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { LEVELS_2D } from '../src/data/levels2d/index.ts';
import { campaignLevel, withCampaignTuning } from '../src/data/difficulty.ts';
import { setupFor } from '../src/challenge/setup.ts';
import { greedy } from './lib/greedyPolicy.mjs';
import { campaignKit } from './lib/campaignKit.ts';

const [, , reference, dest, shard = '0', count = '1'] = argv.filter(arg => arg !== '--openings');
assert.ok(dest && +shard >= 0 && +shard < +count && Number.isInteger(+count) && Number.isInteger(+shard));
const baseline = JSON.parse(readFileSync(reference, 'utf8'));
assert.deepEqual(baseline.map(r => r.id), LEVELS_2D.map(l => l.id));
const policies = ['archer', 'cannon', 'tesla', 'mortar', 'ballista'];
const openings = argv.includes('--openings');
const openingIds = new Set(['i12', 'i13', 'i18', 'i20', 'i23', 'i29', 'i32', 'i43']);
function withoutPack(level, source) {
  // The last group is the new flyer pack. Do not remove authored flyers.
  const reduced = { ...level, waves: level.waves.map((wave, n) => {
    const original = source.waves[n];
    if (wave === original) return wave;
    assert.ok(n < 2);
    assert.equal(wave.groups.length, original.groups.length + 1);
    assert.equal(wave.groups.at(-1).enemyType, 'flyer');
    return { ...wave, groups: wave.groups.slice(0, -1) };
  }) };
  return reduced;
}
const results = [];
for (const [i, source] of LEVELS_2D.entries()) {
  if (i % +count !== +shard) continue;
  const { id, xp, stars } = baseline[i];
  if (openings && !openingIds.has(id)) continue;
  const level = campaignLevel(source, 'normal');
  const reduced = openings ? withoutPack(level, source) : null;
  const kit = campaignKit(xp, stars);
  const modifiers = withCampaignTuning(kit.modifiers, id);
  const prior = (0xa5b30001 + 65537 * i) >>> 0;
  // Odd additive stride gives a fixed set of distinct seeds, excluding the anchor.
  for (let k = 1; k <= 10; k++) {
    const seed = (prior + k * 0x9e3779b9) >>> 0;
    const sample = (mode, map, options) => {
      for (const [j, policy] of policies.entries()) {
        const { win, l, wave, gold, moves } = greedy(map, options, j);
        const actions = createHash('sha256').update(JSON.stringify(moves)).digest('hex');
        results.push({ mode, id, policy, seed, win, lives: l, wave, gold, actions });
      }
    };
    const options = { ...kit, modifiers, seed };
    if (reduced) {
      // Revert only the opening, preserving the same hero, Workshop and wave-three HP curve.
      sample('original', source, options);
      sample('remove-only', reduced, options);
    } else {
      sample('full', level, options);
      if (i < 10) sample('demo', source, setupFor(id, seed));
    }
  }
  stdout.write(id + ' ' + results.length + '\n');
}
writeFileSync(dest, JSON.stringify(results));
