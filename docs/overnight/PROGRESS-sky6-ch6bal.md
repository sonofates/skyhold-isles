# PROGRESS — sky6-ch6bal (Chapter 6 waves + balance)

Branch `hermes/sky6-ch6bal` (base `sky6/integration` 8c37ad9e). Deadline 09:00 TR (06:00 UTC).

## Round log
- R1 (2026-12-05 18:05 UTC →): docs read, npm ci, waves authored for i46–i54, rhythm profiles,
  tuned all 9 islands with a knob search, ch6 windows in balanceSim, TR titles, tests.
  Filtered `sim:balance --levels=i46..i54` PASSED; full `sim:difficulty` PASSED (29 two-star — margin 1
  over the "> half" rule). sim:items first FAILED (belt flipped to Gale Bell) → i48/i54 retuned (item-aware
  knob search `.tune/itemtune.ts`) → PASS. Browser QA found white-square foes (late prefetch ignored the
  manifest fallback) → fixed in assets2d.ts prefetchEnemyArt. QA shots done (10, 1.88 MB). Report drafted
  (docs/sky6/sky6-ch6bal.md, gate section placeholder). Full gate running (/tmp/ch6bal_gate.py →
  .tune/gate-*.txt). Gate GREEN at ~19:30 UTC; report complete.
  Then i46/i47 retuned for item margin (Ember 0.139 vs Gale 0.130), `tough` → `withHp`; gate GREEN
  again ~19:40 UTC, ch1–ch5 balance lines still byte-identical to base.
  Then i48 retuned for alt-hero margin (Sela 20 → 13 lost; HP 3.39, walls 1.12/2.07); qa/ch6beats.mjs
  (i50 air raid, i54 captain cards). Full gate green on the final data ~20:00 UTC.
  Tried and rejected: i53 loss spread via capped walls (alt heroes up to 21 lost → less robust);
  i54 knob variants (current already the most robust).
- R2 (20:01 UTC →): Codex portrait fallback for pending-art foes (codex2d `codexEnemyFallbackUrls` +
  codexSheet img onerror chain; test tests/render/codexPendingArt.dom.test.ts; browser qa/ch6codex.mjs on
  i01 → 0 failures, shot codex-pending-art-1920x1080.jpg). Render code only, no data change → balance
  sims not rerun; tsc / lint / full vitest (2836 passed) / build green.
  Then ch6 windows centred (i46 11-13, i47 12-14, i52 16-18; no data change) → sim:balance PASSED.
  Reviewed R1 runtime code (assets2d prefetch alias, balanceSim default-targeting fix): no issues.
  Considered and skipped: tinting the Codex stand-in portrait (placeholder art, goes away with the
  paintings); raising the sim:difficulty 2-star margin (29 vs 28 needed) would need ch6 data edits that
  risk the sim:items belt pick.

## Plan / checklist
- [x] 1. Real ch6 waves (i46–i54) with mirage (i47 w4), glasswing (i50 w5), dune_wyrm (i54 last wave, lane 0, glasswing escort, defeatOnStoryLeak)
- [x] 2. Rhythm profiles for i46–i54 in CAMPAIGN_RHYTHMS (18–22 waves, anchors keep intros in place)
- [x] 3. Subtitles EN/TR for i47/i50/i54 + per-island TR wave titles (src/i18n/sunspireTr.ts)
- [x] 4. ch6 balance windows (islandLossWindow) + tuned enemyHpScale / elite walls / finale walls
- [x] 5. sim:items / sim:heroes pass (difficulty PASSED; Sunspire curve check added)
- [x] 6. Browser QA shots i47/i50/i54 (port 4691) → docs/sky6/shots/sky6-ch6bal/ (qa/ch6waves.mjs)
- [x] 7. docs/sky6/sky6-ch6bal.md + full gate GREEN (19:30 UTC; ch1–ch5 sim:balance lines byte-identical to base)
- [x] 8. HUD wave preview/chips check for new foes + rhythm labels in browser (qa/ch6waves + qa/ch6beats)

## Next round
All task items are done and the full gate is green on the final data (see docs/sky6/sky6-ch6bal.md §6).
Nothing required is left (R2: backlog finished). Only optional ideas, each risky for the item-belt pick / robustness margins:
i53 loss spread (tried, rejected). Codex portrait fallback: DONE in R2.
If a later round changes ANY island data: rerun `.tune/items.ts` + full sim:items, sim:balance, sim:difficulty.

## Decisions
- Windows (lives LOST, 22 lives): i46 11-13, i47/i48/i49 12-14, i50 13-15, i51 14-16, i52/i53 16-18,
  i54 17-19 (R2: i46/i47/i52 shifted +1 so every greedy result is centred; sim:balance PASSED). First four ≤14 keep 2★ (sim:difficulty needs > half of Normal clears at 2★).
- Featured foes: i46 golem, i47 mirage, i48 carrier, i49 veilcaster, i50 glasswing, i51 burrower,
  i52 draftwing, i53 kilnback, i54 dune_wyrm.
- Dune Wyrm hpScale 0.68 (island HP 3.283): higher made every alternate hero lose (the wyrm leaks → defeat).
  Comparable absolute HP to the Sovereign (0.68×3.28 ≈ 2.2 vs 1.35×1.8 ≈ 2.4).
- Glasswing flights trimmed on i51/i54 (10-hit cap + short flight lines = flyer-dominated losses).
- Weak build plans on i49/i51/i54 moved one archer/tesla under the flight path (weak flyer share > 70 %).
- balanceSim: a tower built on its default targeting (Sun Lens = strongest) is no longer counted as a
  weak-script targeting change (base bug, failed i46–i54 weak).
- balanceSim: i54 set-piece check (molt once, ≥3 coils broken, wyrm never leaks).

- sim:items belt auto-pick (value/crystal over 55 islands): Ember 0.139 / Gale 0.130 / Heart 0.129. Gale Bell belt fails "Hard stays non-trivial" (ch2 Hard 3★). Any ch6 edit → re-run
  `.tune/items.ts` (ch6 item gains) before the full sim:items.
- assets2d.ts prefetch fix is outside "ch6 data" but needed (else new foes render as white squares).

## Known issues / open
- i53 loses everything in its finale (17 on the last wave) — fine for the window, less spread.
- i47 sits at the top of its window (13) but every variant gives exactly 13 (capped walls).

## Tools (gitignored `.tune/`)
- `.tune/ch6lib.ts` score(level) mirrors sim:balance/difficulty checks; `.tune/entry.json` caches the
  i46 entry kit. `node --import tsx .tune/probe.ts [ids] [--full]`.
- `.tune/tune.ts <id> <n> <seed> [--hpr=a:b --midr= --finr=]` random knob search; apply with
  `python3 /tmp/ch6bal_apply.py <id> '<json>'` (rewrites hp / mid elites / finale elite or wyrm).
- `.tune/dump.ts [ids] [-v]` compiled rhythm strings.
