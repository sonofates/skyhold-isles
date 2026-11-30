# FLOW — campaign, content, rendering and performance

Completed 2026-11-30 on `codex/flow`, from `ed4a6724`. Reviewed both prior audits and the paused pass before continuing; the unfinished WIP was reviewed and folded into a proper QA commit. Seven game defects and two QA defects are fixed. No confirmed FLOW defect remains open in the exercised paths.

All builds, tests, sims and browser work ran through `./.hrun` on Hermes, Node 22.23.4, one heavy job at a time. Vitest, item sims and the QA bot used at most two workers. No balance numbers, tower stats, artwork, prices, IDs, credits or branding changed. U1's stun/pulse rule and U15's intentional fire-rate quantization remain intact.

## Findings

| ID | Severity | Where | Reproduction | Status |
|---|---|---|---|---|
| F3-05 | major | `battle2d.ts`, EN/TR boot text | Launch with WebGL unavailable. Pixi's string preference silently selects Canvas; the first animated map mesh has no Canvas pipe, throws `updateRenderable`, and stalls the render loop on a blank/incorrect battlefield. | **Fixed.** Require the supported WebGL backend and show a localized actionable startup error when unavailable. Browser regressions cover normal WebGL and disabled WebGL in both languages. |
| F3-01 | minor | `src/render2d/enemyLayer.ts` | Kill a Warden during its melee attack. Its death clip inherits the attack sheet's fit multiplier and grows about 42%; foes with a smaller fit shrink instead. | **Fixed.** Death clips use their authored walk-down scale; the outgoing attack ghost retains its own pose. Renderer regressions cover both scale directions, mirroring and custom size. Warden attack, crossfade and death captures verify the rendered transition. |
| F3-02 | minor | `ui/dom.ts`, `ui/briefing.ts` | Repeatedly open/close sheets or briefings. Their scroll observers remain attached to removed elements, with pending animation-frame work. | **Fixed.** Each sheet disposes both observers and its scroll listener; the briefing also disposes its inner scroll region and pending focus. |
| F3-03 | minor | `ui/storyPanels.ts` | Close an intro/outro with Next or Skip. The vignette ResizeObserver is only disconnected by the programmatic handle, not these normal exits. | **Fixed.** All exits share cleanup, including queued framing work. Lifecycle regressions exercise normal buttons, Escape where allowed, and programmatic close. |
| F3-04 | minor | `ui/inGame.ts`, `ui/chapterState.ts`, `battle2d.ts` | Fresh campaign → win Prologue → Next Isle → win i01. The new direct route bypasses Chapter 1's title; subsequent map visits suppress it because the chapter has already been played. | **Fixed.** Keep Next Isle and show the due Chapter 1 title before entering i01. Shared card marks prevent repeats; existing suppression for old saves is preserved. Pure and DOM route regressions added. |
| F3-06 | minor | `src/render2d/enemyLayer.ts` | Kill an enemy while it walks away from the camera. Up-walk sheets can be authored in the opposite horizontal direction from death sheets; copying the live scale sign makes the corpse face the wrong way. | **Fixed.** Resolve death mirroring from movement facing and the authored down-facing direction. Left/right and pooled-reuse regressions pass in `enemyDeathScale.test.ts`. |
| F3-07 | minor | `ui/modes2d.ts`, one call in `ui/metaScreens.ts` | Open Daily before UTC midnight and start within the existing 30-minute grace period when both days select the same island (guaranteed with only Prologue cleared). The old URL omits the day and silently starts the new day's rules. | **Fixed.** Include the displayed UTC day in the link, retain that day's rules and reward identity within the existing grace window, and reject expired/invalid dates. Undated links retain compatibility. Nine regressions cover same-island rollover, reward idempotence and grace boundaries in `dailyLinks2d.test.ts`. |
| F3-Q1 | minor | `qa/bot/runner.ts` | Full bot flags i32/i40/i42/i44 Endless as missing Chapter 2 foes after only two endless waves. | **Fixed (QA only).** The assertion now follows the game's existing Ch5 → Ch4 → Ch2 roster precedence. Later rotations intentionally introduce older cameos later. Five regression cases compare generated waves. |
| F3-Q2 | minor | `qa/bot/invariants.ts` | i45 Easy or Endless: Sovereign splits while blocked by a soldier. The monitor reports an unmatched blocked parent UID after the run ends. | **Fixed (QA only).** `sovereignSplit` is a legal retirement event for the parent. Three regressions exercise real holds and splits, and preserve detection of unrelated missing unblocks. |

## Campaign and modes

Results are recorded under [`results/flow/`](results/flow/). Browser runs used one headless Chromium and one page on preview port 4482. The rendered campaign used normal routing, saves and story hooks with accelerated QA frames, extra gold and topped-up lives to isolate renderer/flow coverage. The separate full QA bot and balance gates checked the unmodified economy.

| Coverage | Completed evidence |
|---|---|
| Fresh campaign, every island and wave | **46/46 cleared**, in campaign order. Independent validation compares each island's observed enemies with its real wave roster. All **26 enemy types** appeared. No console/page/network errors or 404s. |
| Unlocks, transitions and ending | All five chapter titles, four between-chapter completion cards, three ending beats, credits and the campaign-complete card. The final campaign card replaces Chapter 5's ordinary completion card. Credits were inspected at a seeked frame and skipped, rather than allowed to roll naturally to the end. |
| Stars and first-win rewards | **138/138 stars**, each island cleared once, `campaignComplete=true`. Final crystal wallet **2,144 = 28 starter + 2,116 earned**; independent reward calculation matches. These stars reflect the boosted renderer run, not a balance benchmark. |
| Completion persistence | Campaign-complete card appears once and stays dismissed after reload. Completed map remains usable. |
| Daily, Turkish | Displayed day `20787` / i12 survives navigation in `dailyDay`; Turkish locale persists. Victory increments total 0→1 and records the same day. |
| Replay of a cleared island | Replay starts and advances. Escape restores wave 12, gold 95,455 and lives 20 exactly. Daily total remains 1; no duplicate reward. |
| Endless | i45 reaches **wave 28**, actively spawning the **12th generated wave** after 16 campaign waves; 11 generated waves have been cleared. Saved best wave is exactly 28. Landscape-phone capture at 844×390. |
| First-time coach and controls | Actual pointer/keyboard interactions build the suggested Archer and call the first wave. Speed changes to 3×. Restart confirmation defaults to Cancel; confirmed restart returns to wave 0, no towers and 1× speed. Turkish copy inspected. |
| New Game | Existing completed save is backed up, progress/coach/story reset, and only Prologue is unlocked. No separate New Game+ mode is shipped; post-campaign paths are replay, difficulty/challenges, Daily and Endless. |
| Art and animations | All eight tower families shown at tier III; all 26 enemy art rows complete, 129 browser art-presence checks and zero missing files. Attack/ghost/death transitions, chapter battle scenes and enemy/tower galleries inspected. No visible magenta fringe or new scale/z-order defect in these captures; frame/fringe/geometry regressions also pass. |
| Audio wiring | Running AudioContext with 1,694 source starts during the modes run. This verifies cue execution, not audible quality or device autoplay acceptance. Original-island music mapping is intentional and unchanged. |

Evidence: [`campaign-summary.json`](results/flow/campaign-summary.json), [`campaign.json`](results/flow/campaign.json), [`modes.json`](results/flow/modes.json). Representative JPGs: [Chapter 1](shots/flow/chapter-card-1.jpg), [finale](shots/flow/battle-i45.jpg), [ending](shots/flow/ending.jpg), [credits](shots/flow/credits.jpg), [completion](shots/flow/campaign-complete-card.jpg), [Daily TR](shots/flow/daily-win-tr.jpg), [Endless phone](shots/flow/endless-generated12-tr-phone.jpg), [New Game TR](shots/flow/new-game-map-tr.jpg), [enemy gallery](shots/flow/all-enemies.jpg), [tower gallery](shots/flow/all-towers.jpg), [Warden attack](shots/flow/warden-attack.jpg), [death blend](shots/flow/warden-death-blend.jpg), [death](shots/flow/warden-death.jpg).

The corrected full bot passes **1,181/1,181 scenarios**, **25,018,040 ticks**, **26 deterministic replays**, and the save sweep: greedy 46, weak 46, difficulty 145, abilities 46, heroes 702, challenges 92, Daily 54, Endless 50. Zero invariant violations. Its six previous alerts were F3-Q1/Q2; no game tuning was changed to silence them. See [`bot.json`](results/flow/bot.json).

## Loading and asset scope

All 46 battle navigations became playable in **1,207–2,886 ms**, median **1,711 ms**, on Hermes with a warm preview server/cache. These are navigation-to-playable measurements, not a cold-device startup promise. Raw per-island resource timings and bytes are in `campaign.json`.

Static inventory validates the actual `enemyArtSet` subset for every island, including summoned children, stand-in and soldiers: **zero missing files**. Full roster: 29 sets / 285 files / 35,931,484 compressed bytes. Prologue: 5 sets / 7,643,685 bytes. Finale: 20 sets / 26,231,170 bytes, excluding **9,700,314 bytes** of unrelated enemy art. Counts exclude maps, UI, towers, heroes and decoded GPU memory. See [`art-inventory.json`](results/flow/art-inventory.json).

## Performance and lifetime

Both late-game samples use i42, 17 towers, 3× speed, early wave calls and a 20-second active-combat measurement through wave 15. Viewport 1280×800, DPR 1, no CPU throttling. Each records simulation progress and rejects idle/end-screen samples. Extra QA resources keep combat running.

| Measurement | High | Low |
|---|---:|---:|
| Frames / average FPS | 223 / 11.0 | 498 / 24.4 |
| Frame time p50 / p95 / p99 / max, ms | 83.4 / 133.3 / 166.6 / 200.1 | 33.4 / 66.7 / 83.4 / 149.9 |
| Draw calls median / p95 | 43 / 61 | 18 / 30 |
| Maximum active enemies | 29 | 30 |
| Internal canvas | 1280×800 | 632×395 |
| Estimated decoded GL textures, MiB | 749.7 | 748.0 |
| JS script / task time per frame, ms | 8.87 / 92.82 | 5.67 / 40.78 |

These are **SwiftShader software-renderer measurements on shared Hermes**, not hardware FPS acceptance. Low quality reduces resolution/effects; the two live runs do not contain identical frames. GL estimates are texture allocation, not total process/GPU RSS. See [`perf-high.json`](results/flow/perf-high.json), [`perf-low.json`](results/flow/perf-low.json) and their [High](shots/flow/perf-high.jpg) / [Low](shots/flow/perf-low.jpg) captures.

| Lifetime exercise | Observed result |
|---|---|
| Finale waves 2→16, GC at wave boundaries | JS heap 14.26→16.72 MiB. Listeners 191–234 and DOM nodes 452–464; neither grows monotonically. Heap growth is measured, but its cause is not established by this sample. |
| Six battle visits: i01→i12→i24→i36→i42→i01 | Each runs 1,080 sim ticks (18 seconds) with 12 towers. Same-island return exactly restores 485.1 MiB GL allocation and 12.8 MiB heap. Each map return has 0 battle GL allocation, 3.8 MiB heap, 371 nodes and 73 listeners. These are exercised visits, not six completed battles. |
| i42 initial visit + five in-page retries | GL allocation stays 746.2 MiB; nodes stay 409 and listeners 164. Heap samples 13.3, 13.8, 13.9, 14.1, 14.3, 14.3 MiB. No accumulating textures/listeners observed in this sample; this is not a general leak-free claim. |

[`memory.json`](results/flow/memory.json) records zero errors/failures. Browser Back returns successfully without context loss, but Playwright disables bfcache, so a real persisted bfcache restoration is **not verified**. Physical-device performance, listening to audio and owner acceptance remain separate from these automated/rendered checks.

## Final gate

All eight required commands completed with exit code **0** on the final production source (`bead8414`; subsequent changes are QA evidence/docs only).

| Command inside `./.hrun` | Final output summary |
|---|---|
| `npx tsc --noEmit` | Passed, no diagnostics. |
| `npm run lint` | Passed, no lint errors. |
| `npx vitest run --maxWorkers=2` | **187 files passed; 2,397 passed, 2 expected fail (2,399)**; 120.01 s. The two existing `it.fails` cases describe intentionally quantized fire rates; U15 is unchanged. DOM tests ran, with no skipped suites. |
| `npm run sim:balance` | `Balance check PASSED: Greedy & Weak targets met across 62 level(s)!` |
| `npm run sim:difficulty` | All 13 assertions PASS. Campaign Easy 46/46, Normal 46/46, Hard 20/46; weak Hard 2/46. |
| `npm run sim:items -- --workers=2` | All seven assertions PASS. Normal belt retains 362/493 net lives lost; weak Normal 5→15 wins; Hard 20→31 wins; first-clear economy 2.95 items/island. |
| `npm run sim:heroes` | Exit 0; complete informational benchmark and island/hero/level matrix emitted. This script does not define pass/fail balance windows. The separate bot's 702 hero scenarios all pass. |
| `npm run build` | `✓ built in 3.63s`; existing >500 kB chunk advisory only. |

New scale/facing, Daily-date, sheet/story lifecycle, chapter-routing, Endless-roster and Sovereign-retirement regressions pass. Raw gate summary lines are preserved in [`gate-summary.txt`](results/flow/gate-summary.txt). Final artifact validation checks error arrays, reward totals, JPEG headers and the screenshot byte budget in [`deliverable-check.json`](results/flow/deliverable-check.json).

## Reproduction environment

The preview binds IPv6 localhost (`http://[::1]:4482`) because another agent initially occupied the assigned port on IPv4; no unrelated process was stopped. Browser tooling lives in ignored `.qa-deps/`; production dependencies use `package-lock.json`. Cached Chromium requires `--use-angle=swiftshader-webgl` on this host; `qa/pass3Run.mjs` applies verified flags. The normal boot probe asserts WebGL, and the unsupported-backend regression independently passes in EN and TR with WebGL disabled: [`boot-failure.json`](results/flow/boot-failure.json).

Run commands sequentially, never in parallel or locally:

```sh
./.hrun 'timeout 1500 python3 qa/withPreview.py --port=4482 --host=::1 --stream node --import tsx qa/pass3Run.mjs --probe=pass3Flow'
./.hrun 'node --import tsx qa/pass3CampaignSummary.mjs'
./.hrun 'timeout 1500 python3 qa/withPreview.py --port=4482 --host=::1 --stream node --import tsx qa/pass3Run.mjs --probe=pass3Modes'
./.hrun 'timeout 1500 python3 qa/withPreview.py --port=4482 --host=::1 --stream node qa/pass3Run.mjs --probe=perfMemory --fight=1 --restarts=5 --size=1280x800'
./.hrun 'timeout 1500 python3 qa/withPreview.py --port=4482 --host=::1 --stream node qa/pass3Run.mjs --probe=perfBattle --size=1280x800 --dpr=1 --cpu=1 --level=i42 --wave=8 --quality=high --seconds=20 --warm=3 --waitWarmBefore=1 --out=docs/pass3/results/flow/perf-high.json'
./.hrun 'timeout 1500 npm run --silent qa:bot -- --jobs=2 --json'
```

Repeat the performance command with `--quality=low` and its own output path. The 39 JPGs under `shots/flow/` total **3,912,984 bytes**, below 8 MB. No push or deployment was performed.
