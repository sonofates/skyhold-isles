# Omni death clips for the 15 chapter-1/2 foes + Dusk Hound / Veilcaster attack re-cuts

Branch `hermes/sky-omni-deaths` (base `art-2d`, `9591ff60`). The 15 regular foes of chapters 1–2 now play a painted death clip when they are killed. Before this, only the puff and the coin played. The clips are cut from 15 Omni 1.2 Flash clips (720p, 8 s, 24 fps, magenta key). The Dusk Hound and the Veilcaster attack sheets are re-cut from two re-shoots, which are better than the first cuts. This follows the same pattern as `docs/handoff-omni-units.md` and `docs/handoff-omni-bosses.md`.

## What changed

| Path | Change |
| --- | --- |
| `public/art2d/anim/<art>-death.{webp,json}` | **Added** for `raider` (grunt), `runner`, `brute`, `kite` (flyer), `healer`, `splitter`, `warden`, `burrower`, `carrier`, `blinker`, `golem`, `mite`, `hexer`, `tempest`, `boss` |
| `public/art2d/anim/{duskhound,veilcaster}-attack.{webp,json}` | **Replaced** with the cuts from `dh-attack2` / `vc-attack2` |
| `public/art2d/manifest.json` | `"death": "anim/<art>-death.json"` on the 15 arts. Nothing else changed: `height`, `anchor`, sheets, strides and ids are all as before |
| `tools/sprites/omni_deaths.py` | **New** cut table: `python3 tools/sprites/omni_deaths.py <clip_dir> [job ...]`. Jobs: `<art>-death` ×15, `dh-attack2`, `vc-attack2` |
| `tools/sprites/veo_to_sheet.py` | Two new opt-in flags (below). With neither flag set, the code path is unchanged |
| `tools/sprites/omni_units.py` | A comment only: its `dh-attack` / `vc-attack` jobs are now superseded. Running them would overwrite the re-cuts |
| `tests/render/omniDeaths.test.ts` | **New** (61 tests). Checks: every foe type has a death clip, the 15 are wired, the grid fits the WebP, 12 fps with 17–26 frames (≤ 2.2 s), the anchor sits at the bottom, the death is at the walk "down" px scale, and the clip ends at or after the measured settle frame |
| `tests/sim/chapterTwoActivation.test.ts` | Its "arts with a death clip" list now includes the 15 |
| `qa/omnideaths.mjs`, `qa/omnideathgif.py`, `qa/omnideathcompare.py` | Zoo kill check (one Chromium), the death GIF and contact sheets, and the old-vs-new attack comparison |
| `docs/omni-death-shots/` | QA shots (see Verification) |

**No `src/` change.** The renderer already plays a manifest death clip on `enemyKilled` (`EnemyLayer.playDeath` / `advanceDeaths`), so the 15 clips use that path. Story runs still load only the art their waves use, because a death sheet is part of its art key (`loadEnemyArt` loads `spec.death`, and `enemyArtSet.ts` decides which keys load). One consequence: `raider` is the default stand-in (`enemyMap['*']`), so `raider-death.webp` (414 KB) now loads in every story run.

The clips stay out of git (17 × 3–5 MB). They are in `/home/claude/work/ref/skyhold-deaths/` on hermes, together with `prompts.json`.

### Cut rules

- **Deaths** are cut with `--unmix --core 1 --fixed-anchor --play-fps 12` (also `--max-seconds 6`, `--webp 85`).
  - The frames are hand-picked, from the start pose to the first settled frame of the pile.
  - Every death is 17–20 frames, 1.42–1.67 s long. The game then fades it out over 0.2 s.
- **Scale.** `--fig-px` is the median figure height (alpha > 128) of the art's walk "down" sheet, computed by `omni_deaths.py`. The old walk JSONs have no `figureH`. `playDeath` copies the walk sprite's scale, so the first death frame shows the foe at its walking size. The value is recorded in each JSON as `figPx`, and the test checks it against the walk frame.
- **Settled.** For each clip I measured the first source frame from which the keyed mask differs from frame 170 by less than 6 %. Every cut ends at or after that frame. The values are in the test table.
- **WebP quality** is 85, not 90 as in the ch4/5 cuts. These figures are cut at the larger walk px scale of the first 15 foes (216–244 px tall), and at q90 the sheets came out at 450–800 KB. Three cuts go lower: splitter q80, kite q78, hexer q82. The attack re-cuts use q90.
- **Flyers (kite, carrier)** need `--track-y` (new flag). `advanceDeaths` already lowers a flyer's clip from its flight height to its shadow. In both clips the foe also falls to the bottom of the frame, so a fixed anchor would drop it twice and leave the heap below the shadow. With `--track-y`, x stays fixed and each frame's bottom sits on the anchor. "Bottom" means the bottom of the **largest connected opaque piece**, so falling sticks and wicker bits do not move it.
- **`--drop-floating a,b,…`** (new flag) works on the listed source frames. It clears everything above the first empty band of rows, going up from the figure's bottom. It is used on the kite, to remove the rider's red scarf while it drifts down from the top edge of the clip.

## Per clip

Frames are source frames at 24 fps, played at 12 fps. "Size" is the WebP size.

| Clip | Picked frames | Frames / duration | Frame px, size | Keying | Verdict |
| --- | --- | --- | --- | --- | --- |
| `grunt-death` → `raider` | 0,8,16,26,36,42,46,50,56,64,72,80,84,88,92,96,100,104 (settled 100) | 18 / 1.50 s | 341×286, 414 KB | Clean. The sword drops and stays beside the body | **Added** |
| `runner-death` | 0,8,14,20,22,24,26,40,42,44,46,48,58,62,66,70,76,84 (settled 78) | 18 / 1.50 s | 444×280, 409 KB | Two parts of the clip are skipped. Src 28–37 is a somersault that pops upright again at 36. Src 50–56 is a pink-white dust burst at the landing, which keys as pink paint. The clip is 12 fps duplicated, so only even frames are picked | **Added** |
| `brute-death` | 0,8,16,26,36,42,46,50,54,60,68,76,82,86,90,94,99,104 (settled 99) | 18 / 1.50 s | 365×297, 398 KB | Clean | **Added** |
| `kite-death` → `kite` (flyer) | 20,28,31,34,38,42,46,50,53,55,57,59,61,63,65,76,80 (settled 74) | 17 / 1.42 s | 445×328, 470 KB | Uses `--track-y`. With `--drop-floating` on 55–65, the scarf is cleared while it is still separate. It shows again on the heap at 76/80. The struts that fall below the rider hang about 28 px under the anchor | **Added**. It is the largest sheet (the canopy is wide) |
| `healer-death` | 0,6,12,38,44,50,56,62,68,72,76,80,83,86,90,96,102,108 (settled 107) | 18 / 1.50 s | 425×260, 384 KB | The green lantern flare (src 14–36) keys with a pink ring round the light. `--glow` did not fix it, because that path is built for warm light. The flare is skipped, so the lantern goes dark between 12 and 38. A faint pink rim remains on the lantern in frame 12 | **Added** |
| `splitter-death` | 0,16,32,46,52,56,59,62,65,68,72,77,83,90,100,112,126 (settled 100; the glow fades until ~116) | 17 / 1.42 s | 543×313, 433 KB (q80) | Uses `--glow --glow-reach 24`. Sparks and the burst flash key as orange/gold light, not salmon paint. A few violet specks sit inside the burst at 62–65 and are invisible at game scale. In the sim the splitter splits into two runners at the kill. The QA kill shows them stepping out of the shell burst | **Added** |
| `warden-death` | 0,10,20,30,38,48,56,64,70,74,78,81,84,87,90,94,100 (settled 87) | 17 / 1.42 s | 285×270, 317 KB | The blue rune stays cyan paint and dims at about src 56, with a white crackle at 30/36. No pink fringe | **Added** |
| `burrower-death` | 32,35,38,42,46,50,53,56,59,62,65,68,71,74,77,80,84,88 (settled 77) | 18 / 1.50 s | 321×260, 300 KB | Clean. **Size:** at src 32 the clip turns the mole from the top-down walk pose to face the camera, and it becomes about 1.2× bigger. The cut starts on that pose, so `--fig-px` scales it, and the pile, to the walking mole. The pile ends about 1.07× the walk width and 0.9× its height, so it does not pop bigger. The cost is that src 0–28, where the drill sputters, are not used | **Added** |
| `carrier-death` (flyer) | 0,4,44,46,48,50,52,54,57,60,63,66,69,72,75,78,81,84 (settled 83) | 18 / 1.50 s | 280×332, 309 KB | Uses `--track-y`. The puncture smoke (src 8–42) keys pink, so it is skipped: the cut jumps from the hover to the deflating balloon, and the kill puff covers the jump. `--clip-box -140,-400,140,6` fades out falling wicker bits at the sides and cuts them at the ground. In the QA kill it dropped its two raiders as before | **Added** |
| `blinker-death` | 0,8,16,24,32,42,52,60,68,76,84,88,92,96,100,104,108,112 (settled 111) | 18 / 1.50 s | 355×270, 306 KB | Clean. The rift wisps come out as dark violet lines and fade | **Added** |
| `golem-death` | 0,10,18,24,28,32,38,46,54,62,68,74,80,86,92,98,104,108 (settled 104) | 18 / 1.50 s | 416×233, 343 KB | The lava flare is kept as paint. `--glow` turned the flare's aura into a dark grey haze. `--edge 1` drops the pale-pink rim the flare leaves on the silhouette. The cracks then go dark and the golem falls into a boulder pile | **Added** |
| `mite-death` | 0,6,16,24,28,31,34,37,40,48,58,68,78,86,90,94,98,104 (settled 95) | 18 / 1.50 s | 380×328, 416 KB | Src 10–14, a white/pink hit-flash starburst, are skipped. The flip makes the frame tall (1.28× the walk frame), but the mite is only 0.7 units tall | **Added** |
| `hexer-death` | 0,10,20,30,38,44,48,52,56,62,68,72,75,78,81,84,88,92 (settled 91) | 18 / 1.50 s | 395×265, 425 KB (q82) | The violet orb glow keys cleanly and fizzles out. The staff drops beside the robes | **Added** |
| `tempest-death` | 0,8,16,20,24,28,34,42,50,55,59,62,65,68,71,74,78,84 (settled 82) | 18 / 1.50 s | 332×280, 400 KB | The lightning stays cyan paint, with no pink fringe. The storm cloud thins to dark wisps and the armour clatters into a pile | **Added** |
| `boss-death` | 0,10,20,32,44,52,56,60,64,70,78,88,98,102,105,108,111,114,118,124 (settled 120) | 20 / 1.67 s | 398×272, 409 KB | Clean. The orc roars, drops the axe, kneels and topples under the banner | **Added** |
| `dh-attack2` → `duskhound-attack` | 2,14,20,25,29,33,38,42,170,180, `impact` 6 (src 38, jaws snap) | 10 / 0.83 s (blow every 0.87 s), lead 0.50 s | 448×256, 219 KB | `--core 3 --glow` (tail fire) | **Replaced** (see below) |
| `vc-attack2` → `veilcaster-attack` | 0,12,18,23,28,32,36,40,45,50,58,68,76,84,92, `impact` 8 (src 45, staff thrust, veil whips out) | 15 / 1.25 s (every 1.25 s), lead 0.67 s | 396×256, 293 KB | Clean, the veil is lilac | **Replaced** (see below) |

### Why the two attack re-cuts replace the old sheets

`docs/omni-death-shots/attack-compare.jpg` / `.gif` show the old and new sheets drawn as the renderer draws them: at the walk px scale × `figScale`. Each frame is labelled with its figure height relative to the walk figure.

- **Hound.** The old cut grows toward the camera: 0.79 → 1.19× during the lunge, and its coil was skipped. The new cut stays in profile and the same distance from the camera. It starts on the three-quarter stance from the start plate (src 2, close to the walk pose). It turns, **coils low** (src 14–25, 0.64× because it really crouches), and springs sideways. The jaws snap at src 38. Then it steps back to a stance (src 170/180, 1.02×), taken from the clip's second cycle. The blow fits the 0.87 s interval. The lunge reaches about 0.6 units toward the target: it is a sideways leap, not growth.
- **Caster.** The old cut jumped from frame 3 to 4, because src 13–31 faced the camera straight and were skipped. In the new cut the caster stays three-quarter for the whole cast: it raises the staff, thrusts, holds the veil flare, and lowers back to the stance. Its figure height stays between 0.93× and 1.18×.

The `omniUnits.test.ts` attack checks (≥ 10 frames, contact frame, lead > 0.3 s, blow ≤ `ENEMY_MELEE` interval) still pass unchanged.

## Verification

- `npx tsc --noEmit`: pass.
- `npm run lint`: pass.
- `npm run build`: pass, with only the usual chunk-size warning.
- `npm run sim:balance`: PASSED across 62 levels. No gameplay data was touched.
- `npx vitest run --maxWorkers=3`: 159 files passed, 2 skipped; 2,250 tests passed, 19 skipped (after the `chapterTwoActivation` list update).
  - The first full run, made while `sim:balance` ran in parallel, had three 5 s timeouts in sim tests such as `silkLine`. Those files passed on their own.
- One Chromium: `python3 qa/withPreview.py --port=4473 node qa/omnideaths.mjs`, 1280×800, `?zoo=1&types=<5 types>&quality=high`, three batches.
  - **All 15 kills started a death clip.** For each type the `deathClips` counter rose: grunt 6→7, runner 7→8, brute 8→9, flyer 9→10, healer 10→11, splitter 1→3, warden 3→4, burrower 4→5, carrier 5→8, blinker 12→14, golem 13→15, mite 15→16, hexer 16→17, tempest 18→20, boss 20→22. Steps of +2/+3 include tower kills that happened at the same time.
  - No page errors and no console errors.
  - The splitter kill spawned 2 runners, and the carrier kill dropped 2 grunts. Both show the clip under the spawns.
  - Shots:
    - [zoo-1/2/3-1280x800.jpg](omni-death-shots/zoo-1-1280x800.jpg): the batches walking.
    - [ingame-death-frames.jpg](omni-death-shots/ingame-death-frames.jpg): in-game crops after each kill. SwiftShader screenshots take about 1 s, so each clip has only 1–2 frames.
    - [death.gif](omni-death-shots/death.gif): all 15 clips at 12 fps over a map crop at 0.6× game scale. Flyers descend as in `advanceDeaths`, using an approximate flight height.
    - [death-contact.jpg](omni-death-shots/death-contact.jpg): every frame of every clip at 0.6× game scale.
    - [attack-1/2-1280x800.jpg](omni-death-shots/attack-1-1280x800.jpg): the hound and the caster in a zoo fight.
    - [attack-compare.jpg](omni-death-shots/attack-compare.jpg) / [.gif](omni-death-shots/attack-compare.gif): the attack comparison.

## Open points

- **Kite sheet is 470 KB**, above the 450 KB guideline, at q78 already: the canopy is wide. `raider-death` (414 KB) now loads in every story run because the raider is the stand-in art.
- **Skipped story beats.** Three beats are not in the clips because they key badly on magenta:
  - the healer's lantern flare (pink ring);
  - the carrier's puncture smoke (pink);
  - the runner's landing dust (pink).

  A re-render of just those moments on a non-magenta key would bring them back.
- **Burrower.** The death starts on the camera-facing pose, so on the kill frame it snaps from the top-down walk pose to that pose. The kill puff covers it.
- **Kite.** The falling struts hang up to about 28 px below the anchor while the rider is still in the air.
