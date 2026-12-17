import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/eventBus.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { LEVELS_2D, LEVEL_L1C } from '../../src/data/levels2d/index.ts';
import { HERO_IDS } from '../../src/data/heroes.ts';
import { NEUTRAL_RUN_MODIFIERS } from '../../src/data/runModifiers.ts';
import { SimWorld } from '../../src/sim/world.ts';
import { parseSimReplay, serializeSimReplay, SimReplayPlayer } from '../../src/sim/replay.ts';
import { mobileSkill, openingPost } from '../../src/render2d/heroOrders.ts';
import { applyRunCommand } from '../../src/render2d/ui/replay2d.ts';
import { skillArt } from '../../src/render2d/ui/upgradeArt.ts';
import { HERO_DEFS } from '../../src/data/heroes.ts';
import { counterTowers } from '../../src/i18n/data.ts';
import { TOWER_DEFS } from '../../src/data/towers.ts';

describe('hero input assistance', () => {
  it.each([false, true])('leaves the arch for a walkable post on every campaign island (auto %s)', (auto) => {
    for (const level of LEVELS_2D) {
      const world = new SimWorld(level, new EventBus(), NEUTRAL_RUN_MODIFIERS, { heroId: 'bran' });
      const post = openingPost(world, auto);
      expect(applyRunCommand(world, post), level.id).toBe(true);
      const goal = { x: 0, y: 0, z: 0 };
      world.groundPath.sample(world.groundPath.totalLength, goal);
      for (let i = 0; i < 360; i++) world.fixedTick(BALANCE.fixedDt);
      const h = world.hero!;
      expect(Math.hypot(h.x - goal.x, h.z - goal.z), level.id).toBeGreaterThan(2);
      expect(mobileSkill(world)).toBeNull();
      world.dispose();
    }
  });

  it.each(HERO_IDS)('uses skills with live targets and reproduces %s commands exactly on the verifier', (heroId) => {
    const world = new SimWorld(LEVEL_L1C, new EventBus(), NEUTRAL_RUN_MODIFIERS, {
      heroId, heroLevel: 6, seed: 1234, recordCommands: true,
    });
    expect(applyRunCommand(world, openingPost(world, true))).toBe(true);
    const slots = new Set<number>();
    for (let tick = 0; tick < 5400 && world.outcome === 'ongoing'; tick++) {
      if (world.waveSystem.canStartNextWave()) world.startNextWave();
      if (tick % 10 === 0) {
        const cmd = mobileSkill(world);
        if (cmd?.k === 'heroSkill' && applyRunCommand(world, cmd)) slots.add(cmd.slot);
      }
      world.fixedTick(BALANCE.fixedDt);
    }
    // Tobb needs an allied tower for Overhaul. This scenario deliberately has no towers.
    expect([...slots].sort()).toEqual(heroId === 'tobb' ? [0] : [0, 1]);
    const saved = parseSimReplay(serializeSimReplay(world.exportReplay()));
    expect(saved).toBeTruthy();
    const player = new SimReplayPlayer(LEVEL_L1C, saved!);
    expect(player.runToEnd().matchesHash).toBe(true);
    player.dispose();
    world.dispose();
  });

  it('illustrates every non-capstone node', () => {
    for (const def of Object.values(HERO_DEFS)) {
      for (const node of def.skillTree) if (!node.isCapstone) expect(skillArt(node.id), node.id).toBeDefined();
    }
  });

  it('does not offer restricted or ground-only towers against flyers', () => {
    expect(counterTowers('grunt', type => type === 'archer')).toEqual(['archer']);
    expect(counterTowers('flyer', () => false)).toEqual([]);
    expect(counterTowers('flyer').every(type => TOWER_DEFS[type].hitsFlyers)).toBe(true);
  });
});
