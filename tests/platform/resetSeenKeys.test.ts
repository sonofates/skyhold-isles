/**
 * Settings → Reset progress behaves like a new install: the save, every per-browser "seen" mark of
 * the 2D front end and the market writer id all go (2D and 3D). Settings, language, key bindings and
 * audio stay.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { marketWriter } from '../../src/platform/marketWriter.ts';
import { createPlatformAdapter, setPlatformAdapter } from '../../src/platform/platform.ts';
import { resetProgressSave } from '../../src/platform/storage.ts';
import { RESET_SEEN_2D_KEYS, resetProgress2D, STORY_SEEN_KEY } from '../../src/render2d/ui/progress2d.ts';

const disk = new Map<string, string>();
const storage = {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => disk.set(k, v),
  removeItem: (k: string) => disk.delete(k),
};

beforeEach(() => {
  disk.clear();
  vi.stubGlobal('localStorage', storage);
  setPlatformAdapter(createPlatformAdapter({ bridge: null, mobile: null, storage }));
});
afterEach(() => {
  setPlatformAdapter(null);
  vi.unstubAllGlobals();
});

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...sourceFiles(p));
    else if (p.endsWith('.ts')) out.push(p);
  }
  return out;
}

describe('Reset progress clears seen marks and the market writer', () => {
  it('every 2D localStorage "seen" key in the source is on the reset list (or reset elsewhere)', () => {
    const keys = new Set<string>();
    for (const f of sourceFiles('src/render2d')) {
      for (const m of readFileSync(f, 'utf8').matchAll(/'(skyhold[a-z0-9_]*(?:seen|cards|spechint|pin)[a-z0-9_]*)'/g)) {
        keys.add(m[1]);
      }
    }
    // Already removed by name in resetProgress2D, or not a localStorage mark.
    const handled = new Set([
      STORY_SEEN_KEY,
      'skyhold2d_foes_seen_v1',
      'skyhold2d_title_seen_v1', // sessionStorage: the title shows once per tab session
    ]);
    const missing = [...keys].filter((k) => !handled.has(k) && !RESET_SEEN_2D_KEYS.includes(k));
    expect(missing).toEqual([]);
    for (const k of ['skyhold2d_chapter_cards_v1', 'skyhold2d_feats_seen_v1', 'skyhold2d_map_unlock_seen_v1', 'skyhold2d_map_stars_seen_v1']) {
      expect(RESET_SEEN_2D_KEYS).toContain(k);
    }
  });

  it('resetProgress2D removes the seen marks, keeps settings and gives a new market writer', () => {
    const writer = marketWriter();
    for (const k of RESET_SEEN_2D_KEYS) disk.set(k, '1');
    disk.set('skyhold_isles_language_v1', 'tr');
    disk.set('skyhold_isles_keys_v1', '{}');
    resetProgress2D();
    for (const k of RESET_SEEN_2D_KEYS) expect(disk.has(k)).toBe(false);
    expect(disk.get('skyhold_isles_language_v1')).toBe('tr');
    expect(disk.get('skyhold_isles_keys_v1')).toBe('{}');
    expect(marketWriter()).not.toBe(writer);
  });

  it('the 3D reset gives a new market writer too', () => {
    const writer = marketWriter();
    resetProgressSave(4);
    expect(marketWriter()).not.toBe(writer);
  });
});
