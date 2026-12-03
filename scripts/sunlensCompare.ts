/**
 * Sun Lens role check (docs/sky6/sky6-tower.md): is it a real choice against the Ballista and the
 * Tesla Coil? Usage: npx tsx scripts/sunlensCompare.ts [--islands=i36,i40,i45]
 *
 * A) Duels on a straight test road at equal investment (tier III, and each tier-IV branch with its
 *    ability): damage dealt in one pass to (1) a lone boss-like Golem walking the road, (2) an
 *    armored file of Brutes, (3) a swarm of Grunts. Foes walk at their own speed, no slows, no hero.
 * B) Late campaign islands played as if they were chapter six (id renamed to `i46`, so the tower is
 *    unlocked and the kit's Sun Lens swap applies): greedy Normal with a maxed kit, base script vs
 *    the kit with the Sun Lens. Prints lives lost and the lens's share of all tower damage.
 */
import { EventBus } from '../src/core/eventBus.ts';
import type { EnemyType, TowerType } from '../src/core/types.ts';
import { BALANCE } from '../src/data/balance.ts';
import type { LevelDef } from '../src/data/levels/types.ts';
import { LEVEL_L1C, LEVELS_2D } from '../src/data/levels2d/index.ts';
import { parseLevel2D, type Level2DJson } from '../src/data/levels2d/loader.ts';
import { getTowerTierStats, specializationsFor } from '../src/data/towers.ts';
import { SimWorld } from '../src/sim/world.ts';
import { runLevelBalanceSim } from './balanceSim.ts';
import { campaignKit } from './lib/campaignKit.ts';
import { balanceBuildOrder, withSunLens } from './lib/specializationBuilds.ts';

const DT = BALANCE.fixedDt;
const ROAD: Level2DJson = {
  id: 'lensduel',
  image: 'lensduel',
  imageSize: [1400, 500],
  safeArea: [0, 0, 1400, 500],
  entrances: [{ id: 'A', x: 50, y: 250 }],
  goal: [1350, 250],
  paths: [[[50, 250], [1350, 250]]],
  plots: [[700, 330]],
  flightPath: [[50, 250], [1350, 250]],
};

interface Setup {
  readonly label: string;
  readonly type: TowerType;
  readonly spec?: string;
}

const SETUPS: Setup[] = [];
for (const type of ['sunlens', 'ballista', 'tesla'] as const) {
  SETUPS.push({ label: `${type} T3`, type });
  for (const b of specializationsFor(type)) SETUPS.push({ label: `${type} ${b.id}`, type, spec: b.id });
}

function invest(s: Setup): number {
  let g = [1, 2, 3].reduce((n, t) => n + getTowerTierStats(s.type, t as 1 | 2 | 3).upgradeCost, 0);
  const b = s.spec ? specializationsFor(s.type).find((x) => x.id === s.spec)! : null;
  if (b) g += b.cost + b.abilities.reduce((n, a) => n + a.cost, 0);
  return g;
}

function duel(s: Setup, foes: { type: EnemyType; n: number; gap: number; hpScale: number }): { dmg: number; kills: number; total: number } {
  const level: LevelDef = { ...LEVEL_L1C, id: 'lensduel', startingGold: 5000, layout2d: parseLevel2D(ROAD), waves: [{ clearBonus: 0, groups: [{ enemyType: 'grunt', count: 1, spawnInterval: 1, startDelay: 0 }] }] };
  const world = new SimWorld(level, new EventBus());
  const t = world.placeTowerOnPlot(0, s.type)!;
  world.upgradeTower(t.id);
  world.upgradeTower(t.id);
  if (s.spec) {
    world.specializeTower(t.id, s.spec);
    for (const a of specializationsFor(s.type).find((b) => b.id === s.spec)!.abilities) world.buyTowerAbility(t.id, a.id);
  }
  t.targetingMode = 'first';
  let total = 0;
  let spawned = 0;
  let next = 0;
  for (let tick = 0; tick < 60 * 90; tick++) {
    if (spawned < foes.n && tick >= next) {
      const e = world.enemySystem.spawnEnemy(foes.type, foes.hpScale, false, 0);
      if (e) total += e.hp;
      spawned++;
      next = tick + Math.round(foes.gap * 60);
    }
    world.fixedTick(DT);
    if (spawned >= foes.n && world.enemyPool.getActiveCount() === 0) break;
  }
  const out = { dmg: Math.round(t.totalDamageDealt), kills: t.kills, total: Math.round(total) };
  world.dispose();
  return out;
}

const CASES = [
  { name: 'boss golem ×1 (HP×40)', foes: { type: 'golem' as EnemyType, n: 1, gap: 1, hpScale: 40 } },
  { name: 'brutes ×6 (HP×3)', foes: { type: 'brute' as EnemyType, n: 6, gap: 1.2, hpScale: 3 } },
  { name: 'grunt swarm ×24', foes: { type: 'grunt' as EnemyType, n: 24, gap: 0.35, hpScale: 1.5 } },
];

console.log('=== A) one pass down a straight road, damage dealt (damage per 100 gold) ===');
console.log(`${'setup'.padEnd(22)}${'gold'.padStart(6)}  ${CASES.map((c) => c.name.padStart(28)).join('')}`);
for (const s of SETUPS) {
  const g = invest(s);
  const cells = CASES.map((c) => {
    const r = duel(s, c.foes);
    return `${r.dmg} (${Math.round((r.dmg / g) * 100)})`.padStart(28);
  });
  console.log(`${s.label.padEnd(22)}${String(g).padStart(6)}  ${cells.join('')}`);
}

if (process.argv.includes('--duels-only')) process.exit(0);
const ids = (process.argv.find((a) => a.startsWith('--islands='))?.slice(10) ?? 'i36,i40,i45').split(',');
console.log('\n=== B) late islands as chapter six (id → i46), greedy Normal, maxed kit ===');
const kit = campaignKit(1e9, 999);
for (const id of ids) {
  const src = LEVELS_2D.find((l) => l.id === id);
  if (!src) continue;
  const level: LevelDef = { ...src, id: 'i46' };
  const base = balanceBuildOrder(src, 'greedy');
  const lens = withSunLens(level, base);
  const swapped = lens !== base;
  const a = runLevelBalanceSim(level, 'greedy', base, kit);
  const b = runLevelBalanceSim(level, 'greedy', lens, kit);
  // Same swap without the tier-IV purchases (equal gold to the Ballista it replaces).
  const plain = lens.filter((x) => !(x.action === 'specialize' && x.id === 'flare') && !(x.action === 'buyAbility' && x.id === 'corona'));
  const c = runLevelBalanceSim(level, 'greedy', plain, kit);
  const lost = (r: typeof a) => `${r.outcome === 'won' ? 'W' : 'L'} ${r.startingLives - r.finalLives} lost`;
  console.log(`${id}: ${swapped ? 'Ballista → Sun Lens' : 'no swap (no Ballista near the road)'} | base ${lost(a)} | lens T3 only ${lost(c)} | lens + Solar Flare ${lost(b)} | purchases ${b.towerPurchases.filter((p) => p === 'flare' || p === 'corona').join(',') || '-'}`);
}
