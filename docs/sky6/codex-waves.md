# Sky6 — campaign wave rhythm

Branch: `codex/waves`. Base: `7154008b`. The Prologue and chapters 1–5 now contain **584 → 690 waves** (+18.15%), with contrasting resupply, captain, rush and air encounters. All eight required code/simulation/build gates passed on Hermes; final preview verification is documented below. No i46+ content is changed.

| Chapter | Old → new total waves | New waves per island |
|---|---:|---:|
| Prologue | 10 → 10 | 10 |
| 1 | 94 → 115 | 12–14 |
| 2 | 108 → 126 | 13–15 |
| 3 | 113 → 134 | 14–16 |
| 4 | 125 → 145 | 15–18 |
| 5 | 134 → 160 | 16–20 |

Every chapter finale reaches the top of its range. The full island table below records the original count, final count, featured foe, complete rhythm and measured game-clock duration.

## Format and rules

- `src/data/levels2d/campaignRhythm.ts` defines the count, featured foe and extra beats for each of i01–i45. The playable registry compiles these once. The raw island definitions remain the authored encounter inputs; the Prologue and i46+ pass through unchanged.
- `waveRhythm.ts` detaches a small formation from an existing middle wave. It never duplicates a late wave, introduces a new foe type/lane, or mutates the input. The first two waves and finale stay intact. Dusk Hound packs and high-HP signature groups stay together.
- A **breather** has up to four light foes and up to 24 clear gold; a **captain** is one empowered armoured foe; a **rush** compresses a fast group to at most 0.3 s between spawns; an **air raid** isolates a flying formation. The remaining authored waves supply build-up, mixed elite pressure, multiple gates and the finale. Extra formations have their own approach/build pause, making the longer count meaningful.
- The signature aggregates type, lane, elite flag and count independently of group order. Tests prohibit identical consecutive compositions across the compiled campaign.
- Optional `anchors` choose nearby authored middle waves when an evenly spaced beat disrupts a signature encounter. They change encounter placement; they do not change enemy stats or runtime rules. Accepted anchors and absolute island HP overrides are stored separately in `campaignRhythmTuning.ts`.
- Every wave carries optional `rhythm` metadata: `kind`, `pressureIndex`, `sourceIndex` for an original named wave, and `extra` for a detached beat. No new mutable simulation state or save field is required. HP, Meteor, Ember Pot, Cloudguard and Sky Purse use authored combat pressure; the HUD uses actual wave numbers.
- The existing preview chips show the real counts and elite marks. Eight short EN/TR rhythm labels use the required contiguous `// [codex-waves]` blocks. Authored Turkish titles retain their original index after insertion.

## Economy and compatibility

Foe counts per type/lane stay fixed. A promoted captain's extra bounty is deducted from its donor's clear bonus. Other clear gold is redistributed, not added. Splitter/carrier secondary income remains attached to the original foe counts. Each extra beat shares its donor's 12-XP clear credit; overlapping early calls still credit every original wave once. Early-call gold is scaled by `(original waves - 1) / (new waves - 1)`, rounded per call.

The first-clear audit progresses its own hero XP and Workshop stars through the full campaign. Durations include the ordinary between-wave countdown and human-paced scripted purchases; free initial placement is excluded. 2× estimates halve simulation time, so actual decision time can make human runs longer.

Endless generation and combat scaling use the authored story length. The intentional island HP retunes still apply to Endless's starting difficulty; extra displayed wave numbers do not inflate its formations or pressure. Existing saved Endless records retain their canonical numbering and medal meaning; new results are normalized at the record boundary, while displayed wave numbers follow the longer campaign. Cloud/save-code values remain unchanged. Daily keeps its deterministic island/challenge selection and plays that island's updated campaign waves. Older replay logs may produce different outcomes under the revised content, as authorized; same-version replay determinism and legacy saves are covered by the passing regression suite.

## Chapter 6 adoption

No i46+ data or chapter definition is edited here. After merge, ch6 may call `arrangeWaveRhythm(authoredWaves, { count, featured, beats })` before registration or add an explicit profile to `CAMPAIGN_RHYTHMS`. There must be one beat per extra wave, a suitable non-final donor for each beat, and enough donor clear gold to fund captain promotion. Keep its 18–22 targets and its authored boss/introductions. The generator is pure and works with any registered `EnemyType`; preserve metadata for pressure and localized title lookup.

## Small shared-file edits

- `levels/types.ts`: optional metadata and stable authored story-count helper.
- `world.ts`, `itemSystem.ts`, `abilities2d.ts`, `abilityBar2d.ts`: use authored combat pressure for wave-scaled abilities/items and their tooltip.
- `i18n/data.ts`, `en.ts`, `tr.ts`: stable source-title lookup and short rhythm labels.
- `render2d/ui/progress2d.ts`: normalize new Endless record writes to the authored story boundary.
- `game/feats.ts`, `platform/achievements.ts`: interpret stored records against that same boundary; achievement IDs and thresholds stay fixed.
- `render2d/ui/briefing.ts`, `ending2d.ts`, `metaScreens.ts`, `modeBits.ts`, plus two local lines in `battle2d.ts`: convert canonical records to the current displayed wave number and retain medal meaning.
- `scripts/balanceSim.ts`: expose game-clock duration for the report; acceptance windows and simulation behavior are unchanged.
- `render2d/ui/wavePreview2d.css`: allow the existing header to wrap so the resupply label and gold amount remain readable. Phone chip-only presentation stays intact.

These pressure and record hooks are necessary outside wave-owned files: using the displayed ordinal would otherwise inflate ability damage, item value and Endless records. No ch6 data, new tower, art, FX module, render performance setting, store identifier or price is changed.

## Named formation retunes

- **i17, Two Choirs, elite brute group (lane 0): HP ×1.42 → ×2.15.** The late resupply pause restored spells before this encounter, removing the old ground breach. Raising every enemy's HP harmed alternate heroes; this local formation change restores ground pressure while the island multiplier moves 2.0128 → 1.98261. The accepted search result loses 8 lives (previously 7), retains 2 stars, and clears with all unlocked heroes and the four HP perturbations. Counts, lanes, spawn intervals and gold stay fixed.

## Validation

Every build, test, simulation and browser run used `.hrun`, serially on Hermes. Initial `npm ci` completed there. Acceptance windows, tower stats, fire quantization and stun rules were not weakened or changed.

| Required command | Result | Evidence |
|---|---|---|
| `npx tsc --noEmit` | PASS, exit 0 | [tsc.txt](tsc.txt) |
| `npm run lint` | PASS, exit 0 | [lint.txt](lint.txt) |
| `npx vitest run --maxWorkers=2` | PASS: 188 files, 2466 tests; 13 files/67 tests skipped, 2 expected failures | [vitest.txt](vitest.txt) |
| `npm run sim:balance -- --workers=2` | PASS, 62 levels; alternate heroes and HP ±1.5%/3% included | [balance.txt](balance.txt) |
| `npm run sim:difficulty -- --workers=2` | PASS, all Easy/Normal/Hard windows | [difficulty.txt](difficulty.txt) |
| `npm run sim:items -- --workers=2` | PASS, paired/progressing kits, difficulty and economy | [items.txt](items.txt) |
| `npm run sim:heroes -- --workers=2` | PASS, hero report completed; this does not mean every level-1 hero wins every island | [heroes.txt](heroes.txt) |
| `npm run build` | PASS, exit 0; Vite's large-chunk advisory remains | [build.txt](build.txt) |

Normal earns 24 two-star and 9 three-star first clears. Bare Hard wins 10/19 in the opening cohort and 4/9 in chapter 3; all 19 Hard wins earn 1–2 stars. The selected belt retains 349/488 Normal lives lost, raises weak Normal wins 5 → 14 and weak Easy wins 35 → 36, and raises Hard wins 19 → 31 without clearing everything. Its chapter-3 Hard wins have no three-star clears. Existing crystal economy affords 2.95 items/island on first clears and 3.59 in typical play.

The final i22 correction is HP **1.88 → 1.69025** with authored anchors **[8, 10]**: Normal loses 13 → 10 lives, still earns 2 stars, and Hard clears with 5 lives/1 star. Both near-top Ember and Gale belts passed the candidate check before the full default item matrix passed. i13's anchors [5, 6] preserve the weak Easy belt win; i27's HP 1.625 → 1.4658 removes the overly easy Hard belt result. These fixes change content, not the acceptance windows. The only raw named formation edit is i17, described above; the proposed i22 formation fallback was never needed.

The fresh progressing audit clears all 46 painted islands, preserves each island's total authored foe count and each original clear-XP credit, and keeps first-clear stars at 88. [Baseline](waves-baseline.json), [final data](waves-current.json), [audit output](audit.txt), and [review findings](review.md) are retained. Earlier `*-first.txt`/tuning logs are diagnostic history; the table above points to the authoritative passing results.

## Preview verification

The browser driver uses one Chromium, port 4486, four serial states, low quality and reduced motion. Desktop checks cover the EN resupply reward and TR elite captain. Phone checks cover the TR air raid and the EN 20th-wave finale, including actual enemy counts and elite marks. The first rendered review found the resupply title truncated; its header now wraps within the same card width. Lint/build and the selected browser checks passed again after that CSS-only correction. The driver waits for the requested wave's HUD before freezing, avoiding an initial/fading card in the capture.

All four final JPGs were opened and visually inspected after the last CSS edit. The resupply title/reward is complete, the captain's elite marker is visible, and phone chips stay inside their parchment cards. Phone headers are intentionally hidden by the existing compact layout; actual foe/count chips remain visible. Browser assertions report **4 previews, 0 failures**, full card opacity, no desktop title clipping, low quality and reduced motion applied, and no page errors. Final file dimensions were checked with Pillow on Hermes. Total JPG size is **456,483 bytes**, below the 8 MB limit.

| State | Final screenshot |
|---|---|
| i05 resupply, EN, 1366×768 | [Resupply](shots/codex-waves/i05-breather-en-1366x768.jpg) |
| i05 captain, TR, 1366×768 | [Captain](shots/codex-waves/i05-captain-tr-1366x768.jpg) |
| i45 air raid, TR, 844×390 | [Air raid](shots/codex-waves/i45-air-tr-844x390.jpg) |
| i45 wave-20 finale, EN, 844×390 | [Finale](shots/codex-waves/i45-finale-en-844x390.jpg) |

Evidence: [browser assertions](wave-preview-qa.json), [final-file validation](visual.txt). QA-only Playwright was installed on Hermes with `--no-save --package-lock=false --ignore-scripts`; its browser cache stays under remote `node_modules`, and no package/lock file changed. Reproduce in that environment with `./.hrun 'PLAYWRIGHT_BROWSERS_PATH="$PWD/node_modules/.cache/sky6-playwright" python3 qa/withPreview.py --port=4486 node qa/waveRhythm.mjs'`. The captured route is `/2d.html?level=<island>&lang=<language>&desktop=<0-or-1>&quality=low`.

## Remaining acceptance

No code or balance gate is left open. Human judgment of the longer play rhythm and the combined seven-agent build still belongs to the owner. Chapter 6 and Sun Lens integration are outside this branch; their merged balance and device acceptance must be checked after those agents' changes land. This run uses four selected browser states, not a full-island browser sweep. No push or deployment was performed.

## Measured campaign

Baseline and final rows come from fresh, progressing first clears, using the same greedy script and campaign kit. The campaign has **584 → 690 waves**. Prologue remains 10. Normal scripted island times range from **5.89 to 15.95 minutes at 1×**, approximately **2.94–7.97 at 2×** (excluding initial placement and human decision time). These are game-clock measurements, not simulator CPU time.

Rhythm: T tutorial, V vanguard/build-up, B breather/resupply, R rush, E elite column, A air raid, S split gates, C captain, F finale. The expanded beats' exact donor indices, groups and bonus gold are in `waves-current.json`.

| Island | Old → new waves | Featured foe | Full rhythm | Minutes at 1×, old → new | New at 2× |
|---|---:|---|---|---:|---:|
| l1c | 10 → 10 | grunt | T T T T T T T T T T | 6.45 → 6.45 | 3.23 |
| i01 | 10 → 12 | brute | V V R E B A R C A R V F | 5.37 → 5.89 | 2.94 |
| i02 | 10 → 12 | boss | V V V V C A A V B A V F | 7.10 → 7.58 | 3.79 |
| i03 | 10 → 12 | splitter | V V V A B E V V C E E F | 11.33 → 11.85 | 5.93 |
| i04 | 10 → 12 | brute | V R R A C V A A B A V F | 6.59 → 7.12 | 3.56 |
| i05 | 10 → 13 | flyer | V A V V A A A C V B V A F | 6.41 → 7.62 | 3.81 |
| i06 | 11 → 13 | boss | V R V V A B V V C E V V F | 10.74 → 11.85 | 5.92 |
| i07 | 11 → 13 | runner | V R V V A C E V V B E E F | 10.52 → 11.16 | 5.58 |
| i08 | 11 → 14 | flyer | V V V A B E V C V E V A E F | 12.56 → 13.94 | 6.97 |
| i09 | 11 → 14 | boss | V V V A B V V C E A A E V F | 11.23 → 12.39 | 6.19 |
| i10 | 11 → 13 | mite | S S S R S B E A S C S E F | 6.49 → 6.97 | 3.49 |
| i11 | 11 → 13 | golem | V V V V E V C V E B E E F | 9.12 → 10.41 | 5.20 |
| i12 | 12 → 14 | hexer | V V V R V B E V V C E E E F | 14.90 → 15.95 | 7.97 |
| i13 | 12 → 14 | bellrunner | S S S S A R C E R B S S E F | 12.45 → 13.22 | 6.61 |
| i14 | 12 → 14 | reedpiper | S S R S A E R B S C E E E F | 7.92 → 8.88 | 4.44 |
| i15 | 12 → 14 | draftwing | V R R V A C V E R B R E E F | 11.37 → 12.32 | 6.16 |
| i25 | 12 → 14 | golem | S S R S R E E B E E E C E F | 6.59 → 7.37 | 3.69 |
| i26 | 13 → 15 | carrier | S R R R C S E E E E E E E B F | 7.48 → 7.84 | 3.92 |
| i16 | 13 → 15 | kilnback | S R R S B A S E S S C R E E F | 10.63 → 11.24 | 5.62 |
| i17 | 12 → 14 | bellrunner | S S V S R S S A E S B E C F | 6.07 → 6.86 | 3.43 |
| i18 | 12 → 14 | kilnback | V V R V C R V B V V E E E F | 8.73 → 10.01 | 5.00 |
| i19 | 12 → 14 | draftwing | R S A S R B E R E C E E E F | 6.99 → 7.67 | 3.84 |
| i20 | 12 → 15 | splitter | S R V S B S V R C E E R E E F | 6.69 → 7.93 | 3.96 |
| i21 | 12 → 15 | golem | V R A R B E E E C E E A E E F | 9.35 → 10.56 | 5.28 |
| i22 | 13 → 15 | reedpiper | S R S S R A E E E C E B E E F | 8.18 → 8.82 | 4.41 |
| i23 | 13 → 15 | kilnback | S R A S S B E E E E E E C E F | 8.71 → 9.29 | 4.65 |
| i27 | 13 → 16 | draftwing | S R V S B S E C E E E A E E E F | 6.88 → 7.61 | 3.81 |
| i24 | 14 → 16 | tempest | S R A S B S E E E C E E E E E F | 8.68 → 9.11 | 4.56 |
| i28 | 13 → 15 | kilnback | S R R S S S B E E E E E C E F | 6.78 → 7.57 | 3.79 |
| i29 | 13 → 15 | rimebeetle | S R R S S E S C E B E E E E F | 7.80 → 8.80 | 4.40 |
| i30 | 13 → 15 | rimebeetle | R R S S S B E E E E C E E E F | 7.74 → 8.90 | 4.45 |
| i31 | 14 → 16 | sledguard | R S S R B S E S C E E S E E E F | 7.93 → 8.54 | 4.27 |
| i32 | 14 → 16 | sledguard | R V V V R B E E E V C E E E E F | 11.34 → 11.95 | 5.98 |
| i33 | 14 → 16 | rimebeetle | S S V R S C E E E E A B E E E F | 8.80 → 9.41 | 4.70 |
| i34 | 14 → 17 | sledguard | R V V A V V B E V E C E E V E E F | 12.21 → 13.56 | 6.78 |
| i35 | 15 → 17 | rimebeetle | S R S R E S C E E V E E S E B E F | 8.73 → 9.12 | 4.56 |
| i36 | 15 → 18 | glacier_warden | S R S S E R R C E E E E E S B E E F | 9.41 → 10.79 | 5.40 |
| i37 | 14 → 16 | sledguard | R V R A R B V V E V V C R E E F | 10.06 → 10.64 | 5.32 |
| i38 | 14 → 16 | duskhound | V R R V V C V V E R E B V E V F | 9.21 → 9.94 | 4.97 |
| i39 | 14 → 17 | duskhound | R S R S S E C S B S S A E S E S F | 7.72 → 8.23 | 4.11 |
| i40 | 15 → 17 | veilcaster | V R V R V B R V E V V V C E E R F | 8.58 → 9.18 | 4.59 |
| i41 | 15 → 18 | veilcaster | R S S B S C R S S S S R E E S R R F | 8.02 → 9.10 | 4.55 |
| i42 | 15 → 18 | duskhound | S R S S B S R E S C E A S S E E R F | 8.37 → 9.32 | 4.66 |
| i43 | 15 → 19 | veilcaster | R V A R V V B V R R V C V A R E V E F | 11.77 → 13.26 | 6.63 |
| i44 | 16 → 19 | duskhound | R R A R B R S S S C S S S E R R E S F | 9.14 → 10.44 | 5.22 |
| i45 | 16 → 20 | eclipse_sovereign | R S R S S S R R S S A S C E E S B E S F | 9.88 → 10.88 | 5.44 |

## Measured economy and tuning

Total first-clear hero XP: **25643 → 25637** (-0.02%). Total first-clear stars: **88 → 88**. Total observed gold earned: **140657 → 140674** (0.01%). The clear-XP budget stays at 584 × 12 = 7008; additional beats grant zero extra clear XP. Existing enemy/kill/hero XP tables, starting gold and wave HP growth are unchanged.

HP is the absolute island multiplier. Clear gold is the authored sum; a promoted captain receives the deducted amount as extra kill bounty. Observed XP/gold also reflect leaks, spawned children and boss mechanics. Normal loss values are informational here; acceptance remains in the unchanged sim gates.

| Island | HP, old → new | Clear gold, old → new | Hero XP, old → new | Earned gold, old → new | Normal lives lost, old → new |
|---|---:|---:|---:|---:|---:|
| l1c | 1.38 → 1.38 | 277 → 277 | 395 → 395 | 1115 → 1115 | 2 → 2 |
| i01 | 1.144 → 1.09252 | 277 → 273 | 389 → 389 | 1168 → 1168 | 2 → 2 |
| i02 | 1.72 → 1.72 | 1121 → 1117 | 450 → 450 | 2384 → 2384 | 5 → 5 |
| i03 | 1.66 → 1.66 | 2365 → 2361 | 638 → 638 | 4567 → 4567 | 5 → 5 |
| i04 | 1.15 → 1.15575 | 1386 → 1382 | 572 → 572 | 3135 → 3135 | 5 → 5 |
| i05 | 1.62 → 1.5943 | 1513 → 1509 | 610 → 610 | 3290 → 3290 | 5 → 5 |
| i06 | 1.297 → 1.34823 | 1625 → 1621 | 575 → 575 | 3378 → 3378 | 6 → 6 |
| i07 | 1.65 → 1.65 | 2171 → 2167 | 799 → 799 | 4836 → 4836 | 5 → 5 |
| i08 | 1.98 → 1.98 | 3312 → 3308 | 700 → 700 | 5993 → 5993 | 5 → 5 |
| i09 | 1.96 → 1.96 | 4078 → 4074 | 742 → 742 | 6701 → 6701 | 5 → 5 |
| i10 | 1.11 → 1.2321 | 2320 → 2316 | 638 → 638 | 4234 → 4234 | 8 → 8 |
| i11 | 1.977 → 2.09734 | 3166 → 3160 | 714 → 714 | 5981 → 5982 | 10 → 10 |
| i12 | 2.26 → 2.26 | 2359 → 2355 | 639 → 639 | 4733 → 4733 | 9 → 9 |
| i13 | 1.96 → 1.94553 | 3752 → 3748 | 788 → 788 | 6323 → 6319 | 8 → 8 |
| i14 | 3.3 → 3.40921 | 3415 → 3411 | 724 → 724 | 6003 → 6003 | 6 → 6 |
| i15 | 3.82 → 3.82 | 3407 → 3403 | 708 → 708 | 5648 → 5648 | 6 → 6 |
| i25 | 1.935 → 1.98243 | 434 → 428 | 550 → 550 | 2217 → 2211 | 9 → 9 |
| i26 | 2.165 → 1.98658 | 480 → 474 | 574 → 573 | 2573 → 2602 | 8 → 8 |
| i16 | 2.28 → 2.28 | 3844 → 3839 | 746 → 746 | 6340 → 6345 | 7 → 7 |
| i17 | 2.0128 → 1.98261 | 272 → 268 | 463 → 463 | 1627 → 1621 | 7 → 8 |
| i18 | 2.38 → 2.56511 | 344 → 339 | 485 → 485 | 2038 → 2039 | 8 → 8 |
| i19 | 1.74 → 1.7052 | 346 → 346 | 525 → 525 | 2051 → 2041 | 10 → 10 |
| i20 | 2.03 → 2.09953 | 431 → 425 | 504 → 507 | 2230 → 2216 | 12 → 10 |
| i21 | 2.68 → 2.7604 | 434 → 430 | 553 → 551 | 2408 → 2394 | 10 → 10 |
| i22 | 1.88 → 1.69025 | 480 → 480 | 553 → 556 | 2399 → 2423 | 13 → 10 |
| i23 | 2.54 → 2.47829 | 479 → 479 | 598 → 592 | 2705 → 2724 | 12 → 10 |
| i27 | 1.625 → 1.4658 | 480 → 480 | 584 → 584 | 2671 → 2671 | 10 → 10 |
| i24 | 1.98 → 1.90406 | 539 → 535 | 603 → 603 | 2846 → 2846 | 10 → 10 |
| i28 | 1.98 → 2.24286 | 481 → 481 | 487 → 489 | 2111 → 2110 | 9 → 9 |
| i29 | 2.96 → 2.8906 | 481 → 475 | 522 → 521 | 2173 → 2148 | 11 → 11 |
| i30 | 2.395 → 2.38302 | 481 → 481 | 530 → 529 | 2460 → 2469 | 12 → 12 |
| i31 | 1.842 → 1.769 | 526 → 519 | 478 → 478 | 2100 → 2101 | 14 → 14 |
| i32 | 2.96 → 2.75524 | 526 → 519 | 499 → 499 | 2519 → 2520 | 15 → 15 |
| i33 | 1.96 → 2.0384 | 526 → 522 | 484 → 485 | 2507 → 2502 | 16 → 16 |
| i34 | 3.65 → 3.6135 | 526 → 520 | 481 → 479 | 2397 → 2401 | 17 → 17 |
| i35 | 2.285 → 2.22529 | 574 → 570 | 520 → 519 | 2607 → 2610 | 18 → 19 |
| i36 | 2.22 → 2.1955 | 574 → 567 | 529 → 529 | 2724 → 2725 | 20 → 20 |
| i37 | 2.563 → 2.65357 | 526 → 522 | 471 → 471 | 1851 → 1851 | 14 → 14 |
| i38 | 2.416 → 2.42808 | 526 → 521 | 503 → 503 | 1961 → 1962 | 15 → 15 |
| i39 | 2.253 → 2.22707 | 526 → 526 | 474 → 474 | 2074 → 2066 | 16 → 16 |
| i40 | 2.65 → 2.68975 | 575 → 571 | 488 → 486 | 1940 → 1960 | 16 → 16 |
| i41 | 1.7 → 1.77881 | 575 → 571 | 475 → 476 | 1857 → 1850 | 17 → 17 |
| i42 | 2.16 → 2.1708 | 575 → 568 | 470 → 470 | 1953 → 1954 | 18 → 18 |
| i43 | 3.22 → 3.3166 | 592 → 587 | 446 → 446 | 1824 → 1825 | 18 → 18 |
| i44 | 1.8 → 2.45349 | 645 → 638 | 491 → 491 | 1956 → 1951 | 19 → 19 |
| i45 | 1.8 → 1.81452 | 645 → 639 | 476 → 476 | 2049 → 2050 | 20 → 20 |
