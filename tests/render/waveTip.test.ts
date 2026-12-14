import { afterEach, expect, it } from 'vitest';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { ENEMY_DEFS } from '../../src/data/enemies.ts';
import { WAVE_COUNTERS } from '../../src/i18n/waveCounters.ts';
import { getLocale, setLocale } from '../../src/i18n/index.ts';
import { enemyName, towerShortName } from '../../src/i18n/data.ts';
import { counterLine, firstAppearances } from '../../src/render2d/ui/waveTip.ts';

const original = getLocale();
afterEach(() => setLocale(original));

it('briefs each enemy once per island, including simultaneous introductions and repeated lanes', () => {
  for (const level of LEVELS_2D) {
    const lines = firstAppearances(level);
    const types = new Set(level.waves.flatMap(w => w.groups.filter(g => g.count > 0).map(g => g.enemyType)));
    expect(lines.flat()).toHaveLength(types.size);
    for (const type of types) {
      const index = level.waves.findIndex(w => w.groups.some(g => g.count > 0 && g.enemyType === type));
      expect(lines[index]).toContain(type);
    }
  }
});

it.each(['en', 'tr'] as const)('has a short %s tactic for every enemy with legal tower suggestions', locale => {
  setLocale(locale);
  for (const type of Object.keys(ENEMY_DEFS) as (keyof typeof WAVE_COUNTERS)[]) {
    const [en, tr, ...choices] = WAVE_COUNTERS[type];
    const line = counterLine(type, () => false);
    expect(line).toBe(enemyName(type) + ' · ' + (locale === 'tr' ? tr : en));
    expect(en.length).toBeGreaterThan(10);
    expect(tr.length).toBeGreaterThan(10);
    for (const tower of choices) {
      expect(counterLine(type, id => id === tower)).toBe(line + ' (' + towerShortName(tower) + ')');
    }
  }
});
