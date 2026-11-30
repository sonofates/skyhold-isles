# PROGRESS — hermes/sky-fix-u1u15 (audit design calls U1 + U15)

Base = art-2d @ 4abc29c4. Task brief: lead decided U1 (stun DEFER for pulses + jams, ship only if ≤6
islands out of window) and U15 (Workshop fire-rate ranks give their stated gain via fractional credit).

## Tools
- `.tune/chain.ts <out.json> [--cmp=old.json] [--entry=old.json] [--from=id --to=id]` — Normal chain
  probe (greedy + campaign kit), ~30 s. `--entry` = each island enters with old.json's xp/stars (direct
  shifts only). Baseline: `.tune/base.json` (0 misses). `.tune/` is gitignored (rebuilt this round; the
  logic3 tools were in another worktree).
- `.tune/kitranks.ts`, `.tune/famgain.ts`, `.tune/shotsnap.ts` — kit Workshop ranks per island, real
  Workshop gain per family, no-Workshop shot table.
- `/tmp/skyu1u15_gate.py [filter…]` — full gate, sequential, stops at first failure; log `.tune/gate.log`,
  per-step output `.tune/gate-*.out`.
- happy-dom: `npm install --no-save happy-dom` (done).
- `git revert` / cherry-pick need approval here → revert = `git checkout <parent> -- files` + commit.

## U1 — DONE (fef03bdf): measured, NOT shipped, rule stated
- pulses + jams defer: 10 moved / 9 out of window (direct). Pulses only: 8 out. Jams only: i14 6→0.
- Shipped: codex "Watch out" note on healer/warden/boss/tempest (EN+TR, `codex.stunKeeps`),
  `STUN_KEEPS_ABILITY` in codexSheet.ts, tests/render/codexStunRule.dom.test.ts, warden + Tempest cases
  in tests/sim/stunHoldsAbilities.test.ts. Shield Bash tooltip unchanged (longest skill line already).

## U15 — DONE: credit built (3f8c7e57), reverted (42e3b0da), honest text (cec03a05)
- Credit = exact average gain, bit-identical without Workshop, deterministic (tests in 3f8c7e57).
- BUT campaignKit buys Fletcher/Powder/Storm r1 from i04, r2 from i14 → 35 Normal islands move
  directly (27 misses). Same scale as the rejected reload carry → reverted.
- Shipped: honest rank text (real range per family, EN+TR), shown rates incl. Workshop on the quantized
  timing (3D panel/radial, in-run 2D codex), tests/data/workshopRateText.test.ts.
- DECISION FOR THE LEAD: full U15 gain = revert 42e3b0da + campaign re-tune (~30 islands).

## Gate — GREEN on cec03a05
tsc, lint, vitest 182 files / 2366 pass + 2 expected fail (maxWorkers=2, 105 s), sim:balance PASS
(62 levels, 232 s), sim:difficulty all PASS (Hard i24 W 2/22 1★, 24×2★ / 9×3★), sim:items --workers=2
PASS (431 s), sim:heroes runs to the end, build OK. No sim change on the branch, so the balance output
equals the base.

## Next
- Nothing required left. Open for the lead: U15 full gain (needs ~30-island re-tune, code in 3f8c7e57).
