import console from 'node:console';
import process from 'node:process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium, webkit, firefox } from 'playwright';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { verifyBattle } from '../../src/server/verifyBattle.ts';
import { beforeBalancePass, beforeChapterFourTuning, generate, lastLife, rangeBoundary, recheck } from './engine.mjs';

const total = 120;
const sha = (data) => createHash('sha256').update(data).digest('hex');
const cases = generate();
assert.equal(cases.length, total);
assert.equal(new Set(cases.map(({ log }) => log.cfg.name)).size, total);
// Pin all seeds, rules and UI commands from the dfced9cb investigation.
const fingerprint = (runs) => sha(JSON.stringify(runs.map(({ log }) => [log.cfg, log.ui.commands])));
const previous = beforeBalancePass(cases);
assert.equal(
  fingerprint(beforeChapterFourTuning(previous)),
  '1c84948377241b14398126ddef7aca45560749f22863962cd0e6c1d55c7e5a1e',
  'Changed original 120-battle corpus',
);
// Exercise the actual current campaign and stress rules in every engine.
const inputs = fingerprint(cases);
assert.equal(
  fingerprint(previous),
  '7aa926d5e26d7e59403c58844b46f9135a56dc00b005d2ffab7cc69e6a99951f',
  'Changed 120-battle corpus',
);
assert.equal(inputs, 'e99a1d54e0ce5ff8315f737e61538095ef69b03e91674baba264812087ba55da', 'Changed current campaign corpus');
const edge = lastLife();
assert.equal(edge.log.sim.summary.outcome, 'won');
assert.equal(edge.log.sim.summary.lives, 1);
const boundary = [true, true, false];
assert.deepEqual(rangeBoundary(), boundary);
const report = {
  edge: { level: edge.log.cfg.id, lives: 1, stateHash: edge.log.sim.summary.stateHash, boundary },
  inputs,
  battles: total,
  wins: cases.filter(({ log }) => log.sim.summary.outcome === 'won').length,
  ticks: cases.reduce((n, { log }) => n + log.sim.summary.totalTicks, 0),
  checkpoints: cases.reduce((n, { log }) => n + log.states.length, 0),
  commands: cases.reduce((n, { log }) => n + log.sim.commands.length, 0),
  versions: { node: process.version },
  checks: {},
  hashes: cases.map(({ log, final, handoff }) => ({
    name: log.cfg.name,
    end: log.sim.summary.stateHash,
    sha256: sha(final),
    handoff: handoff.stateHash,
  })),
};
console.log(
  'Reference',
  total,
  'battles',
  report.ticks,
  'ticks',
  report.checkpoints,
  'checkpoints',
  report.commands,
  'inputs',
);
const { outputFiles } = await build({
  entryPoints: ['scripts/determinism/engine.mjs'],
  write: false,
  bundle: true,
  format: 'iife',
  globalName: 'Audit',
  platform: 'browser',
  target: 'es2022',
  define: { __STORY_FULL__: 'false' },
});

async function verify(name, mode, run) {
  const failures = [];
  let completed = 0;
  for (let i = 0; i < total; i += 8) {
    const batch = cases.slice(i, i + 8).map(({ log, handoff }) => {
      if (mode !== 'rescue') return { log };
      // Send no prior commands or UI record to the receiving engine.
      const commands = log.sim.commands.filter((e) => e.tick >= handoff.tick);
      return { handoff, log: { cfg: log.cfg, sim: { ...log.sim, commands }, states: log.states } };
    });
    const results = await run(JSON.parse(JSON.stringify(batch)), mode);
    assert.equal(results.length, batch.length);
    for (const [j, { final, ...result }] of results.entries()) {
      const ref = cases[i + j];
      const identical = ref.final === final;
      if (
        !identical ||
        result.hash !== ref.log.sim.summary.stateHash ||
        !result.sameInputs ||
        !result.sameSummary ||
        !result.sameTrace ||
        result.name !== ref.log.cfg.name
      ) {
        failures.push({ ...result, identical, expected: ref.log.sim.summary.stateHash });
      }
      completed++;
    }
  }
  const key = name + ' / ' + mode;
  report.checks[key] = { completed, passed: completed - failures.length, failures };
  console.log(key, completed - failures.length + '/' + total, failures.length ? failures.slice(0, 2) : '');
  assert.equal(completed, total);
}

await verify('node', 'headless', recheck);
await verify('node', 'rescue', recheck);
for (const [name, type] of Object.entries({ chromium, webkit, firefox })) {
  const browser = await type.launch({ headless: true });
  try {
    report.versions[name] = browser.version();
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addScriptTag({ content: outputFiles[0].text });
    const probe = await page.evaluate((log) => ({
      hits: globalThis.Audit.rangeBoundary(),
      replay: globalThis.Audit.recheck([{ log }], 'ui')[0],
    }), edge.log);
    assert.deepEqual(probe.hits, boundary, name + ' range boundary');
    assert.ok(probe.replay.final === edge.final && probe.replay.sameTrace && probe.replay.sameInputs &&
      probe.replay.sameSummary, name + ' last life');
    for (const mode of ['ui', 'rescue']) {
      await verify(name, mode, (batch, mode) =>
        page.evaluate(([batch, mode]) => globalThis.Audit.recheck(batch, mode), [batch, mode]),
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
mkdirSync('qa-out', { recursive: true });
writeFileSync('qa-out/determinism.json', JSON.stringify(report, null, 2) + '\n');
assert.equal(Object.keys(report.checks).length, 8);
for (const [key, check] of Object.entries(report.checks)) assert.equal(check.passed, total, key);
console.log('Bit-identical terminal states and handoffs across all four engines.');
console.log('One-life i54 win and adjacent binary64 range checks passed in every engine.');

// Keep the actual server verifier behind the cross-engine gate. No client
// summary or finish tick is submitted. Score policy here is a test fixture.
let verified = 0;
for (const { log, handoff } of [...cases, edge]) {
  const { cfg, sim } = log;
  const rules = {
    revision: 'audit', level: getLevelById(cfg.id), setup: cfg.options, endless: cfg.profile === 'endless',
    maxTick: 90000, maxInputs: 10000, score: (result) => result.stars, rescueTick: handoff.tick,
  };
  const result = verifyBattle(rules, {
    revision: rules.revision, stateHash: sim.summary.stateHash, inputs: sim.commands,
  });
  assert.ok(result.ok, cfg.name + ' verification: ' + result.reason);
  assert.deepEqual(result.result, sim.summary);
  assert.equal(result.score, sim.summary.stars);
  if (result.result.outcome === 'lost') assert.ok(result.rescue?.state === handoff.state, cfg.name);
  verified++;
}
assert.equal(verified, total + 1);
report.verified = total;
report.edge.verified = true;
writeFileSync('qa-out/determinism.json', JSON.stringify(report, null, 2) + '\n');
console.log('Server verification', total + '/' + total, 'plus last-life win');
