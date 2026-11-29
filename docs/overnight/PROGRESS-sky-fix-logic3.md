# PROGRESS — hermes/sky-fix-logic3 (balance re-tune after the logic-audit fixes)

Base = hermes/sky-fix-logic (3 fix commits a1839985 / 04326e92 / 8150490f). Task: find which fix breaks
which gate check, make everything green with the smallest change, update docs/audit-logic.md.

## Tools (round 1)
- `/tmp/skyfl3_toggle.py <carry,stun,gold,xp|none> <out> -- cmd…` — reverts the named sim fixes in the
  working tree by string patch, runs cmd (timeout 1200), restores the files with `git checkout --`.
  (If a round is killed mid-run, check `git status` — src/sim/{combatSystem,enemySystem,world}.ts may be
  left patched; restore with `git checkout -- <file>`.)
- `/tmp/skyfl3_bisect.py <set>…` — runs the 6 failing test files per toggle set (~40 s each, 2 workers).
- Outputs in `.tune/` (gitignored).
- Endless-quit fix (#6) touches only record paths (waveReachedOneBased in battle2d/gameSession), no sim
  outcome → not toggled.

## Per-fix effect — failing vitest files (9 fails on base)

| revert set | fails | which |
|---|---|---|
| none (base) | 9 | beacon×2, chapterEnemies, cloudbreak×3, level2d l1c, qaBot l1c, teslaChains |
| carry (#4) | 3 | chapterEnemies, qaBot, teslaChains |
| stun (#3) | 9 | same as base |
| gold (#2) | 9 | same as base |
| xp (#5) | 8 | qaBot fixed |
| carry+xp | 2 | chapterEnemies, teslaChains |
| carry+gold | 3 | chapterEnemies, qaBot, teslaChains |
| carry+stun | 1 | qaBot |
| carry+stun+gold+xp | 0 | all 83 pass |

→ carry: beaconOverlap×2, cloudbreak×3, level2d l1c windows. stun: chapterEnemies (ch2), teslaChains
(i19 Hard Live Wire). xp: qaBot l1c slice. gold: no vitest effect.

Stun fix split (with carry+xp reverted): `stunbb` = blink/burrow hold (#3), `stunboss` = Dreadnought/
Tempest jam hold (U1), `stunpulse` = healer/warden pulse hold (U1).
| only this stun part active | chapterEnemies | teslaChains |
|---|---|---|
| stunbb | 21 misses | FAIL |
| stunboss | pass | pass |
| stunpulse | 10 misses | pass |

## Per-fix effect — sims (sim:balance ≈ 250–280 s)
| revert set | sim:balance |
|---|---|
| none (base) | FAIL ~70+ lines (L4..L16 legacy, l1c, i03–i45) — the brief's "only i44 + L8" was wrong |
| carry | FAIL 36 lines: ch1 i04–i14 (no blinkers there → pulse part), ch2 i18–i43 |
| carry+stun | PASS |

| carry+stunpulse | FAIL 31 lines (i12–i14, i16, i18–i43) |

## Greedy Normal chain probe (`.tune/chain.ts`, 25–50 s; `/tmp/skyfl3_chaincmp.py`, `/tmp/skyfl3_win.py`)
Islands whose greedy lives change vs the old chain (carry+stun reverted; gold+xp on — that state passes
sim:balance), and window/drop misses (i37 opens a chapter → its drop is allowed):
| active stun parts (carry reverted) | islands shifted | window/drop misses |
|---|---|---|
| all (bb hold + boss + pulse, as committed) | 26 | 19 |
| bb hold + boss | 22 | 15 |
| bb DEFER + boss + pulse | 20 | 15 |
| bb DEFER + boss | 14 | 9 |
| boss only | 5 (i10, i12 9→0, i13, i14, i16) | 3 |
| bb hold only | 20 | 13 |
| **bb DEFER only** | **10** | **7: i15 drop, i19, i26, i28, i30, i31 drop, i43** |
Shifts are direct (same with the old chain's entry kit), not chain-amplified.

## Decisions
1. **#4 fire-rate carry: REVERTED in the sim** (incl. RELOAD_EPS). Alone it moves ~26 ch1/ch2 islands +
   legacy L4–L16 + l1c + 5 scenario tests — far beyond "a few small data changes". Instead the shown
   rates become honest (effective shots/s of the quantized reload, incl. Overcharge/Beacon).
2. **#3 Blinker/Burrower (confirmed bug): kept, as a DEFER** — while stunned the blink/dive cannot fire;
   the charge keeps running and the jump/dive happens when the stun ends. Same player-visible rule
   (a stunned foe never teleports or dives), 10 islands moved instead of 20 for the held clock.
3. **U1 (healer/warden pulses, Dreadnought/Tempest jams held while stunned): reverted** to the
   pre-fix behaviour. It was an audit *design question*, not a confirmed bug; the boss-jam part alone
   takes i12 from 9 lost to 0 (Bran's bash cancels the Dreadnought's jam) — a design change. Left open
   in docs/audit-logic.md.
4. #2 mid-wave gold, #5 Easy XP, #6 endless quit: kept.

## Done
- [x] decisions 1–3 in src/sim (commit "fix(sim): keep the quantized reload…"); stunHoldsAbilities.test.ts
  rewritten (defer + U1 unchanged), audit fire-rate repro back to it.fails, new
  tests/sim/effectiveFireRate.test.ts; helpers `effectiveFireRate` / `effectiveRateGainRange` in
  src/data/towers.ts (NOT yet used by the UI).
- [x] qaBot l1c: the invariant in qa/bot/invariants.ts expected uncapped Easy XP → uses starsAwarded.

## State after the sim commit (gold #2 + xp #5 + defer #3 on, carry + U1 off)
- vitest 6 files: chapterEnemies (12 lines: i26, i19, i28, i30, i31 drop+frost, i34 weak, i43), teslaChains.
- sim:difficulty FAIL: Frostveil curve (i24 12, i28 14, i29 9, i30 4, i31 12, i32 7, i33 6 lives left);
  Eclipse climb (i37..i45 left 8,7,6,7,5,4,8,3,2 → i40 and i43 too high); 3★ share (23×2★, 10×3★);
  Hard 1–2★ & loses lives on every win (18/19); Hard i24 W 6/22 (want ≤5 left).

## Balance tuning (done, 4 commits "balance: …") — sim:balance PASS, sim:difficulty PASS
Tools: `.tune/score.ts` (per-island mirror of evaluateBalance + Workshop-max + teslaChains i19),
`.tune/tune.ts <id> <chain.json> <lostLo-Hi> <stars|any> [tries] [seed] [maxMut] [focusEnemy|-] [hard: narrow|lo-hi]`
(random knob search, ~1–3 min), `.tune/chain.ts` (Normal chain → JSON, 25 s).
Changes (old → new): i14 startingGold 360→375; i19 Low Bough bellrunners hpScale 1→0.9; i26 Counterweight
elite wardens 5→4; i28 Three Knocks wardens 5→4; i29 First Basket burrowers hpScale 1→0.9; i30 Two Ruts
rimebeetles 5→6 + Trestle Sings splitters 7→6; i31 Under Strain rimebeetles 8→10; i40 startingGold
425→430; i43 Under the Tongs splitters spawnInterval 0.84→0.76; i21 startingGold 345→375; i34 Bleed the
Main reedpipers 4→5; i09 Royal Convoy healers spawnInterval 1.05→0.95 (formations); i24 Wick Catches elite
splitters hpScale 1→1.1. Normal chain now equals the pre-fix chain except ±1 lost on i19/i20/i26/i29/i30.

## Round 2 (23:32 UTC)
- docs/audit-logic.md Status column + "Fix round 2" section committed (c2f8381a).
- FULL GATE GREEN on c2f8381a: tsc, lint, vitest 179 files / 2348 pass + 2 expected fail (maxWorkers=2, 99 s),
  sim:balance PASS (62 levels), sim:difficulty all PASS (Hard i24 W 2/22 1★), sim:items --workers=2 all PASS,
  sim:heroes runs to the end (informational report, no gate lines).
- Honest fire-rate display was already done in e752588e / 29d510b0 (2D spec+codex, 3D panel/radial/codex,
  Overcharge 60–66 %, Beacon range).
- New open item U15 in audit-logic.md: Workshop +1 %/+2 % fire-rate ranks often save no tick under the
  quantized reload (Fletcher r2 → archer II/III/Swallow 0 %). Logged as a design call, not changed
  (would move the Workshop-max check). Probe: `.tune/wsrate.ts`.

## Next
- Nothing required left. Optional: review the e752588e UI diff once more; otherwise BACKLOG DONE.
