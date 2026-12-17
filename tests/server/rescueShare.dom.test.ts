// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { results, type Attempt } from '../../demo/rescue.ts';
import type { SimReplayLog } from '../../src/sim/replay.ts';
import { shareProfile, islandOwner } from '../../src/challenge/profile.ts';
import { parseManifest } from '../../src/render2d/manifest.ts';
import { readFileSync } from 'node:fs';

const art = parseManifest(JSON.parse(readFileSync('public/art2d/manifest.json', 'utf8')));

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it('shows the leaking unit and its actual counter once, even without a score service', () => {
  const log = { levelId: 'i01', summary: { outcome: 'lost', waveReached: 2 } } as SimReplayLog;
  results(false, null, log, 'Sunlit Meadow', {
    enemy: 'grunt', type: 'cannon', caption: 'Place your Cannon at a bend.',
    count: 17, lives: 17, detail: '',
  }, undefined, art, 12);
  const dialog = document.querySelector('dialog')!;
  expect(dialog.querySelector('h1')?.textContent).toBe('Your keep fell.');
  expect(dialog.querySelector('.wave')?.textContent).toBe('Wave 2/12');
  expect(dialog.querySelector('.leak')?.textContent).toBe('17 Raider Grunts got through.');
  expect(dialog.querySelector('.raider')?.getAttribute('src')).toBe('/art2d/enemy-raider.webp');
  expect(dialog.querySelector('.counter img')?.getAttribute('src')).toBe('/art2d/tower-cannon-t1.webp');
  expect(dialog.querySelector('.main')?.textContent).toBe('Retry');
  expect(dialog.querySelector('.nickname, .whatsapp')).toBeNull();
});

it('paints the awarded stars, keeps the next island primary, and omits the leak on victory', () => {
  const log = {
    levelId: 'i01', summary: { outcome: 'won', waveReached: 12, stars: 2, lives: 11, gold: 163 },
  } as SimReplayLog;
  results(true, null, log, 'Güneşli Çayır', undefined, '/2d.html?level=i02', art, 12);
  expect(document.querySelector('.main')?.textContent).toBe('Sonraki ada');
  expect(document.querySelectorAll('.result-stars img[src$="/star.webp"]')).toHaveLength(2);
  expect(document.querySelectorAll('.result-stars img[src$="/star-empty.webp"]')).toHaveLength(1);
  expect(document.querySelector('.spoils')?.textContent).toContain('163 altın');
  expect(document.querySelector('.leak, .raider, .nickname')).toBeNull();
});

it('keeps a verified loss without a winning continuation private', async () => {
  const run: Attempt = {
    island: 'i01',
    seed: 1,
    handoff: null,
    attempt: 'test',
    revision: 'test',
    ...shareProfile('tr', 'Emre'),
  };
  const log = {
    levelId: 'i01',
    commands: [],
    summary: { stateHash: 'test', outcome: 'lost', waveReached: 3 },
  } as unknown as SimReplayLog;
  vi.stubGlobal('fetch', async () => ({
    ok: true,
    json: async () => ({ code: null, seconds: null, result: log.summary }),
  }));
  results(true, run, log, 'Güneşli Çayır');
  await vi.waitFor(() =>
    expect(document.querySelector('.status')?.textContent).toBe('Kurtarma yolu bulunamadı.'),
  );
  expect(document.querySelector('.sharing')?.children.length).toBe(0);
  expect(document.querySelector('dialog')?.textContent).toContain('Kalen düştü.');
  expect(document.querySelector('dialog')?.textContent).not.toContain('Kalem düştü');
});

it('uses a short public display name and localised fallback', () => {
  expect(islandOwner(shareProfile('en', 'Emre'))).toBe('Emre’s island');
  expect(islandOwner(shareProfile('tr', 'Emre'))).toBe('Emre’nin adası');
  expect(shareProfile('tr', '  ').displayName).toBe('Kaptan');
  expect(shareProfile('en', 'A'.repeat(40)).displayName.length).toBe(20);
  expect(shareProfile('en', '<Emre>\n').displayName).toBe('Emre');
});

it.each([
  ['Emre', 'Emre’nin'],
  ['Çağrı', 'Çağrı’nın'],
  ['İpek', 'İpek’in'],
  ['Cem', 'Cem’in'],
  ['Oğuz', 'Oğuz’un'],
  ['Özgür', 'Özgür’ün'],
  ['Ebru', 'Ebru’nun'],
  ['Gökçe', 'Gökçe’nin'],
  ['Öykü', 'Öykü’nün'],
  ['Su', 'Su’yun'],
  ['Barış', 'Barış’ın'],
  ['', 'Kaptan’ın'],
])('inflects the public name %s', (name, expected) => {
  expect(islandOwner(shareProfile('tr', name))).toBe(expected + ' adası');
});

it('uses Kaptan for a blank English name too', () => {
  expect(islandOwner(shareProfile('en', '  '))).toBe('Kaptan’s island');
});
