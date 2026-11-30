# PROGRESS — hermes/sky-fix-u1u15 (audit design calls U1 + U15)

Base = art-2d @ 4abc29c4. Task brief: lead decided U1 (stun DEFER for pulses + jams, ship only if ≤6
islands out of window) and U15 (Workshop fire-rate ranks give their stated gain via fractional credit).

## Tools
- `.tune/chain.ts <out.json> [--cmp=old.json] [--entry=old.json] [--from=id --to=id]` — Normal chain
  probe (greedy + campaign kit), ~30 s. `--entry` = each island enters with old.json's xp/stars (direct
  shifts only). Baseline: `.tune/base.json` (0 misses). `.tune/` is gitignored (rebuilt this round; the
  logic3 tools were in another worktree).
- happy-dom: `npm install --no-save happy-dom` (done).

## U1 — DONE: measured, NOT shipped (rule stated)
- pulses + jams defer: 10 moved / 9 out of window (direct). Pulses only: 8 out. Jams only: i14 6→0.
- Shipped instead: codex "Watch out" note on healer/warden/boss/tempest (EN+TR, `codex.stunKeeps`),
  `STUN_KEEPS_ABILITY` in codexSheet.ts, tests/render/codexStunRule.dom.test.ts, warden + Tempest cases
  in tests/sim/stunHoldsAbilities.test.ts. Shield Bash tooltip unchanged (longest skill line already).
- Doc: audit-logic.md U1 status + "U1 and U15 (round 3)" section.

## U15 — TODO
- Implement per-tower fractional Workshop credit in combatSystem reload.
- NOTE: campaignKit buys Workshop ranks from campaign stars → U15 also changes the Normal chain, not only
  the Workshop-max checks. Measure with chain probe.
- effectiveFireRate / shown rates incl. Workshop; perk text; tests (no-Workshop snapshot, 1%/2% gain,
  determinism).

## Gate — TODO (after U15)
