import { describe, expect, it } from 'vitest';
import { getTowerTierStats, specializationsFor, TOWER_DEFS } from '../../src/data/towers.ts';
import { setLocale } from '../../src/i18n/index.ts';
import { tierLine } from '../../src/render2d/ui/codexSheet.ts';
import { branchChanges } from '../../src/render2d/ui/specInfo.ts';
import { towerHintShouldShow, towerToIntroduce } from '../../src/render2d/ui/towerHint2d.ts';
import { statRowsFor } from '../../src/render2d/uiLayout.ts';
import { beamHeat } from '../../src/render2d/sunBeamLayer.ts';
import type { TowerEntity } from '../../src/sim/entities.ts';

describe('Sun Lens UI', () => {
  it('tooltip pips: damage = full-heat output, then range and heat; tiers never lose a pip', () => {
    setLocale('en');
    const rows = [1, 2, 3].map((t) => statRowsFor('sunlens', getTowerTierStats('sunlens', t as 1 | 2 | 3)));
    expect(rows[0].map((r) => r.label)).toEqual(['Damage', 'Range', 'Heat']);
    for (let i = 1; i < 3; i++) rows[i].forEach((r, k) => expect(r.pips).toBeGreaterThanOrEqual(rows[i - 1][k].pips));
    for (const r of rows.flat()) expect(r.pips).toBeGreaterThan(0);
  });

  it('tier-IV rows name what each branch changes', () => {
    setLocale('en');
    const [prism, flare] = specializationsFor('sunlens');
    const p = branchChanges('sunlens', prism).map((c) => c.key);
    expect(p).toEqual(expect.arrayContaining(['beamTargets', 'beamRampMax']));
    const f = branchChanges('sunlens', flare);
    expect(f.map((c) => c.key)).toEqual(expect.arrayContaining(['flareDamage', 'flareRadius', 'flareCooldown', 'beamRampRate']));
    expect(f.find((c) => c.key === 'beamRampMax')?.to).toBe('+360%');
  });

  it('codex tier line says how hot and how fast, in both languages', () => {
    setLocale('en');
    expect(tierLine('sunlens', 1)).toContain('heats up to +200% in 2.5 s');
    setLocale('tr');
    expect(tierLine('sunlens', 1)).toContain('2,5 sn’de +%200 ısınır');
    setLocale('en');
  });

  it('new-tower tip: the island’s new tower until closed, hidden while busy or once one is built', () => {
    expect(towerToIntroduce(['sunlens'], [])).toBe('sunlens');
    expect(towerToIntroduce(['sunlens'], ['sunlens'])).toBeNull();
    expect(towerToIntroduce([], [])).toBeNull();
    expect(towerHintShouldShow('sunlens', [{ type: 'archer' }], false)).toBe(true);
    expect(towerHintShouldShow('sunlens', [{ type: 'archer' }], true)).toBe(false);
    expect(towerHintShouldShow('sunlens', [{ type: 'sunlens' }], false)).toBe(false);
  });

  it('beam heat share for the renderer: 0 empty, rises to 1 at top heat', () => {
    const base = { type: 'sunlens', tier: 1 } as unknown as TowerEntity;
    expect(beamHeat(base, 0)).toBe(0);
    const t1 = TOWER_DEFS.sunlens.tiers[0];
    const full = t1.beamRampMax! / t1.beamRampRate!;
    const mk = (s: number) => ({ ...base, beam: { uids: [7], poolIdx: [0], times: [s], flareTimer: 0 } }) as TowerEntity;
    expect(beamHeat(mk(full / 2), 0)).toBeCloseTo(0.5, 9);
    expect(beamHeat(mk(full * 3), 0)).toBe(1);
  });
});
