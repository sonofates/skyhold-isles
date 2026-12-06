# Sunspire Dunes foe art

Completed on `codex/ch6-foe-art`, baseline `ab92a0d7`. Art/source commit:
`9726ef09`. QA and evidence are recorded in a separate local commit.

## Delivery checklist

- [x] Read foe-art-needs, fallback loader, reference stills and atlas contract.
- [x] Generate and inspect five front/back pairs with built-in ImageGen.
- [x] Pack anchored walks, attacks and deaths on Hermes.
- [x] Inspect i47/i50/i54 at 1920×1080 and 932×430, codex, scale, low tier and reduced motion.
- [x] Run the requested TypeScript/lint/Vitest/build gate against the final art.
- [x] Record final geometry, prompt summaries, review evidence and limitations; commit locally.

## Direction and process

This extends the existing painted in-game character art. Veilcaster, Dusk Hound,
Eclipse Sovereign, Glacier Warden and Sky Skimmer are the style and scale references.
Warm upper light, dark brown outlines and dark undersides keep the new sand/gold
figures legible on Sunspire's pale roads. Silhouettes distinguish two-fan dancer,
faceted glass kite, broad horned serpent head and three-spined body segment.

All new paintings use the built-in ImageGen with existing game art attached as style
references. Raw PNGs stay ignored under `design/ch6/foes/raw/`; small reproducible
WebP source paintings and offline processing scripts are included. All processing,
builds, tests and browser QA run serially through `./.hrun` on Hermes. Runtime code,
stats, waves and balance are outside this change.

## Delivered files and motion

All five IDs have their own `enemy-<id>.webp`, `enemy-<id>-back.webp`, plus
`anim/<id>-walk-down`, `-walk-up`, `-attack` and `-death` JSON/WebP pairs: **50
game files**. No side sheet was added. Fallback entries remain for resilience;
the new files make the renderer resolve each loaded Chapter 6 foe to its own art.

The dancer has a gold/cream costume, brown hair bun and circlet, two brass/teal
mirror fans, dark underskirt and long scarves. Its double has separate peach/cream
paintings with the lower robe broken into horizontal heat-haze streaks. Glasswing
has a faceted teal glass diamond, amber insets and an ochre hooded pilot. The wyrm
has a broad horned/frilled head, amber brow gem and cream belly plates; its darker
three-spined coil shares the scale design.

The [source README](../../design/ch6/foes/README.md) records the ImageGen prompt
set and attached style references. Each front was generated separately and each
back used its corresponding front as the identity reference, alongside existing
game art. The dancer's six-pose cast/spin was generated in one 3×2 plate. Eleven
cleaned lossless WebP sources are committed; raw PNGs and intermediate reviews are
ignored, including the discarded first wyrm painting.

Offline processing in `tools/sprites/ch6_foes.py`:

1. Clean isolated alpha speckles, remove the boss's low-alpha exterior haze, and
   crop/resample source masters. No chroma-key background or magenta matte.
2. Place every pose on a fixed per-type canvas, aligned to lower-body/boot mass.
   Down/up/attack/death use the same pixel anchor and canvas dimensions.
3. Bake 16-frame walks: independent scarf/hem sway for dancers, pane-tip flex and
   streamer motion for Glasswing, and traveling neck/arch waves for the wyrm.
   Ground-entry pixels stay pinned. Premultiplied resampling prevents dark fringes.
4. For dancers, cut the six painted spin poses with **one shared scale**, anchor
   their boots, and lock entry/recovery to the shipped still. Hold poses across
   13 atlas frames. The double receives a baked cream/peach treatment. Other
   attacks use a short pilot dip or head/coil sweep, with the same rest frame.
5. Bake deaths: robe collapse and grain erosion, a six-frame double dissolve,
   glass facets separating while the pilot tumbles, and sand-sinking wyrm/coil
   erosion. Final death frames are fully transparent. All other deaths have 16
   frames. Walks are 12 fps; attacks/deaths are 14 fps.
6. Encode final RGBA WebP sheets, four columns, quality 90. All deformation and
   fragments are offline: the game uses its existing normal sprite-sheet path.

## Geometry and manifest changes

Heights and shadow radii are unchanged. Only anchors and stride changed:

| ID | Frame px | Anchor px | Manifest anchor, old → new | Stride, old → new | Height / shadow |
| --- | --- | --- | --- | --- | --- |
| `mirage` | 288×256 | 164,242 | 0.5,0.9565 → 0.569444,0.945313 | 2.6 → 1.8 | 1.5 / 0.43 |
| `mirage_double` | 288×256 | 164,242 | 0.5,0.9565 → 0.569444,0.945313 | 2.6 → 1.8 | 1.5 / 0.3 |
| `glasswing` | 304×256 | 162,240 | 0.5,0.9565 → 0.532895,0.9375 | 2.6 unchanged | 1.35 / 0.4 |
| `dune_wyrm` | 384×256 | 168,241 | 0.5,0.9565 → 0.4375,0.941406 | 1.2 → 1.8 | 2.6 / 0.95 |
| `wyrm_coil` | 320×224 | 160,208 | 0.5,0.9565 → 0.5,0.928571 | 1.5 → 1.8 | 1.6 / 0.6 |

Stride remains distance-driven by the existing renderer. Dancer sway completes
over 1.8 world units; wyrm and coils share the same travel distance per undulation.
Glasswing retains its hover stride. No balance/simulation/wave/stat values changed.

## Checks and reproduction

Run **serially**, from the worktree root:

```sh
./.hrun '/tmp/skyhold-ch6-foes-venv/bin/python tools/sprites/ch6_foes.py'
./.hrun 'python3 tools/sprites/ch6_review.py'
./.hrun 'npx tsc --noEmit && npm run lint && npx vitest run --maxWorkers=2 && npm run build'
./.hrun 'python3 qa/withPreview.py --port=4661 --stream node qa/ch6foeArt.mjs --only=codex'
./.hrun 'python3 qa/withPreview.py --port=4661 --stream node qa/ch6foeArt.mjs --only=waves'
./.hrun 'python3 qa/withPreview.py --port=4661 --stream node qa/ch6foeArt.mjs --only=readability'
./.hrun 'python3 qa/withPreview.py --port=4661 --stream node qa/ch6foeArt.mjs --only=zoo'
./.hrun 'python3 qa/withPreview.py --port=4661 --stream node qa/ch6foeArt.mjs --only=melee'
./.hrun 'python3 tools/sprites/ch6_review.py'
```

The browser driver also accepts `--cases=i47` / `i50` / `i54` for a focused wave
recheck. It uses one Chromium, serial contexts, with preview port 4661. QA-only
funds/health floors let the real waves reach a useful review state; these are not
balance evidence and do not modify the game. No full-island sweep was run.
The wave fixture lets HUD timers settle first, freezes the ticker, then selects
the screenshot position with explicit replay steps. It checks that the required
parent and part foes are still active at capture. `manual=1` belongs only to the
existing melee fixture; ordinary islands use ticker freeze plus replay stepping.
The additional `readability` pass uses the same real waves without autoplay
defense towers, so beam flashes and foreground towers do not hide the paintings.
The normal combat captures are retained separately.

Hermes setup corrections: the advertised OpenCV venv was absent, so OpenCV lives
in an isolated temporary venv; see the source README. Playwright 1.56.1 is installed
only in ignored `.qa-deps` (`npm install --prefix .qa-deps --no-save
--package-lock=false playwright@1.56.1`). `npm ci` restored the game's locked
dependencies afterward. The `/home/claude` Chromium cache failed to open its GLES
library with `Permission denied`; the driver uses the existing root-owned headless
shell 1243 instead. No system permissions, game dependencies or runtime source
were changed to make the test pass.

## Evidence and current limits

The exact requested gate passed on Hermes: TypeScript, ESLint, Vitest and Vite
build. Vitest reported **220 passing files, 2,764 passing tests**, with 14 files /
72 tests skipped and 2 expected failures. No balance simulation sweep was needed:
runtime, simulation, wave and stat files are unchanged.

The codex report has six successful portrait checks. The zoo report records four
death-clip cases (including the remaining coils crumbling when the head dies),
the double's fade event, and the rendered scale scene. All three
melee fixtures recorded soldier swings. These are preview checks on headless
Chromium/SwiftShader, not physical-device performance or production acceptance.

- [Final encoded atlas scale, front/back, with Veilcaster, Dusk Hound and Eclipse Sovereign](shots/foe-art/atlas-scale-front-back.jpg).
- [Final attack poses](shots/foe-art/atlas-attack.jpg) and [death sequences](shots/foe-art/atlas-death.jpg).
- [Desktop dancer codex](shots/foe-art/codex-mirage-1920x1080.jpg), [phone Glasswing codex](shots/foe-art/codex-glasswing-932x430.jpg), [phone wyrm codex](shots/foe-art/codex-dune_wyrm-932x430.jpg). All three portraits at both target sizes passed own-file URL and decoded-image checks.
- [Rendered comparison with Veilcaster and Dusk Hound](shots/foe-art/scale-zoo-1920x1080.jpg). Dancer and double are adjacent to Veilcaster on the lower road; Dusk Hound is to their right.
- Actual soldier-attack samples: [dancer spin](shots/foe-art/mirage-attack-render-sequence.jpg), [wyrm strike](shots/foe-art/dune_wyrm-attack-render-sequence.jpg), [coil sweep](shots/foe-art/wyrm_coil-attack-render-sequence.jpg).
- Actual death samples: [dancer](shots/foe-art/mirage-death-render-sequence.jpg), [Glasswing shards](shots/foe-art/glasswing-death-render-sequence.jpg), [wyrm sinking](shots/foe-art/dune_wyrm-death-render-sequence.jpg), [coil](shots/foe-art/wyrm_coil-death-render-sequence.jpg). Existing impact flashes can cover the first frame; the supplied atlas contacts show the underlying animation unobscured.

| Real wave | 1920×1080 | 932×430 | Phone low + reduce-motion |
| --- | --- | --- | --- |
| i47, wave 4: dancer + double | [desktop](shots/foe-art/i47-1920x1080.jpg) | [phone](shots/foe-art/i47-932x430.jpg) | [calm](shots/foe-art/i47-932x430-low-reduced.jpg) |
| i50, wave 5: Glasswings | [desktop](shots/foe-art/i50-1920x1080.jpg) | [phone](shots/foe-art/i50-932x430.jpg) | [calm](shots/foe-art/i50-932x430-low-reduced.jpg) |
| i54, wave 22: head + three coils | [desktop](shots/foe-art/i54-1920x1080.jpg) | [phone](shots/foe-art/i54-932x430.jpg) | [calm](shots/foe-art/i54-932x430-low-reduced.jpg) |

Additional readability captures, with the same real waves and no defense towers:

| Island | 1920×1080 | 932×430 | Phone low + reduce-motion |
| --- | --- | --- | --- |
| i47 | [desktop](shots/foe-art/i47-1920x1080-readability.jpg) | [phone](shots/foe-art/i47-932x430-readability.jpg) | [calm](shots/foe-art/i47-932x430-low-reduced-readability.jpg) |
| i50 | [desktop](shots/foe-art/i50-1920x1080-readability.jpg) | [phone](shots/foe-art/i50-932x430-readability.jpg) | [calm](shots/foe-art/i50-932x430-low-reduced-readability.jpg) |
| i54 | [desktop](shots/foe-art/i54-1920x1080-readability.jpg) | [phone](shots/foe-art/i54-932x430-readability.jpg) | [calm](shots/foe-art/i54-932x430-low-reduced-readability.jpg) |

Machine-readable results: [final-file validation](shots/foe-art/asset-validation.json),
[waves](shots/foe-art/qa-waves.json), [codex](shots/foe-art/qa-codex.json),
[scale/deaths](shots/foe-art/qa-zoo.json), [melee](shots/foe-art/qa-melee.json),
[readability](shots/foe-art/qa-readability.json),
[dancer readability refresh](shots/foe-art/qa-readability-i47.json).

Asset validation reads the **final encoded game files**, checks all atlas dimensions,
shared anchors, identical entry/still alpha, edge clearance, transparent death endpoints, loop-seam changes and
file/screenshot budgets. The scale plate uses the renderer's actual
`height / (frameH × 0.94)` formula. This is an atlas comparison, not a gameplay capture.

Existing runtime distinctions preserved: Glasswing never engages soldiers, so its
attack flourish is supplied but is not normally played. Mirage Double emits
`mirageFade`, not `enemyKilled`; its normal in-game exit uses the existing shimmer
fade, while a complete six-frame dissolve atlas is supplied. Mirage Dancer's
support cast has no attack channel; its painted spin is used for soldier attacks,
while its support cast retains the existing shimmer FX. No new hooks were added.

At phone size, the fan engravings and individual glass seams become small; the
dark silhouette, teal kite and scarf shape carry recognition. Wyrm/coil attack
deformation is deliberately restrained to keep the sand-entry point planted and
the silhouette inside its frame. Combat flashes can briefly obscure small foes;
the supplied scale and atlas plates expose the painted edges for review.

The nine combat cases and nine readability cases passed. Low quality and
reduce-motion flags were checked in the running game on all three phone scenes.
The final dancer readability refresh advances two seconds after its cast, within
the double's lifetime, so the faster grunts and the cast flash can clear it.

Delivery size: **50 game files, 5.54 MB**; **11 lossless source paintings, 4.14 MB**;
**39 JPGs, 5,738,048 bytes** (below 8 MB). Including scripts, reports, documentation
and the complete modified manifest, the delivery is approximately **15.7 MB**,
below the 30 MB cap. Raw generations and intermediate crops are ignored.

Rendered review: the dancer's fans/scarves separate it from Veilcaster; Glasswing's
teal diamond reads separately from the old fabric kite; the broad head and three
darker arches form a low serpent. The front/back scale plate and sampled motion
show consistent ground anchors. The source/atlas validator found no edge clipping,
entry-silhouette changes or walk-loop discontinuity. All deformation is pre-baked;
there is no new per-frame runtime work beyond a normal sheet-backed foe.

Owner aesthetic approval and physical-device/production acceptance are separate
from these completed preview checks. No push or deployment was performed.
