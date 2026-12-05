import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyWin } from '../../src/game/progression.ts';
import { CAMPAIGN_ORDER, PLAYABLE_ISLAND_IDS } from '../../src/data/chapters.ts';
import { CHAPTER4_ENEMY_TYPES, CHAPTER5_ENEMY_TYPES, CHAPTER6_ENEMY_TYPES, CHAPTER_ENEMY_DEFS, CHAPTER_ENEMY_MELEE, CHAPTER_ENEMY_TYPES, ENEMY_DEFS, ENEMY_TYPES } from '../../src/data/enemies.ts';
import { getLevelById, LEVELS_2D, registeredChapterIslands } from '../../src/data/levels2d/index.ts';
import { ENEMY_MELEE } from '../../src/data/soldiers.ts';
import { DATA_TR } from '../../src/i18n/dataTr.ts';
import { enemyArtFor, parseManifest } from '../../src/render2d/manifest.ts';
import { GENERIC_STORY_ISLANDS } from '../../src/render2d/ui/storyBeats.ts';
import { ENEMY_LORE } from '../../src/ui/content/codexData.ts';
import { ENEMY_BADGE_META, ENEMY_ICON_SVGS } from '../../src/ui/icons.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const RAW = JSON.parse(readFileSync(resolve(ROOT, 'public/art2d/manifest.json'), 'utf8')) as Record<string, unknown>;
const M = parseManifest(RAW);
const onDisk = (p: string): boolean => existsSync(resolve(ROOT, 'public/art2d', p));
const CHAPTER = ['i17', 'i18', 'i19', 'i20', 'i21', 'i22', 'i23', 'i24'];

describe('chapter two is in the shipping campaign', () => {
  it('LEVELS_2D registers every shipping island exactly once, in chapter order', () => {
    const ids = LEVELS_2D.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Chapter 6's islands are built on another branch (codex/ch6-isles): until they land, its slots are
    // published but not registered (docs/sky6/sky6-foes.md). Every other published slot is registered.
    const SUNSPIRE = ['i46', 'i47', 'i48', 'i49', 'i50', 'i51', 'i52', 'i53', 'i54'];
    expect(ids).toEqual(PLAYABLE_ISLAND_IDS.filter((id) => !SUNSPIRE.includes(id) || getLevelById(id) !== null));
    expect(ids).toEqual(CAMPAIGN_ORDER.filter((id) => getLevelById(id) !== null));
    expect(registeredChapterIslands().map((l) => l.id)).toEqual(CHAPTER);
    for (const id of CHAPTER) expect(getLevelById(id)).toBe(LEVELS_2D[ids.indexOf(id)]);
    expect(ids.indexOf('i17')).toBe(ids.indexOf('i16') + 1);
  });

  it('clearing i16 unlocks i17 (and only i17)', () => {
    const p = createDefaultProgress(LEVELS_2D.length);
    const i16 = LEVELS_2D.findIndex((l) => l.id === 'i16');
    for (let i = 0; i <= i16; i++) applyWin(p, i, LEVELS_2D.length, 2, 10, []);
    expect(p.unlockedLevelIndex).toBe(i16 + 1);
    expect(LEVELS_2D[p.unlockedLevelIndex].id).toBe('i17');
  });

  it('every wave group on every island names a registered enemy with a melee profile', () => {
    for (const level of LEVELS_2D) {
      for (const wave of level.waves) {
        for (const g of wave.groups) {
          expect(Object.hasOwn(ENEMY_DEFS, g.enemyType), `${level.id} ${g.enemyType}`).toBe(true);
          expect(Object.hasOwn(ENEMY_MELEE, g.enemyType), `${level.id} ${g.enemyType}`).toBe(true);
        }
      }
    }
  });

  it('chapter islands have Turkish names, a painted story and their chart landmark', () => {
    const ui = (RAW.paintedUi ?? {}) as Record<string, string>;
    for (const id of CHAPTER) {
      expect(DATA_TR.islands[id]?.name, id).toBeTruthy();
      expect(DATA_TR.islands[id]?.subtitle, id).toBeTruthy();
      expect(GENERIC_STORY_ISLANDS).toContain(id);
      for (const part of ['intro', 'outro']) {
        expect(existsSync(resolve(ROOT, `public/art2d/ui/story-${id}-${part}-1.webp`)), `${id} ${part}`).toBe(true);
      }
      expect(ui[`island-${id}`], id).toBeTruthy();
    }
  });
});

describe('the four chapter enemies are fully registered', () => {
  it.each(CHAPTER_ENEMY_TYPES)('%s: defs, melee, roster order, codex, icons and translations', (type) => {
    expect(ENEMY_DEFS[type]).toBe(CHAPTER_ENEMY_DEFS[type]);
    expect(ENEMY_MELEE[type]).toBe(CHAPTER_ENEMY_MELEE[type]);
    // Before the two bosses: the bestiary lists them with the other regulars.
    const at = ENEMY_TYPES.indexOf(type);
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeLessThan(ENEMY_TYPES.indexOf('tempest'));
    expect(ENEMY_TYPES.at(-1)).toBe('boss');
    expect(ENEMY_LORE[type].counter).toBeTruthy();
    expect(ENEMY_BADGE_META[type].label).toBeTruthy();
    expect(ENEMY_ICON_SVGS[type]).toContain('<svg');
    expect(DATA_TR.enemies[type]?.name).toBeTruthy();
    expect(DATA_TR.enemies[type]?.counter).toBeTruthy();
  });

  it.each(CHAPTER_ENEMY_TYPES)('%s: own 2D art with down/up/side walk, attack and death sheets on disk', (type) => {
    const key = enemyArtFor(M, type, ENEMY_DEFS[type].flying).art;
    expect(key).toBe(type);
    const art = M.enemies[key];
    expect(art.mode).toBe('sheet');
    const sheet = art.sheet!;
    expect(sheet.side, 'sheet.side').toBeTruthy();
    expect(art.death, 'death').toBeTruthy();
    expect(art.attack, 'attack').toBeTruthy();
    for (const p of [art.file, sheet.down, sheet.up, sheet.side!, art.death!, art.attack!]) {
      expect(onDisk(p), p).toBe(true);
    }
  });

  it('registers the painted death clips for the chapter enemies', () => {
    const withDeath = Object.entries(M.enemies).filter(([, a]) => a.death).map(([k]) => k).sort();
    // Chapters four and five declare their clips ahead of the art (tinted fallback while pending,
    // see tests/sim/chapterFourEnemies.test.ts and tests/sim/chapterFiveEnemies.test.ts).
    // The 15 chapter-1/2 foes have Omni death clips too (tests/render/omniDeaths.test.ts).
    const chapterOneTwo = ['raider', 'runner', 'brute', 'kite', 'healer', 'splitter', 'warden', 'burrower', 'carrier',
      'blinker', 'golem', 'mite', 'hexer', 'tempest', 'boss'];
    // Chapter six likewise (docs/sky6/foe-art-needs.md).
    expect(withDeath).toEqual([...CHAPTER_ENEMY_TYPES, ...CHAPTER4_ENEMY_TYPES, ...CHAPTER5_ENEMY_TYPES, ...CHAPTER6_ENEMY_TYPES, ...chapterOneTwo].sort());
  });
});
