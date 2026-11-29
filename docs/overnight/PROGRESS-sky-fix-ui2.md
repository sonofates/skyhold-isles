# PROGRESS — hermes/sky-fix-ui2 (UI/UX audit fixes)

Task: finish every finding in docs/audit-ui-ux.md. Base wip commit 6b7b7558 (rescued, never compiled).
Turns 1-4 left nothing committed (no PROGRESS existed at turn 5 start) — turn 5 starts from 6b7b7558.

## How to QA (this branch)
- `npm ci` + `npm install --no-save happy-dom playwright` (fresh worktree has no node_modules).
- Driver on the dev server: `node qa/auditDriver.mjs --port=4591 --ctl=4592 --dev=1 --out=/tmp/skyfixui2-shots` (background),
  then `python3 qa/auditSend.py qa/auditSteps/f00.js --ctl=4592` (defines S.mk / S.battle) and the `f*.js` fix checks.
- One Chromium only: quit the driver (`python3 qa/auditSend.py --quit --ctl=4592`) before the sweep.

## Done (commits)
- wip commit reviewed: tsc/lint clean; full vitest: 2 credits tests failed → kept the 3D-mode licence lines (#27 kept:
  three/postprocessing/N8AO ship in dist/, /index.html reachable on the web build). Rescued items: #1 backGuard, #2 roll
  hides unnamed roles, #4 topbar fit + badge fit, #5 replay exit restores live world, #6 confirm safe=green, #8 chapter
  tab hit areas, #9 touch dock 44px, #10 wave chip hit areas, #13 caption, #16 items line, #18 pan arrow, #19 next isle
  from prologue + page stars, #21 dot, #24 speed 1x on every run.
- #17 title params stripped (main2d stripTitleParams) + Settings reopens without fade (`pu-instant`). Verified f17.js.
- #20 Buy x5 price + reason line (market.short5 / full5Short). Verified f20.js.
- #25 phone sheet titles (k .24, font -3px, title-y -141; story -78). Verified f25.js (no frame problems).
- #22 picker hides the briefing board (`pu-under`), Escape closes top sheet only. #23 Off stamp on red plate. f22.js.

- #7 briefing short phones (no medal with modes, board = screen height, chevron at 667). f07*.js.
- #3 rotate card (rotateCard.ts, CSS-gated, battle pauses; manifest orientation landscape). f03.js.
- #11 arrow on Archer token (BuildRing.buildToken), #12 no arrow while aiming, #14 tip 2 pan line. f11.js.
- Browser-verified rescued: #1 Back (f01), #6 colours, #4 130 % (f04), #5/#19/#24 (f05), #13 unit test.

- Turn 5: full gate green (vitest 2296, sim:balance, build), after-shots f*.jpg, Status column in docs/audit-ui-ux.md.
- Turn 6: #10 rethought — wave card is `pointer-events: none` and battle2d passes no onChip, so chips were never
  tappable; they are now `span role=img` without a handler (the ::before hit-area CSS removed). f10.js checks it.
  Phone confirm title capped like other sheet titles (#25).

- Turn 6: full sweep re-run on the build (EN 240 + TR 160 runs): 0 console errors, no regressions; remaining flags
  explained in the audit header (rotate card at p390, boards over buttons, scroll lists, 2560 Play = open animation,
  fx2560.js). Credits roll after-shot (f02.js); missing cited shots added. Final gate green: tsc, lint, vitest 2296
  passed (+19 expected-fail audit repros), sim:balance PASSED, build.

## Next
- Nothing left in scope. Backlog finished: 24 fixed, 1 partly (#14 wave card stays in its dock slot), 3 not changed
  (#15 logic branch, #26 art/owner, #27 3D mode still ships).
- #14 wave card over l1c's top-left cave: NOT moved (dock info slot is fixed by hudCheck); pan hint added instead.

## Known issues / decisions
- auditSweep's tap<44 reads the button box only (a `::before` hit area is invisible to it); the wave card is
  `pointer-events: none`, so anything inside it is not tappable at all.
- Without approval: no `git worktree add`, no `cp`/redirects outside the worktree — use python for file copies.
- Stay out of audit-logic parts (sim, progress2d reset (#15), titleScreen hydration, briefing gold number, foe card reward, codex numbers, i18n key cleanup).
- #26 report only (art). #15 belongs to the logic branch (progress2d reset).
