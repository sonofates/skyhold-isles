import assert from 'node:assert/strict';
import { DEMO_IDS } from '../../src/challenge/ids.ts';

export const POLICIES = ['archer', 'cannon', 'tesla', 'mortar', 'ballista'] as const;
type Run = { win: boolean };
type Row = { id: string; full?: Run[]; demo?: Run[] };

function countWins(row: Row, edition: 'demo' | 'full', minimum: number): number {
  const runs = row[edition];
  assert.ok(runs && runs.length === POLICIES.length && runs.every(r => typeof r.win === 'boolean'),
    row.id + ' missing ' + edition + ' policy results');
  const wins = runs.filter(r => r.win).length;
  assert.ok(wins >= minimum, row.id + ' ' + edition + ' won ' + wins + '/5, minimum ' + minimum + '/5');
  return wins;
}

export function auditBalance(rows: Row[], mode: 'both' | 'demo' | 'full') {
  const report: string[] = [];
  const ids = rows.map(row => row.id);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate island');
  if (mode !== 'demo') {
    assert.equal(rows.length, 55, 'Expected 55 campaign islands');
    const floor = Math.min(...rows.map(row => countWins(row, 'full', 1)));
    const wins = POLICIES.map((_, j) => rows.filter(row => row.full![j].win).length);
    const gap = Math.max(...wins) - Math.min(...wins);
    report.push(POLICIES.map((name, j) => name + ' ' + wins[j] + '/55').join(', '));
    report.push('Full minimum ' + floor + '/5, policy gap ' + gap + ' islands');
    for (const [j, n] of wins.entries())
      assert.ok(n >= 20, POLICIES[j] + ' won ' + n + '/55, minimum 20/55');
    assert.ok(gap <= 12, 'Policy gap ' + gap + ' exceeds 12 islands');
  }
  if (mode !== 'full') {
    const demo = rows.filter(row => row.demo !== undefined);
    assert.deepEqual(demo.map(row => row.id), DEMO_IDS, 'Expected all ten demo islands');
    const floor = Math.min(...demo.map(row => countWins(row, 'demo', 3)));
    report.push('Demo minimum ' + floor + '/5');
  }
  return report;
}
