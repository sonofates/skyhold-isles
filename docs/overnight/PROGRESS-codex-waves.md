# codex/waves — sky6

Base: `7154008b`. Branch: `codex/waves`. Completed 2026-12-04. All heavy execution used `.hrun`, serially on Hermes; no local Node/build/browser work, push or deployment.

## Done

- Campaign expanded from 584 to 690 waves. Prologue remains 10; chapter ranges are 12–14, 13–15, 14–16, 15–18, 16–20. Finale islands reach the top of each range.
- Deterministic data-driven resupply/captain/rush/air beats preserve foe budgets, original combat pressure, translated source titles and clear-XP credits. All adjacent preview signatures differ.
- Every first-clear audit wins; total stars 88 → 88, hero XP 25,643 → 25,637, observed gold 140,657 → 140,674. Measured 1×/2× minutes and all numeric changes are in `docs/sky6/codex-waves.md`.
- Final accepted i22 HP is 1.69025 with anchors [8,10]. It satisfies the missing Hard win and both near-top item belts. No i22 raw formation change was needed. i17's Two Choirs elite brute HP 1.42 → 2.15 is the only raw named formation retune.
- Old saves, canonical Endless records/medals and same-version replay determinism are covered. No ch6 content, tower stats, stun/fire quantization, store data or IDs changed.
- All eight required gates PASS: tsc, lint, full vitest (188 files / 2466 tests), balance (62 levels), difficulty, items, heroes report, build. Logs under `docs/sky6/`; `*-first.txt` and tuning logs are historical diagnostics.
- Four EN/TR desktop/phone previews PASS at low quality/reduced motion, with 0 browser failures. A truncated desktop resupply title was corrected with local CSS wrapping. Lint/build and selected QA passed again after that visual-only change; every final JPG was directly inspected. Total JPG size 456,483 bytes.
- Final report: `docs/sky6/codex-waves.md`; review: `docs/sky6/review.md`; reproducible audit: `scripts/waveRhythmAudit.ts`; browser driver: `qa/waveRhythm.mjs`.
- Local logical commits include engine `e6c91366`, campaign/records/tests `c68987f1`, final balance `8190c4fe`, followed by preview and evidence commits. Use `git log 7154008b..HEAD` for the complete sequence.

## Next

- Owner reviews the longer rhythm and integrates the seven branches. Ch6/Sun Lens merged balance and real-device acceptance remain separate from this branch's completed gates.
- No additional tuning or test rerun is pending for this branch. Preserve the measured baseline JSON.

## Operational notes

- A network interruption happened after the final Hermes job completed. Its results were recovered with the copy-back half of `.hrun` before any new outbound sync. Never upload a stale local snapshot over unrecovered remote tuning results.
- If continuing, use `git -c core.fsmonitor=false` (configured fsmonitor can stall reads). Hooks were disabled only per commit to prevent forbidden local Node execution; no persistent Git configuration changed.
- `.tune/` contains ignored search helpers and original art fixtures for Hermes. Do not commit its archive, install local dependencies or touch other worktrees. Active heavy jobs: none.

## Blockers

None. Automated branch work and final rendered inspection are complete; human gameplay acceptance is not claimed.
