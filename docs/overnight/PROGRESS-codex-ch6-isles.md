# sky6 / codex-ch6-isles

Base: `7154008b`, branch `codex/ch6-isles`. All heavy work uses `.hrun`, one call at a time.

## Done
- Read chapter 4/5 plans, island/art handoffs and map-compose pipeline. No repository CLAUDE.md/AGENTS.md exists; user instructions apply. Graph MCP tools unavailable.
- Hermes dependencies restored from unchanged lockfile with `npm ci`: Pixi 8.23.0, Vite 8.3.8, TypeScript 5.9.3, Vitest 5.1.0. QA browser package isolated under ignored `.tune/browser-tools/node_modules/`.
- Sun Lens T1/T2/T3, Prism Split, Solar Flare and portrait generated with built-in ImageGen, packed on the real shared plot base, committed `61edfdfc`. Five ring matches >99.4%; contact sheet inspected.
- All nine unique terrain paintings, sun gates, road texture and icon atlas saved under `design/ch6/`. Every island has 17 plots; i48/i54 have three entries, i49 a figure-eight crossing.
- All nine islands registered with 18/18/19/19/20/20/21/21/22 temporary waves. Exact shared chapter entry/name/blurb installed. New island Turkish data translations included.
- Minimal i45-ending bridge preserves the existing ending milestone before ch6; no new persistent state. Reconcile with sky6-foes after merge.
- Batch 1 committed `b1c52f69`: filtered balance/robustness and six inspected captures pass. Greedy losses 9/12/9; weak plans lose.
- Batch 2 committed `ff36f9c7`: filtered balance/robustness and six inspected captures pass. Greedy losses 9/10/13; weak plans lose. i50 plot 15 moved off a jar, rebaked and rechecked.
- Batch 3 fully baked/masked. Filtered balance/robustness passes (12/11/13 lives lost), all weak plans lose. Targeted 4-file suite: 110 passed, 5 optional-DOM skips. Six captures inspected, zero covered plots/errors; low/reduced-motion passes.
- All maps ship 1x/1.5x/2x/3x and 2x/3x gate fronts, masks with decoded fixtures, small ambient zones. Authoring cameras solve phone fits without global renderer changes.
- Read-only integration audit against base: no changes to old island numbers, existing tower/enemy stats, sim/core/game/platform, package files/lock, native config or CI. Existing ending-test optional-DOM skip preserved.

## Next
- Final i54 goal y334 restores full-size keep; HP 4.1 → 4.2 compensates for changed combat timing. Data tests, filtered balance/robustness (11 lives lost), build and refreshed inspected captures pass. Asset validation: 36 maps, 50 fronts, nine icons, six tower images; JPG total 4,357,921 bytes.
- Commit batch 3.
- Run `.hrun 'bash .tune/final-gates.sh'`: all eight required full gates, sequential, timeout 1500 each, two workers where supported. Status and logs under ignored `.tune/final-gates/`.
- Resolve any new-island failures, finish handoff gate table, commit validation report. No push.

## Integration boundaries
- Sun Lens runtime, tier-IV map binding and campaign-kit availability from i46 belong to sky6-tower; this branch's temporary build helper uses existing towers.
- New ch6 foes and final story/flow belong to sky6-foes. Final ch6 waves/balance follow the merge.
- Fresh debug saves can show the existing large first-foe toast over upper-left plots; QA seeds foes encountered in ch1–ch5, matching campaign arrival. Check new-foe introduction after merge.
- No ch1–ch5 tuning changes, outside-worktree actions, push or deployment.
