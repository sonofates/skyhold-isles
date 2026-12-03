import { expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { WaveSystem } from '../../src/sim/waveSystem.ts';

// Neutral story HP multipliers, including the late-wave escalation.
// Sky6 retunes the island multiplier; the independent endpoint fixtures retain the authored
// pressure curve and the ten-percent drift guard even when display wave counts change.
const baseline = [
  ['l1c', 1.38, 3.396703],
  ['i01', 1.09252, 2.131457],
  ['i02', 1.741, 6.957253],
  ['i03', 1.6232, 9.617328],
  ['i04', 1.15575, 4.966472],
  ['i05', 1.5943, 7.066],
  ['i06', 1.34823, 11.240824],
  ['i07', 1.7108, 10.136351],
  ['i08', 2.0577, 15.776437],
  ['i09', 1.9549, 17.166632],
  ['i10', 1.2321, 9.191851],
  ['i11', 2.09734, 17.814547],
  ['i12', 2.307, 17.892207],
  ['i13', 1.91129, 14.458324],
  ['i14', 3.40921, 14.744671],
  ['i15', 4.22, 14.980064],
  ['i16', 2.3, 12.448034],
  ['i17', 1.98261, 4.171575],
  ['i18', 2.56511, 6.005297],
  ['i19', 1.7052, 3.992122],
  ['i20', 2.09953, 5.326225],
  ['i21', 2.7604, 7.002764],
  ['i22', 1.87206, 5.134526],
  ['i23', 2.47829, 6.797241],
  ['i24', 1.90406, 5.634379],
  ['i25', 1.98243, 4.765727],
  ['i26', 1.98658, 5.300023],
  ['i27', 1.38938, 3.810672],
  ['i28', 2.24286, 6.151524],
  ['i29', 2.8906, 7.928091],
  ['i30', 2.38302, 6.535943],
  ['i31', 1.769, 5.234718],
  ['i32', 2.75524, 8.153139],
  ['i33', 2.0384, 6.03191],
  ['i34', 3.6135, 10.69285],
  ['i35', 2.22529, 7.091125],
  ['i36', 2.1955, 6.996196],
  ['i37', 2.65357, 7.852283],
  ['i38', 2.42808, 7.185027],
  ['i39', 2.22707, 6.590211],
  ['i40', 2.68975, 8.571177],
  ['i41', 1.77881, 5.668369],
  ['i42', 2.1708, 6.917486],
  ['i43', 3.3166, 10.568701],
  ['i44', 2.45349, 8.404682],
  ['i45', 1.81452, 6.215825],
] as const;

// Named opening packs (Dusk Hounds) carry their own HP on top of the story curve.
const openingHp: Record<string, Record<string, number>> = {
  i39: { duskhound: 1.5 },
};

// Named finale formations have their own HP on top of the story curve.
const finaleHp: Record<string, Record<string, number>> = {
  i02: { boss: 1.5 }, i04: { boss: 1.6 }, i05: { boss: 1.3 },
  i10: { boss: 2.5 },
  i17: { 'golem:1': 0.8 }, i22: { golem: 1.8 }, i24: { tempest: 2 }, i27: { 'golem:1': 2 },
  i29: { golem: 3.5 }, i30: { kilnback: 3.2 },
  i31: { sledguard: 1.85 }, i32: { sledguard: 3.5 }, i33: { kilnback: 3.5 },
  i34: { golem: 3 }, i35: { kilnback: 2.4 }, i36: { glacier_warden: 1.15, sledguard: 3 },
  i37: { golem: 2.81, sledguard: 1.3 }, i38: { sledguard: 2.75 }, i39: { 'kilnback:1': 3.54, duskhound: 1.5 },
  i40: { sledguard: 2.1 }, i41: { 'golem:1': 2.9 }, i42: { 'kilnback:1': 2.4 },
  i43: { sledguard: 3.4 }, i44: { 'sledguard:1': 6.12 }, i45: { eclipse_sovereign: 1.35, 'duskhound:2': 8 },
};

it.each(baseline)('%s keeps its first and last story wave ground HP within ten percent', (id, first, last) => {
  const level = LEVELS_2D.find(island => island.id === id)!;
  const waves = new WaveSystem(level, new EventBus());
  for (const [wave, expected] of [[1, first], [level.waves.length, last]]) {
    waves.skipToWave(wave);
    const scales = new Set<number>();
    waves.update(Infinity, () => 1, (type, scale, _elite, lane, groupScale) => {
      if (ENEMY_DEFS[type].flying) return;
      const formation = wave === level.waves.length ? finaleHp[id] : openingHp[id];
      expect(groupScale).toBe(formation?.[`${type}:${lane}`] ?? formation?.[type] ?? 1);
      scales.add(scale);
    }, () => {}, () => {});
    expect(scales.size, `ground spawns on wave ${wave}`).toBeGreaterThan(0);
    for (const scale of scales) {
      expect(scale, `wave ${wave}`).toBeGreaterThanOrEqual(expected * 0.9);
      expect(scale, `wave ${wave}`).toBeLessThanOrEqual(expected * 1.1);
    }
  }
});
