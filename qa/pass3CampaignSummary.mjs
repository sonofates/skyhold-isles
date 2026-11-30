// Validate the saved rendered-campaign evidence independently of its browser driver.
// Run on Hermes: node --import tsx qa/pass3CampaignSummary.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS_2D } from '../src/data/levels2d/index.ts';
import { MARKET_RULES, winCrystals } from '../src/data/market.ts';
import { marketWallet } from '../src/game/market.ts';

const path = 'docs/pass3/results/flow';
const report = JSON.parse(readFileSync(`${path}/campaign.json`, 'utf8'));
const failures = [...report.errors, ...report.failures];
if (report.islands.length !== LEVELS_2D.length) failures.push(`Only ${report.islands.length}/46 islands`);
const seen = new Set();
for (const [i, level] of LEVELS_2D.entries()) {
  const result = report.islands[i];
  if (result?.id !== level.id) { failures.push(`Missing or out-of-order ${level.id}`); continue; }
  const required = new Set(level.waves.flatMap(wave => wave.groups.filter(group => group.count > 0).map(group => group.enemyType)));
  for (const type of required) if (!result.types.includes(type)) failures.push(`${level.id}: never observed ${type}`);
  for (const type of result.types) seen.add(type);
  if (result.state.wave !== level.waves.length) failures.push(`${level.id}: incomplete waves`);
}
const progress = report.finalSave?.progress;
if (!progress?.campaignComplete || progress.clears.filter(n => n > 0).length !== 46) failures.push('Incomplete final campaign save');
const crystals = progress?.market ? marketWallet(progress.market).crystals : null;
const expectedCrystals = MARKET_RULES.starterCrystals + report.islands.reduce((sum, island) => sum + winCrystals(island.progress.stars, true, 'normal'), 0);
if (crystals !== expectedCrystals) failures.push(`Campaign crystals ${crystals} != ${expectedCrystals}`);
const sorted = values => [...values].sort((a, b) => a - b);
const times = sorted(report.islands.map(island => island.playableMs));
const summary = {
  method: report.method,
  islands: report.islands.length,
  cleared: progress?.clears.filter(n => n > 0).length ?? 0,
  stars: progress?.bestStars.reduce((sum, n) => sum + n, 0),
  campaignComplete: progress?.campaignComplete ?? false,
  crystals,
  expectedCrystals,
  observedEnemyTypes: [...seen].sort(),
  chapterTitles: report.cards.filter(card => card.id === 'chapter2d-go').length,
  chapterCompletions: report.cards.filter(card => ['chapter2d-next', 'chapter2d-map'].includes(card.id)).length,
  endingBeats: report.cards.filter(card => card.id === 'ending2d-next').length,
  credits: report.cards.some(card => card.id === 'roll2d-skip'),
  campaignCard: report.cards.some(card => card.id === 'campaign2d-go'),
  playableMs: { min: times[0], median: times[Math.floor(times.length / 2)], max: times.at(-1) },
  finaleMemory: report.islands.find(island => island.id === 'i45')?.heap ?? [],
  failures,
};
// The campaign-complete card replaces Chapter 5's completion card on the first finale win.
if (summary.chapterTitles !== 5 || summary.chapterCompletions !== 4) failures.push('Missing chapter title or transition completion card');
if (summary.endingBeats !== 3 || !summary.credits || !summary.campaignCard) failures.push('Incomplete ending sequence');
writeFileSync(`${path}/campaign-summary.json`, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary));
if (failures.length) process.exitCode = 1;
