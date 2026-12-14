import { expect, it } from 'vitest';
import { auditBalance, POLICIES } from '../scripts/lib/policyBalance.ts';
import { DEMO_IDS } from '../src/challenge/ids.ts';

// Stagger the wins so even a 20-win policy set covers the whole campaign.
function campaign(wins: number[]) {
  return Array.from({ length: 55 }, (_, i) => ({
    id: DEMO_IDS[i] ?? 'i' + i,
    full: POLICIES.map((_, j) => ({ win: (i + j * 11) % 55 < wins[j] })),
    demo: i < 10 ? POLICIES.map((_, j) => ({ win: j < 3 })) : undefined,
  }));
}

it('accepts 20 wins, a 12-island gap, one winning policy on a full island and 3/5 in demo', () => {
  const rows = campaign([20, 32, 20, 20, 20]);
  expect(rows.some(row => row.full.filter(r => r.win).length === 1)).toBe(true);
  expect(() => auditBalance(rows, 'both')).not.toThrow();
});

it('accepts policies above 35 with a spread of at most 12', () => {
  expect(() => auditBalance(campaign([43, 44, 45, 46, 55]), 'full')).not.toThrow();
});

it('rejects a policy below 20 even within the allowed spread', () => {
  expect(() => auditBalance(campaign([25, 19, 25, 25, 25]), 'full')).toThrow('cannon won 19/55');
});

it('rejects a gap of 13 independently of the policy minimum', () => {
  expect(() => auditBalance(campaign([49, 40, 36, 43, 47]), 'full')).toThrow('gap 13');
});

it('rejects a campaign island with zero wins', () => {
  const rows = campaign([40, 40, 40, 40, 40]);
  rows[43].full.forEach(r => { r.win = false; });
  expect(() => auditBalance(rows, 'both')).toThrow('i43 full won 0/5');
});

it('checks the demo floor on both the demo and combined runs, including missing islands', () => {
  const rows = campaign([40, 40, 40, 40, 40]);
  rows[5].demo![2].win = false;
  expect(() => auditBalance(rows.slice(0, 10), 'demo')).toThrow('i05 demo won 2/5');
  expect(() => auditBalance(rows, 'both')).toThrow('i05 demo won 2/5');
  rows[5].demo = undefined;
  expect(() => auditBalance(rows, 'both')).toThrow('Expected all ten demo islands');
});
