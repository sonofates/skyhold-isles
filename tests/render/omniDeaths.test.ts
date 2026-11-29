import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { enemyArtFor, parseManifest, parseSheetJson } from '../../src/render2d/manifest.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import type { EnemyType } from '../../src/core/types.ts';

/**
 * Death clips of the 15 chapter-1/2 regular foes, cut from Omni video (tools/sprites/omni_deaths.py,
 * docs/handoff-omni-deaths.md) and played by EnemyLayer.playDeath on `enemyKilled`, like the ch3-ch5
 * foes. Each one is drawn with the walk sprite's px scale, so it is cut to the walk "down" figure.
 */
const ROOT = resolve(import.meta.dirname, '../..');
const ART = resolve(ROOT, 'public/art2d');
const RAW = JSON.parse(readFileSync(resolve(ART, 'manifest.json'), 'utf8')) as Record<string, unknown>;
const M = parseManifest(RAW);

/** Canvas size of a WebP file (VP8X extended header, which every alpha WebP has). */
function webpSize(path: string): { w: number; h: number } {
  const b = readFileSync(path);
  expect(b.toString('ascii', 0, 4)).toBe('RIFF');
  expect(b.toString('ascii', 8, 12)).toBe('WEBP');
  expect(b.toString('ascii', 12, 16)).toBe('VP8X');
  const u24 = (o: number): number => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
  return { w: u24(24) + 1, h: u24(27) + 1 };
}

function readJson(p: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(ART, p), 'utf8')) as Record<string, unknown>;
}

/**
 * Enemy type → manifest art, and the first source frame (24 fps) from which the clip's keyed figure
 * no longer changes (mask difference to the clip's frame 170 stays under 6 %, measured when the
 * sheets were cut). A death must end at or after it: the clip ends on the still pile.
 */
const FOES: readonly { type: EnemyType; art: string; settle: number }[] = [
  { type: 'grunt', art: 'raider', settle: 100 },
  { type: 'runner', art: 'runner', settle: 78 },
  { type: 'brute', art: 'brute', settle: 99 },
  { type: 'flyer', art: 'kite', settle: 74 },
  { type: 'healer', art: 'healer', settle: 107 },
  { type: 'splitter', art: 'splitter', settle: 100 },
  { type: 'warden', art: 'warden', settle: 87 },
  { type: 'burrower', art: 'burrower', settle: 77 },
  { type: 'carrier', art: 'carrier', settle: 83 },
  { type: 'blinker', art: 'blinker', settle: 111 },
  { type: 'golem', art: 'golem', settle: 104 },
  { type: 'mite', art: 'mite', settle: 95 },
  { type: 'hexer', art: 'hexer', settle: 91 },
  { type: 'tempest', art: 'tempest', settle: 82 },
  { type: 'boss', art: 'boss', settle: 120 },
];

describe('Omni death clips of the chapter-1/2 regular foes', () => {
  it('every foe type of the game now has a manifest death clip', () => {
    for (const type of Object.keys(ENEMY_DEFS) as EnemyType[]) {
      const entry = enemyArtFor(M, type, ENEMY_DEFS[type].flying ?? false);
      expect(M.enemies[entry.art]?.death, type).toMatch(/^anim\/.+-death\.json$/);
    }
  });

  it.each(FOES)('$type → $art: manifest wires anim/$art-death.json', ({ type, art }) => {
    const entry = enemyArtFor(M, type, ENEMY_DEFS[type].flying ?? false);
    expect(entry.art).toBe(art);
    expect(M.enemies[art].death).toBe(`anim/${art}-death.json`);
    // raw manifest too (parseManifest drops unknown or empty values)
    const raw = (RAW.enemies as Record<string, Record<string, unknown>>)[art];
    expect(raw.death).toBe(`anim/${art}-death.json`);
  });

  it.each(FOES)('$art: the grid fits the WebP, a 12 fps one-shot of 17-26 frames (<= 2.2 s)', ({ art }) => {
    const raw = readJson(`anim/${art}-death.json`);
    const parsed = parseSheetJson(raw, `${art}-death.webp`);
    expect(parsed.image).toBe(`${art}-death.webp`);
    const { w, h } = webpSize(resolve(ART, 'anim', parsed.image));
    const cols = raw.cols as number;
    expect(w).toBe(cols * (raw.frameW as number));
    expect(h).toBe(Math.ceil((raw.count as number) / cols) * (raw.frameH as number));
    expect(parsed.fps).toBe(12);
    expect(parsed.frames.length).toBeGreaterThanOrEqual(17);
    expect(parsed.frames.length).toBeLessThanOrEqual(26);
    expect(parsed.frames.length / parsed.fps).toBeLessThanOrEqual(2.2 + 1e-9);
    // feet anchor inside the frame, near its bottom (the pile lies on the ground)
    const [ax, ay] = raw.anchor as [number, number];
    expect(ax).toBeGreaterThan(0);
    expect(ax).toBeLessThan(raw.frameW as number);
    expect(ay / (raw.frameH as number)).toBeGreaterThan(0.85);
    expect(ay).toBeLessThanOrEqual(raw.frameH as number);
  });

  it.each(FOES)('$art: death is cut at the walk "down" sheet px scale', ({ art }) => {
    const raw = readJson(`anim/${art}-death.json`);
    const walk = readJson(M.enemies[art].sheet!.down);
    // playDeath copies the walk sprite's scale (walk frameH × 0.94 = manifest height), so the death's
    // first frame was scaled to the walk figure height (--fig-px): a figure that fills the walk frame
    // like the walk sheets do (0.8-0.95), and a death frame of comparable size.
    const figPx = raw.figPx as number;
    expect(figPx / (walk.frameH as number)).toBeGreaterThan(0.78);
    expect(figPx / (walk.frameH as number)).toBeLessThan(0.97);
    expect(raw.frameH as number).toBeGreaterThanOrEqual(figPx);
    expect(raw.frameH as number).toBeLessThanOrEqual((walk.frameH as number) * 1.4);
    expect(raw.frameW as number).toBeLessThanOrEqual((walk.frameW as number) * 2.4);
  });

  it.each(FOES)('$art: the clip ends on the settled pile', ({ art, settle }) => {
    const raw = readJson(`anim/${art}-death.json`);
    const src = raw.frames as number[];
    expect(src.length).toBe(raw.count);
    // source frames play forward, the last one is at or past the clip's settle frame
    for (let i = 1; i < src.length; i++) expect(src[i]).toBeGreaterThan(src[i - 1]);
    expect(src[src.length - 1]).toBeGreaterThanOrEqual(settle);
  });
});
