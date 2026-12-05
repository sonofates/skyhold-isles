# Skyhold Isles — Sun Lens and Sunspire Dunes

Branch `codex/ch6-isles`, base `7154008b`. Art/island delivery complete and all eight required gates passed on 2026-12-03. Final continuation state is in `docs/overnight/PROGRESS-codex-ch6-isles.md`.

Delivery commits: `61edfdfc` (tower art), `b1c52f69` (i46–i48), `ff36f9c7` (i49–i51), `abb467d7` (i52–i54), and `29880787` (final path/phone repairs and refreshed QA). The gates and captures below validate the source in `29880787`.

## Sun Lens art delivery

Generated with built-in Codex ImageGen. Static sprites; beams remain procedural and belong to the tower agent. No paid video or animation service used.

| Look | File under `public/art2d/` | Manifest key |
| --- | --- | --- |
| T1 | `tower-sunlens-t1.webp` | `towers.sunlens.tiers[0]` |
| T2 | `tower-sunlens-t2.webp` | `towers.sunlens.tiers[1]` |
| T3 | `tower-sunlens-t3.webp` | `towers.sunlens.tiers[2]` |
| Prism Split | `specializations/prism-split.webp` | `towerSpecializations.prism-split.portrait` |
| Solar Flare | `specializations/solar-flare.webp` | `towerSpecializations.solar-flare.portrait` |
| Encyclopedia portrait | `tower-sunlens-portrait.webp` | `towers.sunlens.portrait` (raw manifest metadata for the tower agent) |

All map sprites are 512 px tall with measured rings and the real shared plot base. T1/T2/T3 widths are 360/330/300 px; branch widths are 300/310 px. Ring lower-half intersection-over-union with the shipped plot is 0.994–0.998. The cleaned alpha removes the generator halo. The tier-IV raw entries include `ring` measurements so the tower renderer can use the static branch image directly. The existing runtime reads specialization `portrait` for UI; map binding for these new static branches belongs to `sky6-tower`.

Sources: `design/ch6/sunlens/`. Repack: `./.hrun 'python3 tools/map-compose/sunlens_art.py'`.

Prompt direction: isolated storybook sandstone/brass towers on a beige oval stone ring, teal sun pennant, high three-quarter camera, no beam. T1 one simple convex lens; T2 a larger gimbal with side reflector; T3 sun crown and paired mirror fins; Prism Split three cyan lenses and a triangular prism; Solar Flare a broad amber lens with sun rays and copper fins. Encyclopedia: the same tower among southern sandstone spires and a distant oasis. Each asset was generated separately; no paid API fallback.

![Sun Lens five appearances](shots/codex-ch6-isles/sunlens-contact.jpg)

## Islands and integration

Chapter 6 uses 18–22 temporary waves of existing foes. Sun Lens runtime and campaign-kit integration, new foes, and final chapter story/waves belong to the other agents. The exact shared chapter record and EN/TR name/blurb are installed. Island names, subtitles and temporary wave labels have Turkish data-table translations.

| Island | Signature / road | Entries | Waves | HP base |
| --- | --- | ---: | ---: | ---: |
| i46 Sailwake Landing | Wind-sail ship; long returning S | 1 | 18 | 5.3 |
| i47 Windscar Steps | Wind-eroded chime arch; two stairs into a westbound tail | 2 | 18 | 3.0 |
| i48 Three Wells Oasis | Aqueduct, water wheels; three caravan approaches | 3 | 19 | 3.9 |
| i49 Mirror Crossing | Giant brass mirror; figure-eight road crossing | 1 | 19 | 5.6 |
| i50 Caravan Crown | Wind-sail land wagon and market arcades; asymmetrical loop and branch | 2 | 20 | 3.3 |
| i51 The Hanging Cistern | Suspended turquoise cistern; inward spiral court | 1 | 20 | 3.6 |
| i52 Needlewind Ridge | Sandstone needles and sails; long winding ridge | 1 | 21 | 5.0 |
| i53 Dawnglass Works | Furnace and cooling lenses; two approaches into a broad returning curve | 2 | 21 | 5.0 |
| i54 Sunspire Sanctum | Sun temple court; three ceremonial approaches into a long shared ascent | 3 | 22 | 4.2 |

All islands start with 425 gold, have 17 plots and use wave HP growth of 0.05. Loss windows are i46 [9, 14], i47 [10, 16], i48 [9, 15], i49–i51 [9, 16], i52–i53 [10, 17] and i54 [11, 18]. Temporary formations alternate scouts, armour, swarms, air, paired pulses and support escorts; delayed pulses start 11–17 seconds after the opening group. The provisional finale uses existing elite golems. These values apply only to new islands; no ch1–ch5 balance numbers changed.

Terrain and prop paintings are under `design/ch6/biomes/sunspire/`; the icon atlas is `design/ch6/island-icons-source.png`. Each source has its own signature object, medium edge props, warm lanterns and an empty combat floor. Ivory limestone roads contrast with ochre ground. `tools/map-compose/ch6.py` prepares the kit and invokes the existing compositor; recipes retain authored plot indices on rebakes. The canonical rebaker accepts the new recipe `assetsDir` without changing older recipes.

Map files use `map-iNN-layered.webp`, `@1x`, `@1.5x` and `@3x`; masters are 3692×1704, and native 3x images are 5538×2556. Gate fronts ship at 2x and 3x. Maps and overlays use their normal manifest sections. Icons use `uiKit.island-iNN`.

`tools/map-life/gen_sunspire_masks.py` creates sand/wind/heat masks and oasis water masks, excluding every road, tower envelope and gate. Decoded fixtures verify the exact shipped WebPs. Existing renderer quality/reduce-motion handling controls the small dust budgets and shaders. Ambient lantern/mist zones are data only.

Phone framing is authored per island. Smaller gates (1.2 road widths) and keeps (1.5) leave HUD space. i47/i48 ground paths, flight routes, plots and goals move upward 40 px together; their relative geometry is preserved. No global camera changes.

Final validation found sharp turns in eight temporary flight routes and phone plot rings below the existing 44 CSS px minimum. The flight routes now approach their goals smoothly; authored phone frames satisfy both the minimum ring size and clear HUD checks at 844×390 and 932×430. i48 plot 5 moves [1339,204] → [1259,204]. i54's goal moves y334 → y364 with four adjacent pads rearranged, preserving the full-size keep, two defenders at every entrance and three final-approach pads. The last i54 bake has a 95 px minimum plot gap and 127 px maximum road reach (135 px limit).

New-island tuning after those route changes: i51 HP 3.7 → 3.6; i54 HP remains 4.2 (initial authoring 4.1 → 4.2). Weak-plan tower order changes on i47 and i49; the seven-plot budgets remain unchanged. These are authoring adjustments within newly added content, not changes to the live campaign.

### Small shared-file bridge

The small compatibility bridge touches `src/data/chapters.ts`, `src/render2d/ui/progress2d.ts` and `src/render2d/ui/chapterState.ts`. `storyEndingFinaleId()` preserves the existing i45 ending while `campaignFinaleId()` derives i54. Progress retains the existing saved `campaignComplete` milestone as the Eclipse ending; chapter cards consume it silently after credits when another chapter is playable and present the ch6 title. No new saved/hash state is introduced.

`tests/data/chapters.test.ts` and `tests/ui/ending.test.ts` cover six chapters, 55 islands, old-save migration and the i45 ending followed by the ch6 title. The `sky6-foes` owner should reconcile this bridge with their final flow. The ending suite retains its existing optional `happy-dom` guard; its five DOM tests skip in this environment, while the non-DOM migration/state tests run.

`tests/render/towerFit.test.ts` explicitly accepts static Sun Lens tiers with procedural beams while preserving attack/turret requirements for existing towers. Its ring count derives from manifest tiers.

The existing blanket no-crossing test conflicts with the requested crossing/loop designs. `tests/data/mapPaths.test.ts` now requires exactly the eight authored crossing/touch/separation signatures on i49/i50/i54 and rejects any additional or missing ones. All other islands and all flight paths retain the strict checks. `desktop/achievements.json` only refreshes its generated all-islands description from 46 → 55; all achievement IDs and catalog logic remain unchanged.

Shared or adjacent files touched for registration, validation and compatibility: `public/art2d/manifest.json`; `scripts/{balanceSim,chapterWaves}.ts`; `src/data/chapters.ts`; `src/data/levels2d/index.ts`; `src/i18n/{dataTr,en,tr}.ts`; `src/render2d/ui/{chapterState,progress2d}.ts`; `tests/data/{chapters,mapPaths}.test.ts`; `tests/render/towerFit.test.ts`; `tests/ui/ending.test.ts`; `tools/map-compose/{campaign.json,rebake_all.py}`; and the generated achievement description above. None changes existing chapter balance or achievement identity.

### Render inspection

QA driver: `qa/ch6Isles.mjs`, one Hermes Chromium on port 4661, at most three islands per invocation, desktop 1920×1080 and phone 932×430. It records live HUD overlaps and low/reduced-motion state. Use `./.hrun 'python3 qa/withPreview.py --stream --port=4661 node qa/ch6Isles.mjs --ids=i46,i47,i48'` after a build.

The QA profile uses Bran at level 20 and foes already encountered in ch1–ch5, matching a ch6 arrival. A fresh debug deep link can still show the existing enlarged first-foe toast over an upper-left plot (observed on i46); the ch6 foe owner should check new-foe introduction toasts after merge. The geometry tests check the permanent HUD at 844×390 and 932×430.

All 18 final desktop/phone captures were refreshed after the final phone/flight changes and directly inspected. Roads, gates, keeps and plot rings remain readable; no plot is covered by the permanent HUD and no browser errors were recorded. Low quality plus reduced motion disables mapLife and emits zero dust on the representative i46/i49/i52 checks. Rendered QA used Hermes headless Chromium; physical-device and owner play-through acceptance were not part of this run.

Final shipped-file validation passed for 36 map resolutions, 50 gate fronts, nine icons and six tower images. The 18 battle JPGs plus tower contact sheet total **4,356,714 bytes**, below the 8 MB budget. The current QA records are `i46-qa.json`, `i49-qa.json` and `i52-qa.json`, each covering its three-island batch; superseded focused records were removed.

| Island | Desktop 1920×1080 | Phone 932×430 | Status |
| --- | --- | --- | --- |
| i46 | [Desktop](shots/codex-ch6-isles/i46-1920x1080.jpg) | [Phone](shots/codex-ch6-isles/i46-932x430.jpg) | Inspected |
| i47 | [Desktop](shots/codex-ch6-isles/i47-1920x1080.jpg) | [Phone](shots/codex-ch6-isles/i47-932x430.jpg) | Inspected |
| i48 | [Desktop](shots/codex-ch6-isles/i48-1920x1080.jpg) | [Phone](shots/codex-ch6-isles/i48-932x430.jpg) | Inspected |
| i49 | [Desktop](shots/codex-ch6-isles/i49-1920x1080.jpg) | [Phone](shots/codex-ch6-isles/i49-932x430.jpg) | Inspected |
| i50 | [Desktop](shots/codex-ch6-isles/i50-1920x1080.jpg) | [Phone](shots/codex-ch6-isles/i50-932x430.jpg) | Inspected |
| i51 | [Desktop](shots/codex-ch6-isles/i51-1920x1080.jpg) | [Phone](shots/codex-ch6-isles/i51-932x430.jpg) | Inspected |
| i52 | [Desktop](shots/codex-ch6-isles/i52-1920x1080.jpg) | [Phone](shots/codex-ch6-isles/i52-932x430.jpg) | Inspected |
| i53 | [Desktop](shots/codex-ch6-isles/i53-1920x1080.jpg) | [Phone](shots/codex-ch6-isles/i53-932x430.jpg) | Inspected |
| i54 | [Desktop](shots/codex-ch6-isles/i54-1920x1080.jpg) | [Phone](shots/codex-ch6-isles/i54-932x430.jpg) | Inspected |

## Numbers and gates

No ch1–ch5 balance numbers changed. No tower stats, product identity, store scope, prices or achievement IDs changed.

- Hermes dependency installation uses the unchanged lockfile. No local Node, build, simulation, browser or image-processing jobs ran.
- Tower packing: all five ring checks and image decoding passed; contact sheet inspected.
- Final filtered ch6 balance: strong-plan losses on i46–i54 are 11/10/9/11/10/15/12/13/11. All weak plans lose, and every hero, HP ±3% and seed robustness variant wins.
- All 261 tests in the five affected data/geometry/achievement suites pass. Flight paths retain the strict turn and overshoot checks; ground crossings must match the exact authored signatures.
- Independent integration audit against `7154008b`: protected paths unchanged, including ch1–ch5 level data, existing tower/enemy stats, sim/core/game/platform, package/lock files, native config and CI. Structural manifest comparison finds 98 additions and zero changed/removed existing fields. All 65 achievement IDs and names are unchanged. The ending suite's existing optional-DOM guard is preserved.

The compositor tests need original design inputs excluded by `.hrun`'s normal sync. Those inputs were restored from the base commit on Hermes; no original assets, tests or skip conditions were altered to bypass those checks. All eight full gates pass after the final route/frame changes. Commands ran sequentially through `.hrun`, each with a 1500-second timeout and two workers where supported.

| Gate | Status |
| --- | --- |
| `npx tsc --noEmit` | PASS, final data (7 s) |
| `npm run lint` | PASS, final data (12 s) |
| `npx vitest run --maxWorkers=2` | PASS, 187 files / 2455 tests; 2 expected failures, 68 optional skips (108 s) |
| `npm run sim:balance` | PASS, 71 levels (280 s) |
| `npm run sim:difficulty` | PASS, Easy/Normal 55/55, Hard 23/55; weak Hard 2/55 (127 s) |
| `npm run sim:items -- --workers=2` | PASS, belt retains 449/595 net lives lost; 2.94–3.58 items/island (544 s) |
| `npm run sim:heroes` | PASS (35 s) |
| `npm run build` | PASS (12 s) |

## Open

- Merge with `sky6-tower` for Sun Lens runtime, tier-IV map appearances, encyclopedia bindings and campaign-kit use from i46 onward. This branch's temporary build helper still uses existing towers.
- Merge with `sky6-foes` for new enemies and final ch6 story flow. Adding ch6 changes the derived campaign finale; preserve the i45 ending milestone separately.
- Replace temporary ch6 waves and settle final balance after the tower/foe merge. That integration remains outside this art/island delivery.
