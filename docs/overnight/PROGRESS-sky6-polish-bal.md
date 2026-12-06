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
  → the 60 % check fails on SEVEN islands (i46 i47 i48 i50 i51 i52 i53), all must be fixed.
- [x] `--belt=` option in sim:items + runner-up belt checks (commit "sim: ch6 single-wave loss check…")
- [x] reproduced Gale Bell failure: `--belt=galeBell` → FAIL "Hard stays non-trivial: Ch2 Hard 3★ = 1/8 (i23)";
  i23 Hard campaign: no belt L @7, Ember belt W 8/22 2★, Gale belt W 16/22 3★. Other checks pass
  (Normal 436/620, weak Normal 5→15, Hard 22→40 (Ch2 8/9)).
- [ ] fix the seven ch6 islands (per-wave spread)
- [x] balanceSim single-wave share check (in, fails until islands are fixed)
- [ ] Gale Bell fix (Hard-only knob on the ch2 island)
- [ ] both-belt guard (sim check / test)
- [ ] gate + report

## Decisions / notes
