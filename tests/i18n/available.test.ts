import { describe, it, expect } from 'vitest';
import { setLocale } from '../../src/i18n/index.ts';
import { enemyCounter, islandWaveTitle } from '../../src/i18n/data.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
describe('counter text follows the roster', () => {
  for (const lang of ['tr','en'] as const) it(lang, () => {
    setLocale(lang);
    const archer = lang === 'en' ? 'Archer' : 'Okçu';
    expect(enemyCounter('flyer', t => t === 'archer')).toContain(archer);
    expect(enemyCounter('flyer', t => t === 'sunlens')).toContain(lang === 'en' ? 'Sun Lens' : 'Mercek');
    expect(enemyCounter('brute', t => t === 'cannon')).not.toContain(archer);
    expect(enemyCounter('flyer', t => t === 'cannon')).not.toContain(archer);
    expect(new Set([0,1,2].map(i => islandWaveTitle(getLevelById('i09')!, i))).size).toBe(3);
    setLocale('en');
  });
});
