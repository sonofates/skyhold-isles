/** Audit probe: how many challenge badges each 2D island offers. node --import tsx scripts/audit/badgeCounts.ts */
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { challengesForLevel } from '../../src/data/challenges.ts';

const byCount = new Map<number, string[]>();
for (const l of LEVELS_2D) {
  const n = challengesForLevel(l).length;
  byCount.set(n, [...(byCount.get(n) ?? []), l.id]);
}
for (const [n, ids] of [...byCount].sort((a, b) => a[0] - b[0])) {
  process.stdout.write(`${n} badges: ${ids.length} islands ${ids.join(',')}\n`);
}
