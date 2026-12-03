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

All map sprites are 512 px tall with measured rings and the real shared plot base. T1/T2/T3 widths are 360/330/300; branches 300/310. Ring lower-half intersection-over-union with the shipped plot is 0.994–0.998. The cleaned alpha removes generator halo. The tier-IV raw entries include `ring` measurements so the tower renderer can use the static branch image directly. Existing runtime reads specialization `portrait` for UI; map binding for these new static branches belongs to `sky6-tower`.

Sources: `design/ch6/sunlens/`. Repack: `./.hrun 'python3 tools/map-compose/sunlens_art.py'`.

Prompt direction: isolated storybook sandstone/brass towers on a beige oval stone ring, teal sun pennant, high three-quarter camera, no beam. T1 one simple convex lens; T2 a larger gimbal with side reflector; T3 sun crown and paired mirror fins; Prism Split three cyan lenses and a triangular prism; Solar Flare a broad amber lens with sun rays and copper fins. Encyclopedia: the same tower among southern sandstone spires and a distant oasis. Each asset was generated separately; no paid API fallback.

![Sun Lens five appearances](shots/codex-ch6-isles/sunlens-contact.jpg)

## Islands and integration

Ch6 uses 18–22 temporary waves of existing foes; Sun Lens mechanics and final ch6 enemy/balance integration belong to other agents. The exact shared chapter record and EN/TR name/blurb are installed. Island names, subtitles and temporary wave labels have Turkish data-table translations.

| Island | Signature / road | Entries | Waves | HP base |
| --- | --- | ---: | ---: | ---: |
| i46 Sailwake Landing | Wind-sail ship; long returning S | 1 | 18 | 5.3 |
| i47 Windscar Steps | Wind-eroded chime arch; two stairs into a westbound tail | 2 | 18 | 3.0 |
| i48 Three Wells Oasis | Aqueduct, water wheels; three caravan approaches | 3 | 19 | 3.9 |
| i49 Mirror Crossing | Giant brass mirror; figure-eight road crossing | 1 | 19 | 5.6 |
| i50 Caravan Crown | Wind-sail land wagon and market arcades; asymmetrical loop and branch | 2 | 20 | 3.3 |
| i51 The Hanging Cistern | Suspended turquoise cistern; inward spiral court | 1 | 20 | 3.7 |

All first-batch islands have17 plots, starting gold425 and wave HP growth0.05. Loss windows are i46[9,14], i47[10,16], i48[9,15]. Temporary formations alternate scouts, armour, swarms, air, paired pulses and support escorts; delayed pulses start11–17 seconds after the opening group. The provisional finale uses existing elite golems. These are new numbers, not changes to ch1–ch5.

Terrain and prop paintings are under `design/ch6/biomes/sunspire/`; the icon atlas is `design/ch6/island-icons-source.png`. Each source has its own signature object, medium edge props, warm lanterns and an empty combat floor. Ivory limestone roads contrast with ochre ground. `tools/map-compose/ch6.py` prepares the kit and invokes the existing compositor; recipes retain authored plot indices on rebakes. The canonical rebaker accepts the new recipe `assetsDir` without changing older recipes.

Map files use `map-iNN-layered.webp`, `@1x`, `@1.5x`, `@3x`; masters are3692×1704, native3x5538×2556. Gate fronts ship at2x and3x. All are registered in the normal maps/overlays manifest sections. Icons use `uiKit.island-iNN`.

`tools/map-life/gen_sunspire_masks.py` creates sand/wind/heat masks and oasis water masks, excluding every road, tower envelope and gate. Decoded fixtures verify the exact shipped WebPs. Existing renderer quality/reduce-motion handling controls the small dust budgets and shaders. Ambient lantern/mist zones are data only.

Phone framing is authored per island. Smaller gates (1.2 road widths) and keeps (1.5) leave HUD space. i47/i48 ground paths, flight routes, plots and goals move upward40px together; their relative geometry is preserved. No global camera changes.

### Small shared-file bridge

`chapters.ts` exposes `storyEndingFinaleId()` for the existing i45 ending while `campaignFinaleId()` correctly derives i54. `progress2d.ts` retains the existing saved `campaignComplete` milestone as the Eclipse ending; `chapterState.ts` consumes it silently after credits when another chapter is playable and presents the ch6 title. No new saved/hash state is introduced. Chapter/save/ending tests cover this compatibility bridge; the `sky6-foes` owner should reconcile it with their final flow.

The tower-fit test explicitly accepts static Sun Lens tiers with procedural beams while preserving attack/turret requirements for existing towers. Its ring count derives from manifest tiers.

### Render inspection

QA driver: `qa/ch6Isles.mjs`, one Hermes Chromium on4661, at most three islands per invocation, desktop1920×1080 and phone932×430. It records live HUD overlaps and low/reduced-motion state. Use `./.hrun 'python3 qa/withPreview.py --stream --port=4661 node qa/ch6Isles.mjs --ids=i46,i47,i48'` after a build.

The QA profile uses Bran20 and foes already encountered in ch1–ch5, matching a ch6 arrival. A fresh debug deep link can still show the existing enlarged first-foe toast over an upper-left plot (observed i46); the ch6 foe owner should check new-foe introduction toasts after merge. This is distinct from the permanent HUD, which the geometry tests check at844×390 and932×430.

## Numbers and gates

No ch1–ch5 balance numbers changed. No tower stats, product identity, store scope, prices or achievement IDs changed.

- Hermes dependency installation: passed.
- Tower packing: passed; all five ring checks and image decoding passed; contact sheet inspected.
- Batch1: TypeScript/build passed;10/10 data/phone tests; six rendered captures with zero covered plots or browser errors; low/reduced-motion check passed. Desktop/phone images directly inspected.
- Batch1 `sim:balance -- --levels=i46,i47,i48`: passed, including robustness. Greedy loses9/12/9 lives; all weak plans lose.
- Batch2:19/19 data/phone tests, filtered balance and build passed. Greedy loses9/10/13 lives; every robustness variant wins, all weak plans lose. Six captures inspected at both sizes; i50 plot15 was moved off a decorative jar and re-baked/re-tested/re-captured. No HUD plot overlaps or browser errors; low/reduced motion passes.
- Full TypeScript/lint/tests/sims/build and rendered island QA: pending island integration.

## Open

- Merge with `sky6-tower` for Sun Lens runtime and encyclopedia bindings.
- Merge with `sky6-foes` for new enemies and final ch6 story flow. Adding ch6 changes the derived campaign finale; preserve the i45 ending milestone separately.
