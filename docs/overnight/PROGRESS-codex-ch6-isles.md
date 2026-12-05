# sky6 / codex-ch6-isles

**Delivery complete, 2026-12-03.** Branch `codex/ch6-isles`, base `7154008b`, validated source `29880787`. Full handoff: `docs/sky6/codex-ch6-isles.md`.

## Done

- Sun Lens T1/T2/T3, Prism Split, Solar Flare and portrait; ImageGen sources, shared plot base and manifest entries. Commit `61edfdfc`.
- All nine painted islands, distinct roads, 17 plots each, three entries on i48/i54 and crossings on i49/i50/i54. Batch commits: `b1c52f69`, `ff36f9c7`, `abb467d7`.
- Four map resolutions, 2x/3x gate fronts, icons, mapLife masks/decoded fixtures and small ambient zones. Exact shared ch6 record and EN/TR strings, island translations, minimal i45-ending compatibility bridge; no new persistent/hash state.
- Temporary existing-foe waves: 18/18/19/19/20/20/21/21/22. All strong-plan hero/HP/seed variants win; all weak plans lose. Final strong-plan losses: 11/10/9/11/10/15/12/13/11.
- Final flight paths, phone frames, i48 plot and i54 keep/pad repairs committed as `29880787`. All nine satisfy 44 CSS px ring minimum and clear-HUD checks at 844×390 and 932×430.
- Only new-content tuning changed. Protected ch1–ch5 data, existing tower/enemy stats, sim/core/game/platform, packages/lock, store IDs, native configuration and CI match base. Manifest has 98 additions and no changed/removed existing fields. All 65 achievement IDs/names are unchanged; generated all-islands description is 46 → 55.
- Ground tests require exactly eight authored junction signatures and reject extra/missing ones. Flight checks remain strict. Original compositor inputs restored on Hermes; existing optional-DOM guards preserved.
- All eight full gates PASS: types 7s, lint 12s, Vitest 108s, balance 280s, difficulty 127s, items 544s, heroes 35s, build 12s. Vitest: 187 files, 2455 passed, 2 expected failures, 68 optional skips. Easy/Normal clear 55/55; Hard 23/55; weak Hard 2/55.
- All 18 final desktop/phone captures directly inspected; zero covered plots or browser errors. Representative low/reduced-motion checks pass. Final asset validator: 36 maps, 50 fronts, nine icons, six tower images; all JPGs total 4,356,714 bytes.
- All heavy work ran through `.hrun`, one command at a time. Final remote command exited 0 and copied back. No active `.hrun`, local heavy jobs, push or deployment. Full logs remain in ignored `.tune/final-gates/`.

## Next

No art/island implementation remains. Integrate with the other sky6 branches, then rerun the merged chapter's balance and acceptance checks.

- `sky6-tower`: Sun Lens runtime, tier-IV map binding, encyclopedia binding and campaign-kit use from i46. This branch's temporary build helper uses existing towers.
- `sky6-foes`: new ch6 foes and final story flow; preserve the i45 ending before ch6. Final ch6 waves/balance follow the tower/foe merge.
- Check new-foe introduction toasts after merge. QA seeds previously encountered ch1–ch5 foes, matching chapter arrival; fresh debug saves can show the existing enlarged toast over upper-left plots.

## Blockers

None for this delivery. Physical-device and owner play-through acceptance were outside this Hermes validation run.
