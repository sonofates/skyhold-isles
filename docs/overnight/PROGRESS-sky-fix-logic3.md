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

## Next
- implement decisions 1–3 in src/sim; update stunHoldsAbilities.test.ts + audit fire-rate test.
- honest fire-rate display (tooltip/spec/codex).
- qaBot l1c failure (caused by #5 Easy XP) — inspect.
- sim:difficulty per state; then tune i15/i19/i26/i28/i30/i31/i43 + teslaChains (i19 Hard).
