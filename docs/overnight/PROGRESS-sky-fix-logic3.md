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

## Decisions
(pending)

## Next
- sim:balance / sim:difficulty per toggle (one at a time).
- inspect qaBot (xp), chapterEnemies + teslaChains (stun) failures.
