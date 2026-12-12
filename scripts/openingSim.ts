/**
 * node --import tsx scripts/openingSim.ts
 * CSV comparison against shared island tuning. Only the medium route stops at
 * a defeat. Weak uses the planned entry kit and bare plays with towers alone.
 */
import { chapterOf } from '../src/data/chapters.ts';
import { starsAwarded, withCampaignTuning, withDifficulty } from '../src/data/difficulty.ts';
import { LEVELS_2D } from '../src/data/levels2d/index.ts';
import { NEUTRAL_RUN_MODIFIERS } from '../src/data/runModifiers.ts';
import { runLevelBalanceSim, type SimRunResult } from './balanceSim.ts';
import { balanceBuildOrder, mediumBuildOrder } from './lib/specializationBuilds.ts';
import { campaignKit } from './lib/campaignKit.ts';

function reportOpening(): void {
  const levels = LEVELS_2D.filter(level => (chapterOf(level.id)?.n ?? Infinity) <= 2);
  console.log('rules,difficulty,island,profile,attempt,outcome,firstLeak,lossWave,gold,towers,lives,stars,entryXp,entryStars');
  for (const tuned of [false, true]) {
    for (const d of ['normal', 'easy'] as const) {
      const planned = { xp: 0, stars: 0 };
      const medium = { xp: 0, stars: 0 };
      let blocked = false;
      for (const level of levels) {
        const mods = (base = NEUTRAL_RUN_MODIFIERS) => {
          const m = withDifficulty(base, d);
          return tuned ? withCampaignTuning(m, level.id) : m;
        };
        function record(r: SimRunResult, profile: 'planned' | 'weak' | 'bare' | 'medium', entry = { xp: 0, stars: 0 }, attempt = 1) {
          if (r.outcome === 'ongoing' || r.invalidActions) throw new Error(`Invalid ${profile} run on ${level.id}`);
          const stars = r.outcome === 'won' ? starsAwarded(r.stars, d) : 0;
          console.log([tuned ? 'campaign' : 'base', d, level.id, profile, attempt, r.outcome,
            r.waves.find(w => w.livesLost > 0)?.waveNumber, r.outcome === 'lost' ? r.waves.length : '',
            r.finalGold, r.towersBuilt, r.finalLives, stars, entry.xp, entry.stars].join(','));
          if (profile === 'medium' || profile === 'planned') {
            entry.xp += r.heroXp;
            entry.stars += stars;
          }
        }

        const kit = campaignKit(planned.xp, planned.stars);
        const loadout = { ...kit, modifiers: mods(kit.modifiers) };
        const order = balanceBuildOrder(level, 'greedy');
        record(runLevelBalanceSim(level, 'greedy', order, mods()), 'bare');
        record(runLevelBalanceSim(level, 'weak', balanceBuildOrder(level, 'weak'), loadout), 'weak', planned);
        record(runLevelBalanceSim(level, 'greedy', order, loadout), 'planned', planned);

        if (blocked) continue;
        for (let retry = 0; retry <= 2; retry++) {
          const own = campaignKit(medium.xp, medium.stars);
          const result = runLevelBalanceSim(level, 'medium', mediumBuildOrder(level, retry),
            { ...own, modifiers: mods(own.modifiers) });
          record(result, 'medium', medium, retry + 1);
          if (result.outcome === 'won') break;
          if (retry === 2) blocked = true;
        }
      }
    }
  }
}

reportOpening();
