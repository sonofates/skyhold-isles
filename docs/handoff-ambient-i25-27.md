# Handoff — procedural ambient FX for i25, i26, i27

Branch `hermes/sky-amb-i25` (base `art-2d`). Until now these were the only campaign islands without a
`src/data/ambientFx/<id>.json`. The three new files are picked up automatically by
`islandTable.ts` (`import.meta.glob('../data/ambientFx/*.json')`), so nothing else is registered.

## What was placed where (layout px, 1846x852)

Each zone, glow and flame sits on something painted in the map (`public/art2d/map-<id>-layered*.webp`).
The spawn rects were checked against the level's roads (30 px from the path centreline) and tower plots
(`plotRadiusPx` 48): **0 % of every spawn rect overlaps gameplay**. Steady-state particles are about
rate × life, which comes to ~28 (i25), ~33 (i26) and ~30 (i27). QA measured 25–34 live particles.
Caps are in the neighbours' range (ch2 i10 54 / i13 46 / i15 58; ch3 i17 46 … i24 52; i16 74 is the
outlier and was not matched).

### i25 — crystal highland shrine (cap 48; 9 glows, 11 zones)
Existing mapLife already has wind, clouds and birds.
- **Crystal glows (cyan, slow breathing):** the shrine's mirror crystal (1503,160), shard clusters west
  (1335,112) and east (1772,205) of the shrine, the armillary-sphere crystal (852,387), the tripod beacon
  crystal (228,40), the cliff crystal cluster (338,128) and the floating-islet spires (55,90).
- **Rune stones:** faint gold pulse on the two star-carved standing stones (215,432) / (266,474).
- **Sparkles:** shrine crystal, both shard clusters, armillary motes rising, two small field crystals
  (408,392) / (1422,452).
- **Cloud-sea mist (lavender):** the west edge x 0–130 and the south-west cloud bank. Both are outside the
  safe area.
- **Heather petals (pink/violet):** blown downwind along the mapLife wind direction (+x, slightly down),
  from the heather strips along the south cliff (y 775–840), north-east of the shrine and along the
  north rim.

### i26 — lava quarry / mine works (cap 56; 1 flame, 15 glows, 10 zones)
Existing mapLife already has heat haze, dust and clouds.
- **Kiln chimneys:** grey smoke from both chimney tops (≈ 286,35 / 341,33). It continues the painted plume
  up and to the right.
- **Forge:** flame + sparks in the headframe forge mouth (490,694) and warm pulses on the two forge
  windows and the two kiln windows.
- **Lava canyons:** soft orange glows over the painted lava seams (north-west rim, west seam and ledge,
  south-west chasm, east canyon upper/mid/lower, south-east, south rim), rising embers and dusky haze
  in the west and east canyons. All of these are outside the safe area or on the canyon rim.
  Glows were chosen over `cracks` on purpose: the painted seams are irregular, and a thin crack line that
  is a few px off reads as a mismatch, while a soft glow does not.
- **Water sluice:** sparkles on the upper channel, falling sparkles on the little waterfall (≈ 1625,480),
  ripples in the catch pool, and a pale-blue glow on the two crystal-ore heaps in the sluice.

### i27 — orchard & wool-mill pastoral (cap 50; 2 glows, 11 zones)
Existing mapLife already has wind, water flow/glints, clouds and birds.
- **Orchard (top, x 600–1120):** green/amber leaves falling from the apple trees, pollen motes (firefly kind,
  same idiom as i17/i23), and a very faint sunlight pulse.
- **Water mill:** droplets falling off the waterwheel (1542,~275) with a faint spray glint, ripples
  around the pier posts and the boat, and wool fluff drifting off the drying skeins.
- **West shore:** ripples at the old pilings and the west dock, plus pollen over the west meadow strip.
- **Shoreline:** sun glints along the south surf band, and pink wildflower petals from the flower clumps
  in the south-west (250–380, 700–760) and east (1590–1760, 590–700).

## Tests
- `tests/render/ambientFx.test.ts`: added i25/i26/i27 to the explicit `TARGET_LOW_LIFE_ISLANDS` list. They
  now go through the same checks as their neighbours: bounds, ≥ 4 features, flames ≥ 24 px from plots, and
  the High-density stress run.
- `npx tsc --noEmit` ✓ · `npm run lint` ✓ · `npx vitest run tests/render` ✓ (64 files, 945 passed, 4 skipped).

## Browser QA (production build)
`npm run build`, then `python3 qa/withPreview.py --port=4477 node qa/ambientShots.mjs`. One Chromium
(SwiftShader), one page at a time, `quality=high`, autoplay battle on wave 1 with gold/lives topped up.
The run asserts that the ambient layer is built and enabled, has live particles, and logs no console errors.
Result: **OK**. Per-shot stats are in `docs/ambient-i25-27-shots/stats.json`.

| shot | live particles / cap |
|---|---|
| `i25-1920x1080.jpg` | 25 / 48 |
| `i25-932x430.jpg` (DPR 2, touch) | 31 / 48 |
| `i26-1920x1080.jpg` | 34 / 56 |
| `i26-932x430.jpg` (DPR 2, touch) | 33 / 56 |
| `i27-1920x1080.jpg` | 34 / 50 |
| `i27-932x430.jpg` (DPR 2, touch) | 31 / 50 |

Notes:
- The map is cover-zoomed, so at the default desktop view the outer edges are off-screen and you reach
  them by panning. That hides i26's kiln chimneys / canyons and i25's cloud-sea edge. Those effects are
  live but not in frame.
- Like the neighbours, the effects are deliberately subtle: a still frame shows only a few glints. Judge
  them in motion.
- The Low quality tier and reduced motion turn the layer off, as on every island (`ambientFx.ts`).

## Not touched
`src/sim`, balance, art, manifest and every other island's JSON.
