# polish-bal — post-sky6 balance polish (branch `hermes/sky6-polish-bal`)

Base `main` ab92a0d7 (= live, the sky6-ch6bal merge). Agent: Claude Opus (hermes, overnight run, 2026-12-06).
Two open items from `docs/sky6/sky6-ch6bal.md` §5: i53 lost all its lives on the last wave, and the
`sim:items` verdict depended on an Ember Pot / Gale Bell near-tie. Nothing in the Prologue or ch1–ch5
changed on Normal or Easy: every non-ch6 line of `sim:balance` is byte-identical to `main`.

## 1. i53 "Dawnglass Works" — and every other ch6 island — spread their losses

### Cause

The ch6 tuning (sky6-ch6bal) set each island's lives lost with one "capped wall": an elite golem trio at
high `hpScale` in the finale, which leaks fully for every hero. The mid elite walls sat at ×1.06–×1.8 and
mostly leaked nothing. So the greedy Normal clear lost little or nothing until the finale. i53 was the
extreme case (17 of 17 on wave 21), but the new check (below) showed **seven** of the nine ch6 islands
over 60 % in one wave:

| Island | Lost | Biggest wave (main) | Share |
|---|---|---|---|
| i46 | 12 | 9 (wave 18) | 75 % |
| i47 | 13 | 9 (wave 15) | 69 % |
| i48 | 13 | 13 (wave 19) | **100 %** |
| i49 | 13 | 7 (wave 19) | 54 % ✔ |
| i50 | 14 | 12 (wave 20) | 86 % |
| i51 | 15 | 11 (wave 20) | 73 % |
| i52 | 17 | 11 (wave 21) | 65 % |
| i53 | 17 | 17 (wave 21) | **100 %** |
| i54 | 18 | 8 (wave 20) | 44 % ✔ |

### Fix

Same knobs as sky6-ch6bal: per-wave composition (elite wall head count), mid elite walls' `hpScale`,
`withHp` on one or two mid formations, and the island `enemyHpScale`. The rhythm layer
(`campaignRhythm.ts`) and anchors are unchanged. A throwaway probe (`.tune/`, gitignored) cached the
Normal campaign chain once, then random-searched in-window knobs per island and ran each greedy hit
through every check that `sim:balance` applies: the window, the same stars, weak loses, flyer share,
hoard, and every robustness variant clearing (HP ×0.97/0.985/1.015/1.03, seeds 1/727, Wren, Mira, Tobb,
Sela, base towers). Target per island: no wave > 55 %, at least three waves leak. For i53 the finale
also stays the biggest single loss.

**i53 per-wave greedy loss (lives lost of 22, Normal first clear, campaign kit):**

| Wave | 1–12 | 13 Glass and Ash | 14 Stone Procession | 15–20 | 21 The Last Lens | Total |
|---|---|---|---|---|---|---|
| before (main) | 0 | 0 | 0 | 0 | **17** | 17 lost, 1★ |
| after | 0 | 4 (glasswing) | 6 (golem ×2) | 0 | **7** | 17 lost, 1★ |

Largest single wave 7 / 17 = 41 % (was 100 %). The finale is still the biggest loss, three waves leak,
and the window 16–18 is kept. Robustness variants (main → now): HP ×0.97 14 → 17, ×0.985 17 → 14,
×1.015 13 → 18, ×1.03 17 → 18, seeds 17 → 17, Wren 12 → 11, Mira 13 → 10, Tobb 16 → 17, Sela 14 → 18,
base towers 12 → 11. All clear. Weak still loses (on wave 13 of 21, was 18).

**All ch6 islands after** (greedy per-wave losses, only the waves that leak):

| Island | Window | Lost main → now | Stars | Waves that leak (now) | Max share |
|---|---|---|---|---|---|
| i46 | 11–13 | 12 → **11** | 2★ | 3 Sails on the Horizon 2 · 13 Stone Procession 3 · 18 Sun on the Sails 6 | 55 % |
| i47 | 12–14 | 13 → 13 | 2★ | 15 Stone Procession 6 · 17 Cargo in the Sky 4 · 18 The Last Wind 3 | 46 % |
| i48 | 12–14 | 13 → 13 | 2★ | 5 Cloud Haulers 2 (dropped grunts) · 12 Cargo in the Sky 4 (haulers) · 15 The Second Bell 2 (dropped grunts) · 19 Last Water 5 | 38 % |
| i49 | 12–14 | 13 (unchanged) | 2★ | 15 · 19 = 6 · 7 | 54 % |
| i50 | 13–15 | 14 → **13** | 2★ | 18 Mirage Market 4 · 19 Long Shadows 2 · 20 The Wind Wagon 7 | 54 % |
| i51 | 14–16 | 15 → 15 | 1★ | 14 Stone Procession 6 · 15 Glass Flight 1 · 16 Sky Raid 1 · 19 Long Shadows 6 · 20 The Cistern Gate 1 | 40 % |
| i52 | 16–18 | 17 → **16** | 1★ | 16 Glass and Sail 6 · 18 Long Shadows 2 · 20 High Wind 2 · 21 The Last Needle 6 | 38 % |
| i53 | 16–18 | 17 → 17 | 1★ | 13 Glass and Ash 4 · 14 Stone Procession 6 · 21 The Last Lens 7 | 41 % |
| i54 | 17–19 | 18 (unchanged) | 1★ | 13 · 17 · 20 · 22 = 6 · 1 · 8 · 3 | 44 % |

Every island keeps its stars, so `sim:difficulty`'s two-star count (29) is unchanged. Normal lives left
across the chapter: **11 ≥ 9 ≥ 9 ≥ 9 ≥ 9 ≥ 7 ≥ 6 ≥ 5 ≥ 4** (was 10 ≥ 9 ≥ 9 ≥ 9 ≥ 8 ≥ 7 ≥ 5 ≥ 5 ≥ 4). It is still
non-increasing, with i54 as the minimum. i54 was not touched. The hero-XP chain into it moved by 24 XP, and its
`sim:balance` lines, every robustness variant included, are identical to `main`, so no compensating knob was needed. Weak runs (main → now, wave reached):
i46 17 → 16, i51 20 → 19, i52 12 → 16, i53 18 → 13; the rest unchanged. All still lose.

**Data changes (old → new)**

| Island | `enemyHpScale` | Changes |
|---|---|---|
| i46 | 4.894 → 5.041 | Stone Procession elite golem ×3 at ×1.51 → **×2 at ×3**; Long Shadows elite sledguard ×3 at ×1.51 → ×2 at ×2; finale (Sun on the Sails) elite golem ×3 → ×2 (×4.46 kept) |
| i47 | 2.449 → 2.376 | High Sails draftwings `withHp` ×1.3; Stone Procession elite golems ×4.97 → ×4; Cargo in the Sky elite kilnbacks ×4.97 → ×3; finale (The Last Wind) elite golems ×1.5 → ×2.5 |
| i48 | 3.39 (kept) | Cloud Haulers haulers ×2; Cargo in the Sky haulers ×2.5; The Second Bell haulers ×2; Veiled Wells elite golem ×2 at ×1.12 → ×1 at ×3; The Dry Season elite golem ×3 at ×1.12 → ×1 at ×2; finale (Last Water) elite golem ×3 at ×2.07 → ×2 at ×1 |
| i50 | 2.951 → 3.04 | Mirage Market elite sledguards ×1.82 → ×3; finale (The Wind Wagon) elite golem ×3 at ×4.26 → ×2 at ×3 |
| i51 | 2.42 → 2.347 | Stone Procession elite golem ×3 at ×2.71 → ×2 at ×4; The Spiral bellrunners ×2; Cargo in the Sky runners ×2; Long Shadows elite sledguards ×2.71 → ×4.5; finale (The Cistern Gate) elite golem ×3 at ×3.77 → ×2 at ×3 |
| i52 | 3.822 → 3.937 | Stone Procession elite golem ×3 → ×2 (×1.35 kept); Long Shadows elite kilnback ×3 at ×1.35 → ×2 at ×4; Cargo in the Sky bellrunners ×2; finale (The Last Needle) elite golem ×3 at ×2.4 → ×2 at ×3 |
| i53 | 3.31 → 3.4 | Glass and Ash glasswings ×1.6; Stone Procession elite golem ×3 at ×1.06 → ×2; The Second Bell lane-1 bellrunners ×2.5; White Heat elite golem ×2 → ×1 (×1.06 → ×2); finale (The Last Lens) elite golem ×3 at ×3.02 → ×2 at ×2.5 |

A note on i48 (three roads): a tough mid golem leaks far more for the alternate heroes than for Bran, who holds
the merge. Every golem-based spread made Wren, Mira, Tobb and Sela lose. Its mid losses therefore come
from tougher Cloud Haulers and the grunts they drop. With them every alternate hero clears i48 (0–8 lost),
and the flyer share stays under the 55 % / 70 % limits.

### Guard

`scripts/balanceSim.ts`: for every ch6 island the greedy Normal run fails `sim:balance` when one wave takes
more than 60 % of the lives lost:
`i53 greedy loses 17 of 17 lives on wave 21 (> 60% in one wave)` is what `main` would print (7 islands
failed it there). It runs beside the i36/i45/i54 set-piece checks.

## 2. `sim:items` belt near-tie

### Reproduction

New option `npm run sim:items -- --belt=<id>`: it puts `<id>` in the last belt slot (top 2 + it). On `main`
data, with the Gale Bell forced (`--belt=galeBell`, belt [cloudguard, skyPurse, galeBell]), only one check fails:

```
FAIL  Hard stays non-trivial: Ch2 Hard 3★ = 1/8 (i23), total Hard 3★ = 5/40, i24 Hard = W 13/22 2★, weak Hard wins = 4/55
```

The island is **i23 Waxlight Orchard** (ch3 in the code, "Ch2" in the sim's legacy label). Its campaign-kit
Hard run:

| i23 Hard (campaign kit) | no items | Ember belt | Gale belt |
|---|---|---|---|
| main | lost on wave 7 | W 8/22 2★ | **W 16/22 3★** (6 lost ≤ Master 3★ limit 7) |

### Cause

i23's Hard run hinges on one wall: compiled wave 7 ("Windfalls": elite kilnbacks plus nine elite golems).
Without items it takes 19 lives there. With a Gale Bell rung as that wall nears the keep, the whole wave is
pushed 6.5 units back into the kill zone, and the run clears almost clean. The bell works as designed
(it pushes every foe on the road, 2.2 for bosses). Nothing is out of line on this map. The island's Hard is
simply a single knife-edge wave. That rules out lever (b). Lever (a): the island data had no Hard-only
knobs, so I added the smallest one.

### Fix

- `LevelDef.hardEnemyHpMul?: number` (`src/data/levels/types.ts`): the island's own extra enemy HP **on
  Hard only**, on top of the Hard patch (×1.09). `SimWorld` applies it when `mods.marketDifficulty ===
  'hard'`. Only the Hard difficulty patch sets that flag, so challenges, Daily and Endless (Normal) never
  see it. Easy and Normal ignore it. A malformed value (≤ 0, NaN, ∞) is ignored. Replays record
  `marketDifficulty`, so playback stays deterministic.
- **i23: `hardEnemyHpMul: 1.09`** (none → 1.09). Normal and Easy are untouched, so ch1–ch5 `sim:balance` and
  the `sim:difficulty` Normal line are unchanged.

The knob is chaotic on this island (the greedy sim is bimodal around the wall), so I looked at a range,
not a point. The probe ran every belt across ×1.0–1.2:

| `hardEnemyHpMul` | no items | Ember belt | Gale belt |
|---|---|---|---|
| 1.00 (main) | L @7 | W 8/22 2★ | **W 16/22 3★** |
| 1.04 | W 7/22 | **W 17/22 3★** | **W 17/22 3★** |
| 1.06 | L @7 | W 12/22 2★ | W 12/22 2★ |
| 1.07 | L @8 | L @8 | W 5/22 1★ |
| 1.08 | L @7 | L @7 | L @7 |
| **1.09 (chosen)** | **L @7** | **W 14/22 2★** | **W 14/22 2★** |
| 1.10 | W 5/22 1★ | L @7 | L @12 |
| 1.11–1.12 | L @7 | L | L |
| 1.13 | L @7 | W 13/22 2★ | W 13/22 2★ |
| 1.14 | L @5 | W 1/22 1★ | W 4/22 1★ |
| 1.15–1.20 | L | L | L |

From ×1.06 up, no belt ever 3-stars i23 Hard. At ×1.09 both belts still clear it (items help on Hard), and
the item-less Hard run still falls on wave 7 as on `main`. That keeps `sim:difficulty`'s Hard lines
(chapter-two Hard clears 4/9, Hard weak wins) where they were.

### Guard

- `sim:items` without `--loadout`/`--belt` now also runs the belt-dependent verdicts on the **runner-up's
  belt**: the 4th item by value per crystal in the last slot. The verdict no longer depends on which side of
  the near-tie wins. The report header names both belts, and each runner-up check line is tagged
  `[…] (runner-up belt)`.
- `tests/sim/hardIslandTuning.test.ts`: the knob applies on Hard only, on top of the Hard patch; a malformed
  value is ignored; only i23 carries one, and it only adds HP.

### sim:items lines (final data)

Ranking by value per crystal (final data): skyPurse 0.161, cloudguard 0.154, emberPot 0.134, galeBell 0.132, heartstone 0.127, frostLantern 0.086. The free pick is [skyPurse, cloudguard, emberPot]; the runner-up belt swaps in the Gale Bell.

i23 per-belt row (no items → with the selected belt; campaign easy / normal / hard, weak easy / normal / hard):

```
i23     W 27/27 1★ → W 27/27 1★  W 12/22 2★ → W 18/22 3★        L @7 → W 14/22 2★            L @14 → L @14              L @7 → L @7              L @7 → L @7
```

With the Gale Bell forced the i23 Hard row reads `L @7 → W 14/22 2★` (was `W 16/22 3★`).

**free choice (`npm run sim:items -- --workers=2`)**

```
PASS  Normal belt clears 55/55 on both profiles and retains ≥60% of net lives lost: 433/617 paired, 436/617 with its own XP and stars
3-item belt policy loadout: [skyPurse, cloudguard, emberPot] (Easy cap=3, Normal cap=1, Hard cap=1); runner-up belt also checked: [skyPurse, cloudguard, galeBell]
PASS  [skyPurse, cloudguard, emberPot] Selected Normal belt clears the campaign and retains ≥60% of net lives lost: 444/617
PASS  [skyPurse, cloudguard, emberPot] Items turn struggling losses into wins: weak Normal 5/55 -> 14/55, weak Easy 43/55 -> 44/55
PASS  [skyPurse, cloudguard, emberPot] Items help on Hard without clearing everything effortlessly: campaign Hard 23/55 -> 36/55 (Ch2 6/9)
PASS  [skyPurse, cloudguard, emberPot] Hard stays non-trivial: Ch2 Hard 3★ = 0/6, total Hard 3★ = 4/36, i24 Hard = W 13/22 2★, weak Hard wins = 4/55
PASS  [skyPurse, cloudguard, galeBell] (runner-up belt) Selected Normal belt clears the campaign and retains ≥60% of net lives lost: 433/617
PASS  [skyPurse, cloudguard, galeBell] (runner-up belt) Items turn struggling losses into wins: weak Normal 5/55 -> 14/55, weak Easy 43/55 -> 44/55
PASS  [skyPurse, cloudguard, galeBell] (runner-up belt) Items help on Hard without clearing everything effortlessly: campaign Hard 23/55 -> 40/55 (Ch2 8/9)
PASS  [skyPurse, cloudguard, galeBell] (runner-up belt) Hard stays non-trivial: Ch2 Hard 3★ = 0/8, total Hard 3★ = 4/40, i24 Hard = W 13/22 2★, weak Hard wins = 4/55
PASS  No single item dominates (>2x next best per crystal): Val/CrysSpent ratio = 1.05x, TotVal/Price ratio = 1.13x, max/min spread = 1.87x
PASS  Economy affords ~2–4 items/island without grinding: first-clears = 2.93/isle, typical = 3.56/isle
```

**Ember Pot forced (`--belt=emberPot`)**

```
PASS  Normal belt clears 55/55 on both profiles and retains ≥60% of net lives lost: 433/617 paired, 436/617 with its own XP and stars
3-item belt policy loadout: [skyPurse, cloudguard, emberPot] (Easy cap=3, Normal cap=1, Hard cap=1)
PASS  Selected Normal belt clears the campaign and retains ≥60% of net lives lost: 444/617
PASS  Items turn struggling losses into wins: weak Normal 5/55 -> 14/55, weak Easy 43/55 -> 44/55
PASS  Items help on Hard without clearing everything effortlessly: campaign Hard 23/55 -> 36/55 (Ch2 6/9)
PASS  Hard stays non-trivial: Ch2 Hard 3★ = 0/6, total Hard 3★ = 4/36, i24 Hard = W 13/22 2★, weak Hard wins = 4/55
PASS  No single item dominates (>2x next best per crystal): Val/CrysSpent ratio = 1.05x, TotVal/Price ratio = 1.13x, max/min spread = 1.87x
PASS  Economy affords ~2–4 items/island without grinding: first-clears = 2.93/isle, typical = 3.56/isle
```

**Gale Bell forced (`--belt=galeBell`)**

```
PASS  Normal belt clears 55/55 on both profiles and retains ≥60% of net lives lost: 433/617 paired, 436/617 with its own XP and stars
3-item belt policy loadout: [skyPurse, cloudguard, galeBell] (Easy cap=3, Normal cap=1, Hard cap=1)
PASS  Selected Normal belt clears the campaign and retains ≥60% of net lives lost: 433/617
PASS  Items turn struggling losses into wins: weak Normal 5/55 -> 14/55, weak Easy 43/55 -> 44/55
PASS  Items help on Hard without clearing everything effortlessly: campaign Hard 23/55 -> 40/55 (Ch2 8/9)
PASS  Hard stays non-trivial: Ch2 Hard 3★ = 0/8, total Hard 3★ = 4/40, i24 Hard = W 13/22 2★, weak Hard wins = 4/55
PASS  No single item dominates (>2x next best per crystal): Val/CrysSpent ratio = 1.05x, TotVal/Price ratio = 1.13x, max/min spread = 1.87x
PASS  Economy affords ~2–4 items/island without grinding: first-clears = 2.93/isle, typical = 3.56/isle
```


## 3. Gate

All on the final data, 2026-12-06 18:05–18:30 UTC on hermes, each step through `sky-heavy`, one at a time
(`/tmp/polishbal_gate.py`; happy-dom installed `--no-save` for the DOM suites):

| Step | Result |
|---|---|
| `npx tsc --noEmit` | ✔ exit 0 |
| `npm run lint` | ✔ exit 0 |
| `npx vitest run --maxWorkers=2` | ✔ **235 files passed; 2840 tests passed, 2 expected fail** (2842) |
| `npm run sim:balance` | ✔ **Balance check PASSED: Greedy & Weak targets met across 71 level(s)!** (101 s); every non-ch6 line byte-identical to `main` |
| `npm run sim:difficulty` | ✔ all 14 verdicts PASS (42 s); vs `main` only ch6 rows and the ch6 line change |
| `npm run sim:items -- --workers=2` | ✔ 11/11 PASS incl. the 4 runner-up (Gale Bell) belt checks (198 s) |
| `… --belt=emberPot` | ✔ 7/7 PASS (178 s) |
| `… --belt=galeBell` | ✔ 7/7 PASS (185 s); `main` data failed "Hard stays non-trivial" (i23 3★) |
| `npm run sim:heroes` | ✔ exit 0 (13 s); output identical to `main` |
| `npm run build` | ✔ built (chunk-size warning as on `main`) |

`sim:difficulty` vs `main` (diff of the full output): Sunspire Normal lives `10 ≥ 9 ≥ 9 ≥ 9 ≥ 8 ≥ 7 ≥ 5 ≥ 5 ≥ 4`
→ `11 ≥ 9 ≥ 9 ≥ 9 ≥ 9 ≥ 7 ≥ 6 ≥ 5 ≥ 4`; Hard campaign wins 22 → 23/55 (i51 Hard now clears, W 3/22 1★;
"Hard campaign loses lives and earns 1–2★ on every win" 22/22 → 23/23); the other ch6 rows (Easy / Hard / weak)
moved inside their bands. **Every ch1–ch5 row (the Normal line included) and every other verdict line is
unchanged.** That includes i23: the sim:difficulty Hard run has no items, and it falls on wave 7 as before.


## 4. Files

- `scripts/balanceSim.ts`: ch6 single-wave share check; `islandLossWindow` exported (tuning probes).
- `scripts/itemSim.ts`: `--belt=<id>`, runner-up belt checks, failing ch2 Hard 3★ islands named in the line.
- `src/data/levels/types.ts`, `src/sim/world.ts`: `hardEnemyHpMul`.
- `src/data/levels2d/i23.ts` (Hard only), `i46.ts`, `i47.ts`, `i48.ts`, `i50.ts`, `i51.ts`, `i52.ts`, `i53.ts`.
- `tests/sim/hardIslandTuning.test.ts` (new).
- `docs/sky6/sky6-ch6bal.md`: §5 notes that items 2 and 3 are resolved here.

## 5. Open / for the owner

- The i23 Hard knob is a new kind of data (`hardEnemyHpMul`), used once. It has no UI: the Hard badge
  still reads "+9 % HP". The island is a little tougher than that on Hard only.
- The `sim:items` belt pick itself still drifts with every island edit (now Ember Pot vs Gale Bell; the
  runner-up check makes the gate independent of it). Pinning the policy belt stays an owner decision.
- i46 and i50 moved one life down inside their windows (12 → 11, 14 → 13) and i52 one down (17 → 16), so
  i52 now sits at the bottom of 16–18. All are inside their windows, and the chapter is still
  non-increasing on Normal.
