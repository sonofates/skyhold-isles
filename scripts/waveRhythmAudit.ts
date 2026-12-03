/** Serial first-clear evidence: node --import tsx scripts/waveRhythmAudit.ts. --baseline is only for the unmodified campaign. */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chapterOf } from '../src/data/chapters.ts';
import { LEVELS_2D } from '../src/data/levels2d/index.ts';
import { CAMPAIGN_RHYTHMS } from '../src/data/levels2d/campaignRhythm.ts';
import { runLevelBalanceSim } from './balanceSim.ts';
import { campaignKit } from './lib/campaignKit.ts';
import { balanceBuildOrder } from './lib/specializationBuilds.ts';

const baseline = process.argv.includes('--baseline');
if (baseline && (existsSync('docs/sky6/waves-baseline.json') || LEVELS_2D.some(l => l.waves.some(w => w.rhythm)))) {
  throw new Error('Baseline already captured or campaign rhythm active; run without --baseline for current evidence.');
}
let xp = 0;
let stars = 0;
const rows = LEVELS_2D.map(level => {
  const kit = campaignKit(xp, stars);
  const run = runLevelBalanceSim(level, 'greedy', balanceBuildOrder(level, 'greedy'), kit);
  const row = {
    id: level.id, chapter: chapterOf(level.id)?.id, waves: level.waves.length,
    startingGold: level.startingGold, hp: level.enemyHpScale, growth: level.waveHpGrowth,
    foes: level.waves.reduce((n, w) => n + w.groups.reduce((m, g) => m + g.count, 0), 0),
    clearGold: level.waves.reduce((n, w) => n + w.clearBonus, 0),
    clearXpCredits: level.waves.filter(w => !w.rhythm?.extra).length,
    featured: CAMPAIGN_RHYTHMS[level.id]?.featured ?? 'grunt',
    rhythm: level.waves.map(w => w.rhythm?.kind ?? 'tutorial'),
    extraBeats: level.waves.flatMap((w, i) => w.rhythm?.extra ? [{
      wave: i + 1, kind: w.rhythm.kind, donor: w.rhythm.pressureIndex + 1,
      bonus: w.clearBonus, groups: w.groups,
    }] : []),
    xpAtEntry: xp, starsAtEntry: stars, heroLevel: kit.heroLevel,
    won: run.outcome === 'won', lost: run.startingLives - run.finalLives,
    stars: run.stars, xp: run.heroXp, gold: run.goldEarned, seconds: run.durationSec,
    waveLosses: run.waves.map(w => w.livesLost),
  };
  console.log(`${row.id} ${row.waves}w ${row.won ? 'W' : 'L'} -${row.lost} ${row.stars}★ ${row.xp}xp ${row.gold}g ${(row.seconds / 60).toFixed(2)}min`);
  xp += run.heroXp;
  stars += run.stars;
  return row;
});
mkdirSync('docs/sky6', { recursive: true });
writeFileSync(`docs/sky6/waves-${baseline ? 'baseline' : 'current'}.json`, JSON.stringify(rows, null, 2) + '\n');
if (baseline) {
  mkdirSync('.tune', { recursive: true });
  writeFileSync('.tune/sky6-baseline-levels.json', JSON.stringify(LEVELS_2D));
}
