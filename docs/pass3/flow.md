# FLOW — campaign, content, rendering and performance

Worktree: `wt-flow`. Node 22.23.4; one heavy job at a time, Vitest and QA bot limited to two workers. Read the prior logic and UI audits before this pass. No balance numbers, tower stats, artwork, prices, IDs, credits or branding changed.

## Findings

| ID | Severity | Where | Reproduction | Status |
|---|---|---|---|---|
| F3-05 | major | `battle2d.ts`, EN/TR boot text | Launch with WebGL unavailable. Pixi's string preference silently selects Canvas; the first animated map mesh has no Canvas pipe, throws `updateRenderable`, and stalls the render loop on a blank/incorrect battlefield. | **Fixed.** Require the supported WebGL backend and show a localized actionable startup error when unavailable. Browser regressions cover normal WebGL and disabled WebGL in both languages. |
| F3-01 | minor | `src/render2d/enemyLayer.ts` | Kill a Warden during its melee attack. Its death clip inherits the attack sheet's fit multiplier and grows about 42%; foes with a smaller fit shrink instead. | **Fixed.** Death clips use their authored walk-down scale; the outgoing attack ghost retains its own pose. Two renderer regressions cover both scale directions, mirroring and custom size. |
| F3-02 | minor | `ui/dom.ts`, `ui/briefing.ts` | Repeatedly open/close sheets or briefings. Their scroll observers remain attached to removed elements, with pending animation-frame work. | **Fixed.** Each sheet disposes both observers and its scroll listener; the briefing also disposes its inner scroll region and pending focus. |
| F3-03 | minor | `ui/storyPanels.ts` | Close an intro/outro with Next or Skip. The vignette ResizeObserver is only disconnected by the programmatic handle, not these normal exits. | **Fixed.** All exits share cleanup, including queued framing work. Lifecycle regressions exercise normal buttons, Escape where allowed, and programmatic close. |
| F3-04 | minor | `ui/inGame.ts`, `ui/chapterState.ts`, `battle2d.ts` | Fresh campaign → win Prologue → Next Isle → win i01. The new direct route bypasses Chapter 1's title; subsequent map visits suppress it because the chapter has already been played. | **Fixed.** Keep Next Isle and show the due Chapter 1 title before entering i01. Shared card marks prevent repeats; existing suppression for old saves is preserved. Pure and DOM route regressions added. |
| F3-Q1 | minor | `qa/bot/runner.ts` | Full bot flags i32/i40/i42/i44 Endless as missing Chapter 2 foes after only two endless waves. | **Fixed (QA only).** The assertion now follows the game's existing Ch5 → Ch4 → Ch2 roster precedence. Later rotations intentionally introduce older cameos later. Five regression cases compare generated waves. |
| F3-Q2 | minor | `qa/bot/invariants.ts` | i45 Easy or Endless: Sovereign splits while blocked by a soldier. The monitor reports an unmatched blocked parent UID after the run ends. | **Fixed (QA only).** `sovereignSplit` is a legal retirement event for the parent. Three regressions exercise real holds and splits, and preserve detection of unrelated missing unblocks. |

## Verification and evidence

Results are recorded under [`results/flow/`](results/flow/). Browser evidence uses one headless Chromium and one page on preview port 4482. The rendered campaign driver uses the normal campaign routing, saves and story hooks with accelerated QA frames and extra gold/lives to isolate renderer/flow coverage; the separate full QA bot and required balance gates check the unmodified economy.

The preview binds IPv6 localhost (`http://[::1]:4482`) because another agent initially occupied the assigned port on IPv4. No other process was stopped. Browser tooling lives in the ignored `.qa-deps/` directory; production dependencies were restored from `package-lock.json`. The cached Chromium requires `--use-angle=swiftshader-webgl` on this host; the old full-ANGLE flags produced no WebGL context. `qa/pass3Run.mjs` applies the verified flags, and `pass3BootProbe.mjs` asserts the actual renderer is WebGL. The unsupported-backend failure also reproduced with locked dependencies, independently of that tooling setup.

The initial full bot ran all 46 islands, 1,181 scenarios and 25,018,040 simulation ticks. It passed 1,175 scenarios; all six failures were the two harness defects above. All 46 greedy, 46 weak, 46 ability, 702 hero, 92 challenge and 54 Daily scenarios passed. Save sweep passed and 26 deterministic replays matched. The corrected full-bot result is recorded below after verification.

Static enemy-art inventory covers all 46 island rosters plus summoned children, the default stand-in and barracks soldiers: **zero missing files**. Complete roster: 29 art sets, 285 files, 35,931,484 compressed bytes. Prologue subset: 5 sets / 7,643,685 bytes; finale subset: 20 sets / 26,231,170 bytes, excluding 9,700,314 bytes of unrelated enemy art. These figures exclude maps, UI, towers, heroes and decoded GPU memory; see [`art-inventory.json`](results/flow/art-inventory.json).

The existing reset implementation already clears chapter, coach, story, foe and map-animation seen flags. No separate New Game+ mode is shipped; post-campaign paths are cleared-island replay, difficulty/challenges, Daily and Endless. Original-island music mapping is intentional and was preserved.

## Final gate

Final output summaries and browser measurements will be filled from completed runs before this report is committed.
