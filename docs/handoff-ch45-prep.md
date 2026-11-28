# Chapters 4–5 living maps: pilot prep (i33, i43)

This is the prep stage only. No videos were generated and nothing in `src/` or `public/` changed. Seven elements are ready for Flow: four on i33 (Frostveil) and three on i43 (The First Forge). Every mask passed the tool's road, plot, path and gate checks.

- Upload pack: [`design/art-2d/anim/pilot-ch45-upload/`](../design/art-2d/anim/pilot-ch45-upload/). It holds the seven start frames, named `<island>-<element>.png`, and [`prompts.md`](../design/art-2d/anim/pilot-ch45-upload/prompts.md), which lists them in index order with each full prompt.
- Specs: [`i33/ch45-elements.json`](../design/art-2d/anim/i33/ch45-elements.json) and [`i43/ch45-elements.json`](../design/art-2d/anim/i43/ch45-elements.json). They use the ch3 schema.
- Per element: `design/art-2d/anim/<island>/<element>/{start.png,mask.png,place.json,prompt.txt}`
- Index: [`index-ch45.json`](../design/art-2d/anim/index-ch45.json)
- Contact sheets: [i33](anim-shots/ch45-prep/i33.webp), [i33 starts](anim-shots/ch45-prep/i33-starts.webp), [i43](anim-shots/ch45-prep/i43.webp), [i43 starts](anim-shots/ch45-prep/i43-starts.webp)

## The seven elements

Coverage below is the tool's mask-bbox figure: i33 goes from 0% to 7.41% and i43 from 0% to 3.81%. Crops are in layout pixels (x, y, w × h).

| Island | Element | Kind | Crop | Why this one |
| --- | --- | --- | --- | --- |
| i33 | `frozen-falls-lip` | waterfall | 152, 440, 352 × 198 | The river that feeds the falls and its green curtain below the lip. In the painting this is the only part of the "frozen" falls that is liquid, and it is the brightest water on the island. The icicles on both sides are outside the mask. |
| i33 | `falls-plunge-spray` | waterfall | 48, 636, 384 × 216 | The lower curtain and the spray in the plunge pool. This is the same element and framing as i03 `lower-falls-and-spray` and `plunge-pool`, which both shipped in ch1. The mask starts at y 642, just under the lip mask (ends at 638), so the two read as one fall. |
| i33 | `mill-water-wheel` | mill | 152, 26, 352 × 198 | The island's landmark. The mask is an ellipse around the rim (centre 325, 126; radii 80 × 68). The prompt asks for a one-spoke turn so the loop closes on an identical pose, which is a rigid rotation like the windmill sails that shipped on l1c and i05. |
| i33 | `aqueduct-meltwater` | water | 446, 0, 384 × 216 | The turquoise channel on top of the aqueduct, flowing left toward the wheel. It ties the wheel and water into one system and is the same kind of element as the shipped i03 `eastern-ice-channel`. The mask starts after the flume-shed post at x 500 and stays above the icicles. |
| i43 | `west-forge-pour` | lava | 0, 232, 384 × 216 | The upper west forge mouth, with molten metal spilling down its chute into a basin. The furnace part repeats the shipped i18 kilns: a glow kept behind the opening with no flames escaping. The pour adds downstream flow. |
| i43 | `east-rim-lava-fall` | lava | 1550, 160, 288 × 162 | The clearest single lava fall on the rim: a ledge run, a short drop and a glowing pool. It is far from the road and reads at game scale. |
| i43 | `northwest-arcade-lava` | lava | 200, 30, 320 × 180 | The small forge arches on the north-west rim and the lava running out of them and down the stepped blocks. It puts forge fires and a rim channel in one crop. |

The motion texts follow the ch3 pattern: concrete small motion; the moving part named by its colour and position; explicit bans on the failures seen in ch1–3 (flat white bands, curls, mist, flares, flames beyond the painted shape, widening); and a list of what holds still. The header and footer are the unchanged ch3 boilerplate.

## Considered and rejected

| Island | Candidate | Reason |
| --- | --- | --- |
| i33 | Pines (north rim, south-east, centre-south) | Foliage crowns are the most-failed type in ch1 and ch3: new branches, detached contours, sprigs and blotches at the join. |
| i33 | Red-and-white "banners" at (680, 580) and (1560, 410) | At full scale these are thermometer boards on a tripod, not cloth. They are rigid props with nothing to animate. |
| i33 | Small water wheel and sluice at (950, 140) | It is about 40 layout px across, sits about 30 px from the gate B rect, and is drawn as an outlined prop sticker. Too small to read, and a big rotation risk for little gain. |
| i33 | East ice cave and the icicle grotto beside the falls | Nothing liquid. Ice glints and crystals failed in ch3 ("luminous bands", flares on i03, i04 and i18). |
| i33 | A separate element for the river above the lip | This is i03 `upper-cascade` again (ripples became flat white crescents). The river is folded into `frozen-falls-lip` instead, where the current has somewhere to go. |
| i43 | Lower west forge (x 60–170, y 400–600) | Same type as `west-forge-pour`. Held back so the pilot tests three different framings. It is the first candidate for the rest of i43 if the pour works. |
| i43 | Glowing slab on the giant anvil (top centre) | A flat bright plate. Pulsing it risks the "flat bright rectangle" and brightness-jump failures (i24 lighthouse, i06 beacon, i12 shrine lantern). |
| i43 | Crucible at (940, 655) | Small, between two plots and the road, and its molten surface would brighten. |
| i43 | Brazier beside the dwarf statue (345, 430) | A tiny flame. In ch3 small flames grew tongues past the painted size (i04 `goal-brazier-flame`, i08 lantern). |
| i43 | Long east/west rim runs (x 60–200 and 1650–1780, y 400–700) and the lava drips off the bottom edge | Each run is taller than a 480 × 270 crop allows, and the edge drips are thin slivers on the bottom edge of the map. They are second-wave candidates, split into two crops each, if lava flow works here. |
| i43 | Hot cracks in the forge floor | i16 `south-cooling-seam` widened into a lava band with flames. The floor is also mostly road and plots. |

## Risks to watch in review

- **Lava flow** (moving highlights downstream) is new. In ch1–3 only ember pulses and kiln glows shipped. All three i43 prompts ask for the existing highlights to slide downstream at the painted width. Expect widening or flames as the likely failure.
- **The mill wheel** needs the model to turn the wheel by one spoke and keep the spoke count. The frosted top of the rim turns with the wheel. If the take wobbles or redraws spokes, fall back to a "rocks a few degrees and settles" prompt like the shipped windmill sails.
- **`aqueduct-meltwater`** is a thin mask, 13–15 layout px tall. It will look subtle at 1×, and that is acceptable for a pilot.
- The brief calls the i33 falls "frozen". The painting shows a flowing green-turquoise curtain flanked by icicles, so the prompts animate only the liquid core and hold the ice still.

## Tool change

`tools/map-anim/prep_elements_ch3_c.py` was generalised rather than forked:

- New options: `--spec-name`, `--shots-dir`, `--label` and `--upload-dir`.
- Islands with no `src/data/mapAnim/<island>.json` are treated as having zero existing elements.

The defaults still reproduce the ch3 run, and `--self-check` still matches the committed ch3 folders exactly (max pixel diff 0, `place.json` identical field by field). Re-running the ch3 islands themselves now stops on the reserved-name check, because those elements have shipped.

```sh
python3 -B tools/map-anim/prep_elements_ch3_c.py --self-check i33 i43 \
  --spec-name ch45-elements.json --shots-dir docs/anim-shots/ch45-prep \
  --index design/art-2d/anim/index-ch45.json --label ch45 \
  --upload-dir design/art-2d/anim/pilot-ch45-upload
```

Use `-B`: importing `tools/map-compose` otherwise rewrites the tracked `ground.cpython-312.pyc`.
