# sky6-ch6bal — Chapter 6 waves and balance (branch `hermes/sky6-ch6bal`)

Base `sky6/integration` 8c37ad9e. Agent: Claude Opus (hermes, overnight run). Chapter 6 "Sunspire Dunes"
(i46–i54) now plays its own foes on real waves, uses the campaign wave-rhythm layer, and is balanced
with the realistic campaign kit (Sun Lens from i46). Nothing in the Prologue or ch1–ch5 changed: no
wave, HP, tower or foe number (the full `sim:balance` lines of ch1–ch5 are unchanged).

## 1. Per-island table

Rhythm letters (as in `docs/sky6/codex-waves.md`): V vanguard/build-up, S split gates, R rush, A air
raid, B breather/resupply, C captain, E elite column, F finale. Windows are lives **lost** of 22
(Bastion), greedy Normal first clear with the campaign kit. "Greedy" = the default greedy run; the
range after it is every robustness variant (HP ×0.97 / 0.985 / 1.015 / 1.03, seeds 1 / 727, Wren,
Mira, Tobb, Sela, base towers) — all of them clear.

| Island | Waves (authored + beats) | Featured foe | Rhythm | New foes on the island | Window | Greedy (variants) | Weak |
|---|---|---|---|---|---|---|---|
| i46 Sailwake Landing | 18 (15 + 3) | golem | V V A V R B V R V C V A E V R R E F | none (Sun Lens island; older foes only) | 11–13 | 12 lost 2★ (9–12) | lost, wave 17/18 |
| i47 Windscar Steps | 18 (15 + 3) | **mirage** | S S S V R S C R S B S A A S E R E F | **Mirage Dancer intro, wave 4**: 2 dancers (2.6 s apart) behind 8 grunts; then 2–3 per wave | 12–14 | 13 lost 2★ (13–15) | lost, wave 18/18 |
| i48 Three Wells Oasis | 19 (16 + 3) | carrier | S S R S A R R R S S B S R E S R C E F | dancers in pairs/trios on three roads | 12–14 | 13 lost 2★ (6–15) | lost, wave 19/19 |
| i49 Mirror Crossing | 19 (16 + 3) | veilcaster | V V V A V R B R V C V V A A E V R E F | dancers with Veilcasters | 12–14 | 13 lost 2★ (6–16) | lost, wave 18/19 |
| i50 Caravan Crown | 20 (16 + 4) | **glasswing** | S S S R A S C R A S B A R R E A A E S F | **Glasswing intro, wave 5**: flight of 4 (0.8 s); later flights of 4–6 with hound packs / draftwings; dancers | 13–15 | 14 lost 2★ (9–14) | lost, wave 16/20 |
| i51 The Hanging Cistern | 20 (16 + 4) | burrower | V V V A V R B R V C V A E A A V R R E F | both new foes (smaller glass flights: short flight line) | 14–16 | 15 lost 1★ (6–16) | lost, wave 20/20 |
| i52 Needlewind Ridge | 21 (17 + 4) | draftwing | V V A V V C V R A A V E R B A V E V R A F | glass kites and sails; dancers | 16–18 | 17 lost 1★ (12–18) | lost, wave 12/21 |
| i53 Dawnglass Works | 21 (17 + 4) | kilnback | S S S S A R B R S S S C A A E S R R S E F | glass kites, dancers in trios | 16–18 | 17 lost 1★ (12–17) | lost, wave 18/21 |
| i54 Sunspire Sanctum | 22 (18 + 4) | **dune_wyrm** | S S S A R C R S S B A A E S R R S S S E S F | **Dune Wyrm, last wave only**: main road (lane 0), 4-kite glass escort taking off behind it, side gates send hounds / sledges / dancers; `defeatOnStoryLeak: ['dune_wyrm']` | 17–19 | 18 lost 1★ (12–19) | lost, wave 13/22 |

No two consecutive waves share a preview signature (enforced by `arrangeWaveRhythm` and the new
test). Every island has breathers, a captain, an elite column and a set-piece finale; the rush and
air-raid beats come from the island's own fast / flying formations. Mirage Dancers never exceed 4 per
wave (the sky6-foes probe showed a hound pack's worth of dancers breaks a maxed kit), Glasswings never
exceed 7.

Normal (sim:difficulty) climbs **i45 2 → i46 10 ≥ 9 ≥ 9 ≥ 9 ≥ 8 ≥ 7 ≥ 5 ≥ 5 ≥ 4 lives left**: the
chapter opens softer than the throne (new chapter, new tower) and the Dune Wyrm is the hardest island
with room at the top, like i45. Easy keeps ≥ 18 lives (of 27) on every ch6 island; Hard clears i46, i47 and i50 (4–6 lives, 1★).

In-game sim tallies (greedy, `sim:balance` "dunes"): 6–33 Mirages cast per island (1–10 k damage spent
on them); the glass cap turns aside 4–14 % of the damage aimed at Glasswings; on i54 the wyrm molts
once, 4 coils are broken (3 + the regrown one), none crumble, and it never leaks.

## 2. Changes (old → new)

**Waves** (`src/data/levels2d/i46.ts` … `i54.ts`, helper `chapter6Waves.ts`): the temporary
`sunspireWaves(count, lanes)` formations (older foes only, 18–22 authored waves, same list on every
island) → per-island authored encounters (15–18 waves each) with their own titles, built with
`sunspire([...])` (clear gold 25 + 2 per wave, finale 60, as before). Each island has one or two mid
"capped walls" (small elite golem / sledguard / kilnback formations) and an elite finale wall.

**Rhythm** (`campaignRhythm.ts`): ch6 profiles added (18 → 22 waves, rising). `anchors` keep the
Mirage Dancer's first wave on i47 wave 4 and the Glasswing's first flight on i50 wave 5, and place the
beats between pulses.

| Island | HP (`enemyHpScale`) old → new | mid elite walls | finale wall | build changes |
|---|---|---|---|---|
| i46 | 5.3 → 4.894 | golem ×3 / sledguard ×3 at ×1.51 | elite golem ×3 at ×4.46 | — |
| i47 | 3.0 → 2.449 | golem ×3 / kilnback ×3 at ×4.97 | elite golem ×3 at ×1.5 | — |
| i48 | 3.9 → 3.39 | golem ×2 / golem ×3 at ×1.12 | elite golem ×3 at ×2.07 | — |
| i49 | 5.6 → 4.888 | golem ×3 / golem ×2 at ×1.8 | elite golem ×3 at ×1.43 | weak tesla plot 3 → 11 (under the flight path) |
| i50 | 3.3 → 2.951 | golem ×3 / sledguard ×3 at ×1.82 | elite golem ×3 at ×4.26 | — |
| i51 | 3.6 → 2.42 | golem ×3 / sledguard ×3 at ×2.71 | elite golem ×3 at ×3.77 | weak plots 9,5 → 16,1 (tesla / archer under the flight path) |
| i52 | 5.0 → 3.822 | golem ×3 / kilnback ×3 at ×1.35 | elite golem ×3 at ×2.4 | — |
| i53 | 5.0 → 3.31 | golem ×3 / golem ×2 at ×1.06 | elite golem ×3 at ×3.02 | — |
| i54 | 4.2 → 3.283 | golem ×3 / golem ×3 at ×2.67 | **Dune Wyrm ×0.68** | weak archer plot 7 → 16 (under the flight path) |

**Briefing subtitles** (EN in the island data, TR in `src/i18n/sunspireTr.ts`), from sky6-foes §4:
i47 "Heat shimmers on the road. Strike the dancers, not their mirages." / "Yolda sıcak titriyor.
Seraplara değil, dansçılara vur."; i50 "Glass kites ride the hot wind. Quick shots crack what heavy bolts
cannot." / "Cam uçurtmalar sıcak rüzgârla geliyor. Ağır okların kıramadığını hızlı atışlar çatlatır.";
i54 "Break the Dune Wyrm’s coils, then its head. If the wyrm reaches the keep, Skyhold falls." /
"Önce Kum Ejderi’nin halkalarını, sonra başını kır. Ejder kaleye varırsa Skyhold düşer." The other six
islands keep their map subtitles. Every authored wave has an EN and a TR title (unique per island).

**Balance tooling**
- `scripts/balanceSim.ts`: ch6 windows (temporary 9–14 … 11–18 → 11–13, 12–14, 12–14, 12–14, 13–15,
  14–16, 16–18, 16–18, 17–19; every greedy result sits in the middle of its window); new i54 set-piece check (the wyrm molts once, ≥ 3 coils broken, the
  wyrm never leaks), like i36 / i45.
- `scripts/balanceSim.ts` **bug fix**: a tower built on its own default targeting is no longer counted
  as a "targeting change". The Sun Lens kit builds the lens on `strongest` (its default), so every
  ch6 weak run failed "weak used 1 targeting mode changes" in the base. ch1–ch5 are unaffected (no
  other tower has a non-`first` default).
- `scripts/difficultySim.ts`: new verdict line "Sunspire eases after the throne and climbs to the Dune
  Wyrm" (i46 more than 4 lives above i45, non-increasing, ≥ 5 lives of climb, i54 the minimum with ≥ 2).

**Render bug fix** (`src/render2d/assets2d.ts` `prefetchEnemyArt`): a foe first met after the boot
waves (boot loads waves 1–3; later waves are prefetched) loaded only its own sheets and ignored the
manifest fallback chain. The new foes have no painted art yet (sky6-foes placeholders: dancer = tinted
Veilcaster, glasswing = tinted kite, wyrm = big tinted Kilnback, coil = tinted Rime Beetle), so the
Mirage Dancer drew **white squares** on i47 wave 4 (found in browser QA). The late path now follows the
chain like the boot path (`loadArt2D`) and aliases the foe to its tinted stand-in. Islands whose foes
have art are unaffected (the chain is followed only when the foe's own files are missing).

**Codex portrait fix** (`src/render2d/codex2d.ts` `codexEnemyFallbackUrls`, `ui/codexSheet.ts`): on
every island that does not load a chapter-six foe (all of ch1–ch5), its Codex medallion pointed at the
foe's own, still missing file and drew a broken image. The Codex now walks the manifest fallback chain
when an image fails (Mirage Dancer → Veilcaster, Glasswing → Kite, Dune Wyrm → Kilnback); a painted
foe is untouched. Unit + happy-dom test `tests/render/codexPendingArt.dom.test.ts`; browser check
`qa/ch6codex.mjs` on i01 (3 medallions + the detail head load, 0 failures,
[shot](shots/sky6-ch6bal/codex-pending-art-1920x1080.jpg)).

**Tests**: `tests/data/chapterSixWaves.test.ts` (new: introductions, dancer / glass caps, wyrm finale,
featured foes, rising 18–22 rhythm with distinct neighbours, EN/TR titles, lanes);
`tests/data/chapterSixIsles.test.ts` counts the compiled waves (18–22) instead of the raw list.

## 3. Why these numbers

- **Windows.** 22 lives; the chapter opens at 11–13 lost (a new chapter after i45's 19–20 and a new
  tower) and climbs to 17–19 at the finale, three pairs of islands sharing a step (i47–i49 at 12–14,
  i52/i53 at 16–18; Eclipse shares two). Round 2 shifted i46, i47 and i52 up by one so every greedy
  result sits in the middle of its window instead of on its top edge (no data change; a small future
  sim change no longer flips the gate). The first four keep 2★ (≤ 14 lost): `sim:difficulty` needs more than half of all
  Normal first clears at 2★ (29 two-star now, one more than needed).
- **Capped walls.** The greedy sim is bimodal; HP alone is a lottery. Small elite formations at high
  `hpScale` leak (almost) fully for every hero, so the loss is set by head count and the HP ×0.97–1.03
  variants stay close (i47: 13 lost in every variant).
- **Glasswings.** The 10 % hit cap makes a flight much tougher than a moth flight, and on islands whose
  flight line is short (i51, i54) flyers dominated losses (> 55 % greedy / > 70 % weak). Flights were
  trimmed there and the weak scripts got one tower under the flight path.
- **Dune Wyrm HP.** Any wyrm leak is a defeat. At `hpScale` ≥ ~1.0 every alternate hero (Wren, Mira,
  Tobb, Sela) lost i54 to a leaking wyrm (only Bran holds it at the merge). 0.68 × island 3.283 ≈ 2.2×
  base HP (≈ 6.3 k head HP before wave growth, plus 3 coils that turn aside 75 % of each hit while
  alive) — comparable to the Sovereign (1.35 × 1.8 ≈ 2.4×).
- **Items.** `sim:items` picks its 3-item belt by value per crystal over all 55 islands. The first
  ch6 tuning lifted Gale Bell (0.134) just past Ember Pot (0.130); the Gale Bell belt 3-stars a
  chapter-two Hard island and fails "Hard stays non-trivial". The forced Ember Pot belt passes every
  check, so i48 and i54 were retuned (in-window knobs where an Ember Pot no longer turns a ch6 win into
  a loss), then i46 and i47 (knobs where a Gale Bell gains nothing on ch6) to widen the margin: Ember
  Pot 0.141 vs Gale Bell 0.133 vs Heartstone 0.129, belt [cloudguard, skyPurse, emberPot]. The pick
  still depends on every island (any edit can move it) — see Open.

## 4. Browser verification

`qa/ch6waves.mjs` (one headless Chromium, `python3 qa/withPreview.py --port=4691 node qa/ch6waves.mjs`):
per island the next-wave card before the introduction wave and a battle still once the new foe is on
the road; the foes-seen save holds every ch1–ch5 foe, so only the new foe carries "New". Autoplay
builds the scripted defence with a topped-up purse (render QA, not balance); a QA-only health floor
keeps a dancer alive long enough to cast and a kite long enough to cross. Checks: the card shows the
foe with exactly one "New" badge, no raw i18n keys, card inside the viewport, HUD on the right wave,
boss bar for the wyrm, no page / console errors. Result: **10 shots, 0 failures, 1.85 MB**
(`docs/sky6/shots/sky6-ch6bal/qa.json`).

| Shot | 1920×1080 | 932×430 |
|---|---|---|
| i47 wave 4 card (EN) | ![](shots/sky6-ch6bal/i47-1920x1080-card.jpg) | — |
| i47 dancers + a Mirage | ![](shots/sky6-ch6bal/i47-1920x1080-battle.jpg) | ![](shots/sky6-ch6bal/i47-932x430-battle.jpg) |
| i50 wave 5 card (TR) | ![](shots/sky6-ch6bal/i50-1920x1080-card.jpg) | — |
| i50 Glasswing flight (TR) | ![](shots/sky6-ch6bal/i50-1920x1080-battle.jpg) | ![](shots/sky6-ch6bal/i50-932x430-battle.jpg) |
| i54 wave 22 card | ![](shots/sky6-ch6bal/i54-1920x1080-card.jpg) | ![](shots/sky6-ch6bal/i54-932x430-card.jpg) |
| i54 Dune Wyrm + coils, boss bar, glass escort | ![](shots/sky6-ch6bal/i54-1920x1080-battle.jpg) | ![](shots/sky6-ch6bal/i54-932x430-battle.jpg) |

Rhythm beats (`qa/ch6beats.mjs`, same port, 2 cards, 0 failures, `beats-qa.json`): the i50 air raid
reads "Next: wave 17 · Air raid — Glasswing ×3" with the flyer badge
([1920×1080](shots/sky6-ch6bal/beat-i50-air-en-1920x1080.jpg)); the i54 captain (TR, phone) is one elite
Kilnback with the gold star, chips only as on every phone card
([932×430](shots/sky6-ch6bal/beat-i54-captain-tr-932x430.jpg)). Chips of foes whose art is not loaded yet
draw a plain disc until the wave's prefetch lands (in play that happens one wave ahead).

Seen in the shots: the wave card reads "Next: wave 4 · Heat Shimmer — grunt ×8, dancer ×2 New" (EN,
the dancer chip shows its tinted stand-in portrait) and
"Sıradaki: 5. dalga · Cam Uçurtmalar — ×4 Yeni, ×6" (TR); the new-foe toast teaches the counterplay;
"Final wave! Dune Wyrm leads the charge" and the "Dune Wyrm" boss bar on i54; the wyrm (tinted
Kilnback stand-in) walks the main road with three coils behind it.

## 5. Open / for the owner

1. **Foe art is still placeholder** (sky6-foes `foe-art-needs.md`): the stand-ins are tinted older
   foes. The prefetch fix above keeps them visible until the paintings land, and the Codex falls
   back to the stand-in portrait (see "Codex portrait fix"). The Codex portraits are the untinted
   stand-in sprites (the Mirage Dancer's medallion is the Veilcaster's), so they read as their
   stand-ins until the paintings land.
   _Items 2 and 3 were resolved in `docs/sky6/polish-bal.md`: sim:items now checks the runner-up belt too
   (i23 got a Hard-only HP knob), and every ch6 island spreads its losses (no greedy wave > 60 %; the
   per-island knob table below is superseded there for i46–i48 and i50–i53)._
2. **`sim:items` belt auto-pick depends on every island** (Ember Pot 0.141 vs Gale Bell 0.133 vs
   Heartstone 0.129). A future edit on any island can flip it to Gale Bell, whose belt 3-stars a chapter-two Hard
   island. Not a ch6 problem as such; consider pinning the policy belt or ranking it on the story
   campaign only (owner decision, not done here).
3. i53 loses nearly all its lives in the finale (17 of 17); in window and robust to every hero, but less
   spread than the other islands.
4. The finale is close for one alternate hero: i54 with Mira loses 19 of 22 (it clears; only Bran is
   held to the window, as on i45). i48 was retuned from Sela 20 → 13 lost.
5. The temporary wave helper `sunspireWaves` is gone; `sunspireBuilds` (the authored plot orders) stays.
6. Steam achievements for ch6 remain a proposal (owner-gated, see sky6-foes §1).

## 6. Gate

Final runs on the final data (last balance edit: i48, commit 0c68b843), 2026-12-05 ~19:45–20:00 UTC on
hermes, each step through `sky-heavy`, one at a time (`/tmp/ch6bal_gate.py`; Playwright and happy-dom installed `--no-save`, so the DOM suites ran):

- `npx tsc --noEmit` ✔ · `npm run lint` ✔
- `npx vitest run --maxWorkers=2`: **233 files passed, 2831 tests passed, 2 expected fail**; after the Codex fix (render code only, no data change; 20:07 UTC) **2836 tests passed, 2 expected fail** (one new test file), tsc / lint / build green again.
- `npm run sim:balance`: **Balance check PASSED: Greedy & Weak targets met across 71 level(s)!** Every
  non-ch6 line of its output (Prologue, L1–L16, i01–i45, Workshop-max, Endless, robustness) is
  **byte-identical to the base 8c37ad9e** run the same way (base tree extracted with `git archive`,
  same node_modules); the base itself failed 13 ch6 checks (i51 / i54 windows, i52 / i54 drops, nine
  "weak used 1 targeting mode changes").
- `npm run sim:difficulty`: **14 PASS / 0 FAIL** (incl. the new "Sunspire eases after the throne and
  climbs to the Dune Wyrm: i45 2, then 10 ≥ 9 ≥ 9 ≥ 9 ≥ 8 ≥ 7 ≥ 5 ≥ 5 ≥ 4 lives"; Normal 29 two-star,
  9 three-star).
- `npm run sim:items -- --workers=2`: **7 PASS / 0 FAIL**, belt [cloudguard, skyPurse, emberPot].
- `npm run sim:heroes`: exit 0.
- `npm run build` ✔ (the usual chunk-size advisory).
- Browser: `qa/ch6waves.mjs` on port 4691 — 10 shots, 0 failures (section 4); `qa/ch6codex.mjs` — 0 failures.
