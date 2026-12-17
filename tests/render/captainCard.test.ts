import { afterEach, expect, it } from 'vitest';
import { captainTitle, type CaptainResult } from '../../src/render2d/captainCard.ts';
import { setLocale } from '../../src/i18n/index.ts';

const won: CaptainResult = {
  name: 'Sunlit Meadow', island: 'i01', wave: 12, waves: 12, won: true, stars: 3,
  lives: 20, lost: 0, stopped: 135, gold: 243, streak: 12, rescue: false, endless: false,
};
const lost = { ...won, won: false, stars: 0, lives: 0, lost: 20, streak: 0 };

afterEach(() => setLocale('en'));

it('gives last life and rescues priority over clean streaks', () => {
  expect(captainTitle(won)[0]).toBe('The Unbroken');
  expect(captainTitle({ ...won, rescue: true })[0]).toBe('Relief Captain');
  expect(captainTitle({ ...won, rescue: true, lives: 1, lost: 19 })[0]).toBe('Last Heart');
});

it('does not label restored lives as flawless or endless as the final wave', () => {
  expect(captainTitle({ ...won, lost: 2 })[1]).toBe('12 waves in a row with no leaks.');
  expect(captainTitle({ ...won, lost: 2, streak: 2 })[0]).toBe('Island Guardian');
  expect(captainTitle(lost)[0]).toBe('Last Watch');
  expect(captainTitle({ ...lost, endless: true })[1]).toBe('243 gold left in the vault.');
});

it('uses the real number stopped and the active language even on a first loss', () => {
  const first = { ...lost, wave: 2, stopped: 1, gold: 0 };
  expect(captainTitle(first)[1]).toBe('You stopped one enemy.');
  setLocale('tr');
  expect(captainTitle(first)[1]).toBe('1 düşmanı durdurdun.');
  expect(captainTitle({ ...first, stopped: 0 })).toEqual(['Gözcü', '2. dalgaya ulaştın.']);
  expect(captainTitle({ ...first, streak: 3 })[0]).toBe('Dalgakıran');
});
