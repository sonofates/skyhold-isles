# PROGRESS — sky6-polish-bal (base main ab92a0d7)

Task: (1) i53 losses spread over waves + balanceSim check "no ch6 greedy wave > 60 % of lives";
(2) sim:items passes with either belt (Ember Pot / Gale Bell) forced + free choice.
Deliver `docs/sky6/polish-bal.md`. Gate: tsc, lint, vitest --maxWorkers=2, sim:balance, sim:difficulty,
sim:items --workers=2 (+ each belt forced), sim:heroes, build. Heavy commands via `sky-heavy`.

## Round 13 (first round that committed anything; earlier rounds left no trace)
- [x] npm ci (worktree had no node_modules)
- [x] baseline per-wave losses (greedy Normal, campaign kit; `.tune/chain.ts`, 8 s, gitignored dir):
  i46 12 lost, max wave 9 (75 %) · i47 13 / 9 (69 %) · i48 13 / 13 (100 %) · i49 13 / 7 (54 %) ·
  i50 14 / 12 (86 %) · i51 15 / 11 (73 %) · i52 17 / 11 (65 %) · i53 17 / 17 (100 %) · i54 18 / 8 (44 %)
  → the 60 % check failed on SEVEN islands (i46 i47 i48 i50 i51 i52 i53).
- [x] `--belt=` option in sim:items + runner-up belt checks
- [x] reproduced Gale Bell failure: `--belt=galeBell` → FAIL "Hard stays non-trivial: Ch2 Hard 3★ = 1/8 (i23)";
  i23 Hard campaign: no belt L @7, Ember belt W 8/22 2★, Gale belt W 16/22 3★ (6 lost ≤ 7 = Master 3★).
- [x] i23 Hard fix: new `LevelDef.hardEnemyHpMul` (SimWorld, Hard only), i23 = 1.09; test
  `tests/sim/hardIslandTuning.test.ts`
- [x] ch6 spread: i53, i46, i47, i50, i51, i52, i48 retuned (each commit lists old → new). New chain
  (lost / per-wave): i46 11 [2 3 6] · i47 13 [6 4 3] · i48 13 [2 4 2 5] · i49 13 [6 7] · i50 13 [4 2 7] ·
  i51 15 [6 1 1 6 1] · i52 16 [6 2 2 6] · i53 17 [4 6 7] · i54 18 [6 1 8 3]
- [x] gate GREEN on final data (18:05–18:30 UTC): tsc, lint, vitest 235 files / 2840 passed + 2 expected fail
  (happy-dom --no-save), sim:balance PASSED 71 levels (non-ch6 lines identical to main), sim:difficulty 14/14
  (ch1–ch5 rows identical to main), sim:items free 11/11 (incl. runner-up Gale Bell belt), --belt=emberPot 7/7,
  --belt=galeBell 7/7, sim:heroes identical to main, build ok
- [x] report docs/sky6/polish-bal.md

## Status: BOTH PROBLEMS DONE, gate green. Nothing left on the task list (task says: stop, no extra work).

## Decisions / notes
- Probe tooling lives in `.tune/` (gitignored): chain.ts (Normal chain cache), probe.ts (random knob search
  + full robustness check per island), i23hard.ts (i23 Hard per belt × hardEnemyHpMul).
- Non-i53 islands: only the ≤ 60 % rule is required; I aimed ≤ 55 % + ≥ 3 leaking waves; finale-biggest only
  enforced for i53.
- i48: mid golem walls make alternate heroes lose (three roads; only Bran holds) → mid losses from tough
  Cloud Haulers instead.
- i23 Hard HP knob is chaotic (×1.04 → every belt 3★, ×1.08 all lose) but ×1.06–1.2 never gives 3★;
  ×1.09 picked (both belts 14/22 2★, item-less Hard still lost at wave 7 as before).
