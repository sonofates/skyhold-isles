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

assert.ok(!argv.includes('--openings'), 'The historical opening comparison is available at 56c5c2d3.');
const [, , reference, dest, shard = '0', count = '1'] = argv;
assert.ok(dest && +shard >= 0 && +shard < +count && Number.isInteger(+count) && Number.isInteger(+shard));
const baseline = JSON.parse(readFileSync(reference, 'utf8'));
assert.deepEqual(baseline.map(r => r.id), LEVELS_2D.map(l => l.id));
const policies = ['archer', 'cannon', 'tesla', 'mortar', 'ballista'];
const results = [];
for (const [i, source] of LEVELS_2D.entries()) {
  if (i % +count !== +shard) continue;
  const { id, xp, stars } = baseline[i];
  const level = campaignLevel(source, 'normal');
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
    sample('full', level, options);
    if (i < 10) sample('demo', source, setupFor(id, seed));
  }
  stdout.write(id + ' ' + results.length + '\n');
}
writeFileSync(dest, JSON.stringify(results));
