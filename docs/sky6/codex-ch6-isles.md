# Skyhold Isles — Sun Lens and Sunspire Dunes

Branch `codex/ch6-isles`, base `7154008b`. Work in progress; latest state is also in `docs/overnight/PROGRESS-codex-ch6-isles.md`.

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
| i51 The Hanging Cistern | Suspended turquoise cistern; inward spiral court | 1 | 20 | 3.7 |
| i52 Needlewind Ridge | Sandstone needles and sails; long winding ridge | 1 | 21 | 5.0 |
| i53 Dawnglass Works | Furnace and cooling lenses; two approaches into a broad returning curve | 2 | 21 | 5.0 |
| i54 Sunspire Sanctum | Sun temple court; three ceremonial approaches into a long shared ascent | 3 | 22 | 4.2 |

All islands start with 425 gold, have 17 plots and use wave HP growth of 0.05. Loss windows are i46 [9, 14], i47 [10, 16], i48 [9, 15], i49–i51 [9, 16], i52–i53 [10, 17] and i54 [11, 18]. Temporary formations alternate scouts, armour, swarms, air, paired pulses and support escorts; delayed pulses start 11–17 seconds after the opening group. The provisional finale uses existing elite golems. These values apply only to new islands; no ch1–ch5 balance numbers changed.

Terrain and prop paintings are under `design/ch6/biomes/sunspire/`; the icon atlas is `design/ch6/island-icons-source.png`. Each source has its own signature object, medium edge props, warm lanterns and an empty combat floor. Ivory limestone roads contrast with ochre ground. `tools/map-compose/ch6.py` prepares the kit and invokes the existing compositor; recipes retain authored plot indices on rebakes. The canonical rebaker accepts the new recipe `assetsDir` without changing older recipes.

Map files use `map-iNN-layered.webp`, `@1x`, `@1.5x` and `@3x`; masters are 3692×1704, and native 3x images are 5538×2556. Gate fronts ship at 2x and 3x. Maps and overlays use their normal manifest sections. Icons use `uiKit.island-iNN`.

`tools/map-life/gen_sunspire_masks.py` creates sand/wind/heat masks and oasis water masks, excluding every road, tower envelope and gate. Decoded fixtures verify the exact shipped WebPs. Existing renderer quality/reduce-motion handling controls the small dust budgets and shaders. Ambient lantern/mist zones are data only.

Phone framing is authored per island. Smaller gates (1.2 road widths) and keeps (1.5) leave HUD space. i47/i48 ground paths, flight routes, plots and goals move upward 40 px together; their relative geometry is preserved. No global camera changes.

Final i54 polish moves the goal y340 → y334 so its keep retains full scale without intersecting the adjacent tower envelope. Because that changes combat timing, its new-island HP base moves 4.1 → 4.2; all five hero probes win, Easy retains 24 lives and Hard 7. These are authoring adjustments within newly added content, not changes to the live campaign.

### Small shared-file bridge

The small compatibility bridge touches `src/data/chapters.ts`, `src/render2d/ui/progress2d.ts` and `src/render2d/ui/chapterState.ts`. `storyEndingFinaleId()` preserves the existing i45 ending while `campaignFinaleId()` derives i54. Progress retains the existing saved `campaignComplete` milestone as the Eclipse ending; chapter cards consume it silently after credits when another chapter is playable and present the ch6 title. No new saved/hash state is introduced.

`tests/data/chapters.test.ts` and `tests/ui/ending.test.ts` cover six chapters, 55 islands, old-save migration and the i45 ending followed by the ch6 title. The `sky6-foes` owner should reconcile this bridge with their final flow; full-suite validation remains pending below.

`tests/render/towerFit.test.ts` explicitly accepts static Sun Lens tiers with procedural beams while preserving attack/turret requirements for existing towers. Its ring count derives from manifest tiers.

### Render inspection

QA driver: `qa/ch6Isles.mjs`, one Hermes Chromium on port 4661, at most three islands per invocation, desktop 1920×1080 and phone 932×430. It records live HUD overlaps and low/reduced-motion state. Use `./.hrun 'python3 qa/withPreview.py --stream --port=4661 node qa/ch6Isles.mjs --ids=i46,i47,i48'` after a build.

The QA profile uses Bran at level 20 and foes already encountered in ch1–ch5, matching a ch6 arrival. A fresh debug deep link can still show the existing enlarged first-foe toast over an upper-left plot (observed on i46); the ch6 foe owner should check new-foe introduction toasts after merge. The geometry tests check the permanent HUD at 844×390 and 932×430.

All nine islands have directly inspected desktop and phone captures. The final i54 goal keep refresh is included. Shipped-file validation passes for 36 map resolutions, 50 gate fronts, nine icons and six tower images. The 18 battle JPGs plus tower contact sheet total 4,357,921 bytes, below the 8 MB budget.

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

- Hermes dependency installation: passed.
- Tower packing: passed; all five ring checks and image decoding passed; contact sheet inspected.
- Batch 1: TypeScript/build passed; 10/10 data/phone tests passed. Six rendered captures had zero covered plots or browser errors; the low/reduced-motion check passed. Desktop/phone images were directly inspected.
- Batch 1 `sim:balance -- --levels=i46,i47,i48`: passed, including robustness. Greedy loses 9/12/9 lives; all weak plans lose.
- Batch 2: 19/19 data/phone tests, filtered balance and build passed. Greedy loses 9/10/13 lives; every robustness variant wins, and all weak plans lose. Six captures were inspected at both sizes. i50 plot 15 was moved off a decorative jar, then rebaked, retested and recaptured. No HUD plot overlaps or browser errors; the low/reduced-motion check passed.
- Batch 3: 28/28 island tests and filtered balance/build passed. Final greedy losses are 12/11/11 lives; every hero/HP/seed robustness variant wins and all weak plans lose. Six captures inspected, zero covered plots/browser errors, low/reduced-motion handling passed. Final i54 keep clearance, focused balance and refreshed captures pass.
- Integration audit against `7154008b`: protected paths unchanged, including ch1–ch5 level data, existing tower/enemy stats, sim/core/game/platform, package/lock files, native config and CI. Manifest entries are additions only. The ending suite already conditionally skips when optional `happy-dom` is absent; the added DOM test inherits that condition.

Required full-branch gates remain pending after all nine islands are integrated. Earlier batch checks do not stand in for these final runs.

| Gate | Status |
| --- | --- |
| `npx tsc --noEmit` | Pending final full-branch run |
| `npm run lint` | Pending |
| `npx vitest run --maxWorkers=2` | Pending |
| `npm run sim:balance` | Pending full campaign |
| `npm run sim:difficulty` | Pending |
| `npm run sim:items -- --workers=2` | Pending |
| `npm run sim:heroes` | Pending |
| `npm run build` | Pending final full-branch run |

## Open

- Run every required full-branch gate.
- Merge with `sky6-tower` for Sun Lens runtime, tier-IV map appearances, encyclopedia bindings and campaign-kit use from i46 onward. This branch's temporary build helper still uses existing towers.
- Merge with `sky6-foes` for new enemies and final ch6 story flow. Adding ch6 changes the derived campaign finale; preserve the i45 ending milestone separately.
- Replace temporary ch6 waves and settle final balance after the tower/foe merge. That integration remains outside this art/island delivery.
