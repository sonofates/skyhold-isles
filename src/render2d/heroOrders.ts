import type { SimWorld } from '../sim/world.ts';
import type { RunCommand } from './ui/replay2d.ts';
import { TOWER_DEFS } from '../data/towers.ts';

type HeroOrder = Extract<RunCommand, { k: 'heroMove' | 'heroSkill' }>;

// Walk out through the gate, to a real point on the road. The guardian's existing
// rally logic knows where multiple roads meet. On PC leave the hero by the keep.
export function openingPost(world: SimWorld, automatic: boolean): HeroOrder {
  const path = world.groundPath;
  const post = { x: 0, y: 0, z: 0 };
  if (automatic) {
    const { x, z } = world.heroSystem.getFallbackRespawnPoint();
    return { k: 'heroMove', x, z };
  }
  path.sample(Math.max(0, path.totalLength - 3.5), post);
  return { k: 'heroMove', x: post.x, z: post.z };
}

// Client-side input assistance only. Choose a target from the live scene,
// record the order in the same log as manual clicks, and let the sim cast it.
// The sim already engages and blocks enemies around the hero's post.
export function mobileSkill(world: SimWorld): HeroOrder | null {
  const h = world.hero;
  const pool = world.enemyPool;
  if (!h || h.hp <= 0 || !pool.getActiveCount()) return null;
  for (const slot of [0, 1] as const) {
    if (h.skillCooldowns[slot] > 0) continue;
    const act = h.stats.actives[slot];
    const range = act.targetMode === 'self' || act.kind === 'shieldBash' ? act.radius : act.range;
    let aim: { x: number; z: number } | undefined;
    let closest = range * range;
    for (let i = 0; i < pool.getActiveCount(); i++) {
      const e = pool.items[pool.getActiveIndex(i)];
      if (!e.active || e.hp <= 0 || e.burrowed || (e.flying && h.heroId === 'bran')) continue;
      const d = (e.x - h.x) ** 2 + (e.z - h.z) ** 2;
      if (d <= closest) {
        closest = d;
        aim = e;
      }
    }
    if (!aim) continue;
    if (act.kind === 'overhaul') {
      // Let the engine prioritise disabled towers, but never waste the cast on bare road.
      if (!world.towers.some((t) => (t.stunTimer > 0 || TOWER_DEFS[t.type].role !== 'support')
        && (t.x - h.x) ** 2 + (t.z - h.z) ** 2 <= range * range)) continue;
      return { k: 'heroSkill', slot, x: null, z: null };
    }
    return { k: 'heroSkill', slot, x: aim.x, z: aim.z };
  }
  return null;
}
