import { readFileSync } from 'node:fs';
import { RenderTexture, Sprite, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { I19 } from '../../src/data/levels2d/i19.ts';
import type { EnemyArtRuntime, LoadedArt } from '../../src/render2d/assets2d.ts';
import { EnemyLayer } from '../../src/render2d/enemyLayer.ts';
import { WorldLayers } from '../../src/render2d/layers.ts';
import { parseManifest } from '../../src/render2d/manifest.ts';
import { MapView } from '../../src/render2d/mapView.ts';
import { createSwing, createSwingPose } from '../../src/render2d/meleeAnim.ts';
import type { FighterState, MeleeDirector } from '../../src/render2d/meleeDirector.ts';
import type { ProcTextures } from '../../src/render2d/procTextures.ts';
import { createEnemyEntity } from '../../src/sim/entities.ts';

const manifest = parseManifest(JSON.parse(readFileSync('public/art2d/manifest.json', 'utf8')));

describe('enemy death figure scale', () => {
  it.each([0.88, 1.42])('keeps the walk scale when killed during an attack fitted by ×%s', (figScale) => {
    const walk = RenderTexture.create({ width: 200, height: 240 });
    const attack = RenderTexture.create({ width: 300, height: 300 });
    const death = RenderTexture.create({ width: 320, height: 260 });
    const spec = manifest.enemies.warden;
    const runtime: EnemyArtRuntime = {
      key: 'warden', spec, mode: 'sheet', base: walk, frames: [walk], frameAnchors: [],
      sheet: { seqs: [[walk], [walk]], fps: 12, anchor: [0.5, 0.95] },
      attack: { frames: [attack], fps: 12, anchor: [0.5, 0.95], impact: 0, figScale },
      death: { frames: [death], fps: 12, anchor: [0.5, 0.95] },
      back: null, backAnchor: [0.5, 0.95], mound: null,
      tintMul: 0xffffff, scaleMul: 1, fallbackOf: null, frontFile: '',
    };
    const map = new MapView(Texture.WHITE, I19.layout2d);
    const layers = new WorldLayers(map.world);
    const art = { manifest, enemies: { warden: runtime } } as unknown as LoadedArt;
    const layer = new EnemyLayer(art, map, layers, { shadow: Texture.WHITE } as ProcTextures);
    const enemy = { ...createEnemyEntity(0), uid: 7, type: 'warden' as const, x: 3, prevX: 3, z: -2, prevZ: -2, scaleOverride: 1.3 };
    const fighter = {
      swing: { ...createSwing(), t: 0 }, pose: createSwingPose(),
      engaged: true, facing: -1, offX: 0, offZ: 0, flash: 0, idle: 0,
    } as FighterState;
    layer.setMelee({ enemy: () => fighter } as unknown as MeleeDirector);
    layer.drawWalker(0, enemy, 1, 0, null);
    const live = layers.actors.children.find(c => c instanceof Sprite && c.texture === attack)! as Sprite;
    const scale = spec.height * I19.layout2d.pxPerUnit * enemy.scaleOverride / (walk.height * 0.94);
    expect(Math.abs(live.scale.x)).toBeCloseTo(scale * figScale);
    expect(live.scale.y).toBeCloseTo(scale * figScale);

    layer.playDeath(enemy.uid);
    const corpse = layers.actors.children.find(c => c instanceof Sprite && c.texture === death)! as Sprite;
    const ghost = layers.actors.children.find(c => c !== live && c instanceof Sprite && c.texture === attack)! as Sprite;
    expect(corpse.scale.x).toBeCloseTo(Math.sign(live.scale.x) * scale);
    expect(corpse.scale.y).toBeCloseTo(scale);
    // The outgoing pose retains the actual attack size through the crossfade.
    expect(ghost.scale.equals(live.scale)).toBe(true);
    expect(corpse.position.equals(live.position)).toBe(true);
    map.root.destroy({ children: true });
    for (const texture of [walk, attack, death]) texture.destroy(true);
  });

  it.each([-1, 1])('keeps horizontal facing %s when a back-walking foe dies', (direction) => {
    const down = RenderTexture.create({ width: 200, height: 240 });
    const up = RenderTexture.create({ width: 200, height: 240 });
    const death = RenderTexture.create({ width: 320, height: 260 });
    const spec = manifest.enemies.warden;
    expect(spec.sheet).toMatchObject({ facing: 'right', facingUp: 'left' });
    const runtime: EnemyArtRuntime = {
      key: 'warden', spec, mode: 'sheet', base: down, frames: [down], frameAnchors: [],
      sheet: { seqs: [[down], [up]], fps: 12, anchor: [0.5, 0.95] },
      attack: null, death: { frames: [death], fps: 12, anchor: [0.5, 0.95] },
      back: null, backAnchor: [0.5, 0.95], mound: null,
      tintMul: 0xffffff, scaleMul: 1, fallbackOf: null, frontFile: '',
    };
    const map = new MapView(Texture.WHITE, I19.layout2d);
    const layers = new WorldLayers(map.world);
    const art = { manifest, enemies: { warden: runtime } } as unknown as LoadedArt;
    const layer = new EnemyLayer(art, map, layers, { shadow: Texture.WHITE } as ProcTextures);
    let lastCorpse: Sprite | undefined;
    for (const facing of [direction, -direction]) {
      layer.reset();
      const enemy = { ...createEnemyEntity(0), uid: facing + 2, type: 'warden' as const, x: 0, prevX: 0, z: 0, prevZ: 0 };
      layer.drawWalker(0, enemy, 1, 0, null);
      enemy.x = facing * 0.25;
      enemy.z = -0.5;
      layer.drawWalker(0, enemy, 1, 0.25, null);
      const live = layers.actors.children.find(c => c instanceof Sprite && c.texture === up && c.visible)! as Sprite;
      // The authored back view faces left; the death clip faces right.
      expect(Math.sign(live.scale.x)).toBe(-facing);
      layer.playDeath(enemy.uid);
      const corpse = layers.actors.children.find(c => c instanceof Sprite && c.texture === death)! as Sprite;
      const ghost = layers.actors.children.find(c => c !== live && c instanceof Sprite && c.texture === up && c.visible)! as Sprite;
      expect(Math.sign(corpse.scale.x)).toBe(facing);
      expect(ghost.scale.equals(live.scale)).toBe(true);
      if (lastCorpse) expect(corpse).toBe(lastCorpse);
      lastCorpse = corpse;
    }
    map.root.destroy({ children: true });
    for (const texture of [down, up, death]) texture.destroy(true);
  });
});
