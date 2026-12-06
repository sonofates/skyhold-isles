# PROGRESS — sky6-polish-bal (base main ab92a0d7)

Task: (1) i53 losses spread over waves + balanceSim check "no ch6 greedy wave > 60 % of lives";
(2) sim:items passes with either belt (Ember Pot / Gale Bell) forced + free choice.
Deliver `docs/sky6/polish-bal.md`. Gate: tsc, lint, vitest --maxWorkers=2, sim:balance, sim:difficulty,
sim:items --workers=2 (+ each belt forced), sim:heroes, build. Heavy commands via `sky-heavy`.

## Round 13 (first round that committed anything; earlier rounds left no trace)
- [x] npm ci (worktree had no node_modules)
- [ ] baseline i53 per-wave loss table
- [ ] `--belt=` option in sim:items; reproduce Gale Bell failure
- [ ] i53 fix
- [ ] balanceSim single-wave share check
- [ ] Gale Bell fix (Hard-only knob on the ch2 island)
- [ ] both-belt guard (sim check / test)
- [ ] gate + report

## Decisions / notes
