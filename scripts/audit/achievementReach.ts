/**
 * Audit probe: which Steam achievements are reachable by a 2D player?
 * Builds a "maxed" 2D save (every island 3★ on Hard, every offered badge, every challenge the 2D
 * game can ever activate in `wonChallenges`, maxed heroes, long Daily streak, deep endless) and
 * lists achievements that are still not earned. Run: node --import tsx scripts/audit/achievementReach.ts
 */
import { completedVoyages } from '../lib/voyageProgress.ts';
import { STEAM_ACHIEVEMENTS, earnedSteamAchievementIds } from '../../src/platform/achievements.ts';
import { LEVELS_2D } from '../../src/data/levels2d/index.ts';
import { CHALLENGE_IDS_2D, challengesForLevel, type ChallengeId } from '../../src/data/challenges.ts';
import { HERO_IDS } from '../../src/data/heroes.ts';
import { createDefaultProgress } from '../../src/platform/storage.ts';
import { FEATS } from '../../src/game/feats.ts';
import manifest from '../../desktop/achievements.json' with { type: 'json' };

const n = LEVELS_2D.length;
const p = createDefaultProgress(n);
p.bestStars.fill(3);
p.clears.fill(5);
p.bestLives.fill(20);
p.bestEndlessWaves = LEVELS_2D.map((l) => l.waves.length + 60);
p.challengeClears = LEVELS_2D.map((l) => [...challengesForLevel(l)]);
p.difficultyWins = { easy: new Array(n).fill(1), normal: new Array(n).fill(3), hard: new Array(n).fill(3) };
const badgeIds = new Set<string>();
for (const l of LEVELS_2D) for (const c of challengesForLevel(l)) badgeIds.add(c);
const winnable = new Set<ChallengeId>(CHALLENGE_IDS_2D);
p.wonChallenges = [...winnable].filter((id) => !badgeIds.has(id));
p.daily = { lastDay: 20000, streak: 40, bestStreak: 40, total: 200 };
p.heroes = {
  selectedHero: HERO_IDS[0],
  roster: Object.fromEntries(HERO_IDS.map((id) => [id, { xp: 10_000_000, skills: [] }])),
} as typeof p.heroes;
p.campaignComplete = true;
p.expedition = completedVoyages();

const earned = new Set(earnedSteamAchievementIds(p, LEVELS_2D));
const out: string[] = [];
out.push(`2D islands: ${n}; difficulties: ${[...new Set(LEVELS_2D.map((l) => l.difficulty))].join(',')}`);
out.push(`challenge ids offered as badges: ${[...badgeIds].join(',')}`);
out.push(`challenge ids active in 2D (CHALLENGE_IDS_2D): ${[...winnable].join(',')}`);
out.push(`achievements: ${STEAM_ACHIEVEMENTS.length}, earned on maxed save: ${earned.size}`);
for (const a of STEAM_ACHIEVEMENTS) if (!earned.has(a.id)) out.push(`  NOT EARNED: ${a.id} (${a.category}) ${a.description}`);
const manIds = new Set((manifest as { achievements?: { id: string }[] }).achievements?.map((a) => a.id) ?? (manifest as { id: string }[]).map?.((a) => a.id) ?? []);
for (const a of STEAM_ACHIEVEMENTS) if (!manIds.has(a.id)) out.push(`  missing in desktop/achievements.json: ${a.id}`);
for (const id of manIds) if (!STEAM_ACHIEVEMENTS.some((a) => a.id === id)) out.push(`  extra in desktop/achievements.json: ${id}`);
for (const f of FEATS) {
  const m = f.measure(p, LEVELS_2D);
  if (m.current < m.target) out.push(`  feat not earned on maxed save: ${f.id} ${m.current}/${m.target}`);
}
process.stdout.write(out.join('\n') + '\n');
