# Chapters 4–5 living-map pilot

Frostveil (i33) gains one loop in the aqueduct. All three takes for The First Forge (i43) stayed static. The pilot yielded **1 of 7 takes (14%)** and added **300,251 runtime bytes**. The build and offline asset checks passed. Desktop and phone browser QA passed on 2026-11-28; see Browser QA below.

## Take review

| Island | Take and review sheet | Decision | Finding |
| --- | --- | --- | --- |
| i33 | [Aqueduct meltwater](anim-shots/ch45/i33/review/aqueduct-meltwater.webp) | Ship | A narrow pale ripple travels left within the turquoise channel. The waterline, stone sill and hanging icicles hold still. |
| i33 | [Falls plunge spray](anim-shots/ch45/i33/review/falls-plunge-spray.webp) | Static | At four seconds a bright splash rises in front of the fall and a hard white ring spreads across the dark pool. |
| i33 | [Frozen falls lip](anim-shots/ch45/i33/review/frozen-falls-lip.webp) | Static | At two seconds parallel white ribbons trace the bend and continue down the curtain over the broken green brushwork. |
| i33 | [Mill water wheel](anim-shots/ch45/i33/review/mill-water-wheel.webp) | Static | Long white drips grow from the lower-left paddles while the spokes hold nearly still between two and four seconds. |
| i43 | [East rim lava fall](anim-shots/ch45/i43/review/east-rim-lava-fall.webp) | Static | At 2.5 seconds the small painted splash becomes bright concentric rings that fill the basin. |
| i43 | [Northwest arcade lava](anim-shots/ch45/i43/review/northwest-arcade-lava.webp) | Static | New yellow flames rise above the channel into the dark arch openings, already prominent at 1.67 seconds. |
| i43 | [West forge pour](anim-shots/ch45/i43/review/west-forge-pour.webp) | Static | At 3.42 seconds a tall yellow flare covers the painted back of the forge mouth above the sill. |

All seven filenames agreed with independent first-frame matches. Each opening frame was compared against every prepared start (49 comparisons) using 96 × 54 area downsampling and mean per-channel SSIM with a 7 × 7 Gaussian, sigma 1.5 and range 255. The winning scores were 0.989770–0.995089 and the smallest lead was 0.848747. The same calculation gave 0.991045 on the chapter 1 windmill reference. [Match scores, runner-ups, decisions and registration measurements](../design/art-2d/anim/match-ch45.json)

Each sheet shows the source crop, the registered and colour-corrected take masked onto the game painting at one layout pixel per image pixel, and a detail crop. Columns compare the painting with 2, 4 and 6 seconds, frame 191 and the frame with the largest feather-weighted change over all 192 frames. The peak column caught the west forge flare between the regular samples.

## Packed media

| Island | Tiles | Full movie + mask | Compact movie + mask | Descriptor | Total runtime |
| --- | ---: | ---: | ---: | ---: | ---: |
| i33 | 1 | 216,294 + 2,144 = 218,438 B | 80,256 + 1,052 = 81,308 B | 505 B | 300,251 B |
| i43 | 0 | 0 B | 0 B | 0 B | 0 B |

The existing packer produced both eight-second, silent BT.709 H.264 tracks with lossless WebP masks. The aqueduct uses two atlas texels per layout pixel, CRF 16 and the road and plot clearance used in chapter 3. The maximum registration correction at the mask origin was 0.09 px horizontally and 0.04 px vertically. The raw wrap difference was 1.84/255 against an adjacent-frame p95 of 3.77/255. The standard endpoint fade sufficed. [i33 descriptor](../src/data/mapAnim/i33.json)

The existing island-table glob picked up i33. In the production build, the battle chunk dynamically imports `i33-CyC0rXzc.js` for its map animation. Only that chunk contains the new movie path. i43 has no Omni descriptor or atlas. [Island table](../src/render2d/islandTable.ts)

## Verification

| Check | Result |
| --- | --- |
| i24 compatibility | Repacked all six tiles from the combined inbox into an isolated output tree. SHA-256 matched for the descriptor, both movies and both masks. |
| Full and compact decoding | Decoded all 192 frames at 832 × 80, 24 fps and all 96 frames at 416 × 40, 12 fps. Production copies matched all four source media files by hash. |
| Offline composites | At four seconds, 10,641 pixels on the 2× bake and 2,979 on the 1× bake changed by more than 3/255 in at least one channel. Both tiers matched the painting at frame zero and the final frame, and every pixel outside the sampled mask held still. [Decoded comparison](anim-shots/ch45/i33/decoded-aqueduct.webp) |
| Road and plot mask tests | All three tests passed, including projected coverage at both resolutions. |
| TypeScript and lint | `npx tsc --noEmit` and `npm run lint` passed. |
| Vitest | `npx vitest run --maxWorkers=3` passed with 2,189 tests passed and 19 skipped. |
| Production build | `npm run build` passed with 1,352 modules transformed. Vite reported its large-chunk advisory. |

**Browser QA was open at packing time (since closed, see [Browser QA](#browser-qa)).** The production preview wrapper exited before it could run the capture script. Vite reported `listen EPERM` on loopback, and Chromium independently exited on an IPC `shutdown` permission error. The saved sheets are offline composites. Live HUD sequences, browser pixel checks, frame times, pause/resume and Low/Reduced-motion request counts at 2000 × 991 DPR 1 and 844 × 390 DPR 2 remain unverified.

The chapter 1 capture command for the animated island is below. It uses a single Chromium for both viewports, Low entry and the unobscured full-map view. For i43, the live check is that enabling motion on High produces zero Omni requests at both viewport sizes.

```sh
export PATH=/root/ci/cv-venv/bin:/usr/local/lib/node22/bin:$PATH
python -B tools/map-anim/pack_loops.py i33 \
  --matches design/art-2d/anim/match-ch45.json --inbox /root/work/anim-inbox-ch45
npm run build
BASE=http://127.0.0.1:4478 ISLAND=i33 OUT=docs/anim-shots/ch45/i33 \
  python -B qa/withPreview.py --port=4478 node qa/mapAnimShots.mjs
```

## Browser QA

Run on 2026-11-28 on hermes against the production build of 6fbda88c (`npm run build`, Vite preview on port 4478 via `qa/withPreview.py`). One headless Chromium 159.0.8154.6 (SwiftShader) per script, viewports run one after another. No runtime or descriptor change was needed.

```sh
npm run build
BASE=http://127.0.0.1:4478 ISLAND=i33 OUT=docs/anim-shots/ch45/i33 \
  python3 -B qa/withPreview.py --port=4478 node qa/mapAnimShots.mjs
python3 -B qa/withPreview.py --port=4478 node qa/mapAnimNone.mjs --island=i43
```

**i33 passed every assertion in `qa/mapAnimShots.mjs` and `review_captures.py`, with no console or page errors.**

| Check | 2000 × 991 DPR 1 (High, 1.5× map) | 844 × 390 DPR 2 (High, 1× map) | Full map (Medium, HUD hidden) |
| --- | --- | --- | --- |
| Pixels changing by more than 3/255 inside the element at 4 s | 3,916 | 1,215 (1,326 on the repeat) | 2,634 |
| Largest change outside the mask | 0 | 0 | 0 |
| Final frame vs frame zero (`wrapMax`) | 0 | 0 | 0 |
| Media requested | `mask.webp`, `loops.mp4` | `mask-1x.webp`, `loops-1x.mp4` | `mask-1x.webp`, `loops-1x.mp4` |
| Pause (Space) holds the video time for 550 ms, resume restarts it | Yes | Yes | n/a |

Frame zero and the final frame are pixel-identical in all three views, so the loop opens and closes on the painting. [Pixel checks](anim-shots/ch45/i33/pixel-checks.json) · [Measurements](anim-shots/ch45/i33/measurements.json) · [Close-ups](anim-shots/ch45/i33/closeups/aqueduct-meltwater.webp) · live sequences [desktop](anim-shots/ch45/i33/desktop.webp) and [phone](anim-shots/ch45/i33/phone.webp)

**Zero Omni requests on the static paths.** Entering with Reduced motion on (desktop and phone, High) made 0 requests under `/art2d/ambient/` before motion was enabled. Entering on Low quality with motion allowed (844 × 390 DPR 1) also made 0. Turning Reduced motion back on removed the video element on both viewports.

**Frame time is not worse than ch3.** No chapter 3 island ships a single tile; i09 has the fewest (two), so it is the comparison. Both islands ran on the same build in the same session, interleaved i33 → i09 → i33 → i09. Mean frame time while the loop plays, in milliseconds (headless SwiftShader numbers, only good for comparison):

| Viewport | i33 run 1 | i33 run 2 | i09 run 1 | i09 run 2 |
| --- | ---: | ---: | ---: | ---: |
| Desktop, animated (p95) | 83.8 (100) | 82.0 (100) | 97.9 (116.6) | 98.9 (116.7) |
| Phone, animated (p95) | 52.0 (116.8) | 53.9 (133.3) | 67.0 (150) | 67.0 (133.4) |
| Desktop, static | 48.2 | 46.7 | 60.8 | 60.0 |
| Phone, static | 26.0 | 28.5 | 38.2 | 37.9 |

**i43 loads a battle with no Omni media.** With Reduced motion off and quality High, 2000 × 991 DPR 1 and 844 × 390 DPR 2 each ran 4 s into the battle. Each made 0 `/art2d/ambient/` requests, created no `<video>` and logged no errors (`qa/mapAnimNone.mjs`, new).

Notes, nothing changed:

- On the phone at the default view, the canvas-drawn wave-call horn ("Start!") covers the middle of the aqueduct strip. Movement still shows on both sides of it (see the phone row of the close-up). Whether the horn stays over the strip after the first wave was not checked.
- The i09 reference run's own `review_captures.py` check fails on the phone. Since the cover zoom, both i09 elements sit fully off-screen at 844 × 390 (CSS rects x −160…−19 and y −97…−54), so `movingPixels > 0` cannot hold there. The fault is in that check for off-screen elements, not in the runtime. i09's browser measurements were written before the failing step and are the ones used above.

## Recommendation for the other 19 islands

Budget **38 first takes**, two distinct elements per island. Start with eight takes on four islands. Favour water confined by a bank or parapet, and small suspended cloth or bells where the painting gives them room to move. Review that batch before commissioning the remaining 30. Open lava pools, falling spray and wheels carrying ice each introduced a visible new shape in this pilot.

Plan for **about 10 shipped loops from 38 takes (26%)**. Repeating the pilot rate would give about 5, while repeating chapter 3's 70/163 would give about 16. Ten is a planning estimate between those observed rates, conditional on selecting more confined subjects. Some islands may ship entirely static. [Chapter 3 review](handoff-codex-animint-ch3.md)
