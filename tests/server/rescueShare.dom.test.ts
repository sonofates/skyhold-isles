// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { results, type Attempt } from '../../demo/rescue.ts';
import type { SimReplayLog } from '../../src/sim/replay.ts';
import { shareProfile, islandOwner } from '../../src/challenge/profile.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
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
