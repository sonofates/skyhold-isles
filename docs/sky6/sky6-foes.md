# sky6-foes — Chapter 6 foes, boss, chapter flow, story (branch `hermes/sky6-foes`)

Base `7154008b` (art-2d). Agent: sky6-foes (Claude Opus, hermes). Built the same way as
`docs/handoff-ch5-foes.md`. **The Sunspire Dunes islands (i46–i54) are not on this branch**
(codex/ch6-isles builds them), so no island uses the new foes yet; where they should enter is listed
below ("Wave introductions").

## 1. Chapter 6 entry and flow

- `src/data/chapters.ts`: the shared `ch6` entry, byte for byte, appended after `ch5`; `'ch6'` added to
  `ChapterId`. EN/TR `chapter.ch6.name` / `chapter.ch6.blurb` exactly as given, right after the ch5 pair.
- **The ending stays on i45.** `campaignFinaleId()` used to be "the last chapter's finale"; adding ch6
  would have moved the ending (and `campaignComplete`) to i54. New `ENDING_CHAPTER_ID = 'ch5'`:
  `campaignFinaleId()` returns that chapter's finale (i45). So winning i45 still plays the three ending
  beats, the credits roll and the "Campaign complete" card, and saves that already have
  `campaignComplete` keep it. Winning i54 never plays the ending (tested).
- New `isPastEnding(chapter)` (chapters after the ending chapter = ch6).
- Map cards after the i45 win (`chapterState.ts cardsDue`): the campaign card now replaces the **ending
  chapter's** "Chapter complete" card (it used to be "the last chapter's"), then Chapter 6's title card
  follows as the **new horizon** card: same card, kicker "A new horizon" / "Yeni bir ufuk"
  (`chapterCards.ts`, `data-horizon`). The campaign card gets a first line
  "New horizon: Chapter 6, Sunspire Dunes, is open" while ch6 is open (`ending2d.ts`, `worldMap.ts`
  passes `horizon`). After i54, ch6 gets the ordinary last-chapter "Chapter complete" card.
- The campaign card's tally (`campaignSummary`) now counts the story campaign only (Prologue–ch5), so
  ch6's unplayed islands do not appear as "missing" stars at the ending.
- **Unlock:** nothing new was needed: the single campaign frontier walks forward, so the i45 win opens
  i46, and an **old save with i45 cleared** opens i46 when it is remapped to a roster with ch6
  (`remapProgress` walk-forward; tested with a pre-ch6 save, with and without the `campaignComplete`
  flag).
- **Store / Steam:** ch6 is paid like ch2–5 (free scope stays Prologue + ch1; `isUnlocked` tested for
  every ch6 slot). **No new achievement IDs** (owner-gated). The only Steam-side change: the existing
  `STARS_ALL_ISLANDS` description in `desktop/achievements.json` says "all 55 Skyhold islands" (was
  46): it is generated from `PLAYABLE_ISLAND_IDS`, which now includes ch6's published slots (ID
  unchanged). Proposal for the owner: `CHAPTER_SIX_LANDING / _CLEARED / _THREE_STARS` via the existing
  `chapterSetAchievements('ch6', 'SIX', 6, …)` plus a `BOSS_I54_CLEARED`, once published in Steamworks.
- World map: the ch6 tab, sea grade and accent come from the entry; the page shows ch6's islands as soon
  as they are registered. On this branch alone the ch6 page is empty.

### Until the ch6 islands land (only on this branch)
The ch6 entry publishes i46–i54 (`PLAYABLE_ISLAND_IDS`) but `LEVELS_2D` cannot have them yet. Tests that
compared the two now compare against "published and registered" (`chapters.test.ts`,
`chapterTwoActivation.test.ts`), and the "every published island" checks (`STARS_ALL_ISLANDS` in
`steamAdapter.test.ts`, `qa/bot/saveSweep.ts`) expect it to wait while any published slot is missing.
After the merge with codex/ch6-isles every one of them is back to the strict check automatically.
`tests/ui/ending.test.ts` / `tests/ui/chapterSixFlow.test.ts` use stand-in islands for missing slots.

## 2. Story (TR/EN)
Pell narrates one intro and one outro per island, i46–i54 (`storyBeats.ts PLACEHOLDER_STORY`,
`story.i46.intro` …). Arc: warm wind after the eclipse → lens makers → a caravan → an oasis → humming
sandstone spires → a caravan town → the sun temple's great mirror → a road of light along mirror towers
→ the sandstone gate → the Dune Wyrm wakes → "Wherever the light can reach, Skyhold can follow." The
intros of i47 / i50 / i54 teach the new foes. No names of real people.
**No paintings yet:** the beats have no `art`, so each panel frames the island's own map (existing
behaviour). Painting slots to add later: `public/art2d/ui/story-i46-intro-1.webp` … `story-i54-outro-1.webp`
(add `art:` to the entries). The story assumes the theme order above; if codex/ch6-isles puts the oasis,
temple or mirror towers on other islands, swap the `story.iNN.*` texts accordingly (EN + TR).

## 3. The foes

| id | EN / TR | HP | armor | speed | reward | lives | melee (hold / dmg / rate) |
|---|---|---|---|---|---|---|---|
| `mirage` | Mirage Dancer / Serap Dansçısı | 150 | 1 | 2.0 | 8 | 2 | 1 / 7 / 1.0 |
| `mirage_double` | Mirage / Serap (part, cast by the dancer) | 35 % of the dancer's (nominal 52) | 0 | dancer's | 0 | 0 | 1 / 0 / 1.0 |
| `glasswing` | Glasswing / Camkanat (flyer) | 130 | 0 | 2.2 | 7 | 1 | flies over |
| `dune_wyrm` | Dune Wyrm / Kum Ejderi (final boss, i54) | 2800 | 8 | 0.8 | 90 | 8 | 3 / 48 / 0.7, sweep |
| `wyrm_coil` | Wyrm Coil / Ejder Halkası (part, ×3 with the wyrm) | 420 | 6 | 0.92 (capped behind its leader) | 12 | 1 | 2 / 14 / 0.8 |

None of these duplicate the existing 26: decoys that draw fire, a per-hit damage cap, and a boss guarded
by separate living segments are new (range cuts, stuns, shields, splits, dives and speed auras exist).

**Mirage Dancer** (`ability: { kind: 'mirage', interval: 6, firstSec: 2.5, ahead: 1.8, doubleSec: 4,
doubleHpFrac: 0.35, maxDoubles: 2 }`)
- 2.5 s after spawning, then every 6 s, it casts a Mirage 1.8 units **ahead** on its lane (never within
  1.5 units of the goal; retries every 0.5 s). A stunned dancer holds its clock; a frozen one is skipped
  like every caster.
- The Mirage is a real pool enemy (targetable, holdable by soldiers, hit by splash) with 35 % of the
  dancer's scaled max HP and no armor, but **it is never a kill**: no gold, no `enemyKilled`, no kill
  credit (`applyDamage` returns `killed: false`), no hero XP. It **fades** after 4 s, at the goal (costs
  no lives, no `enemyLeaked`), or the tick after its dancer is gone. Towers on "first" (the default)
  pick it over the dancer, so it wastes shots and breaks the Sun Lens ramp. At most 2 per dancer.
- Counterplay: splash/chains hit both; kill the dancer and its mirages vanish.

**Glasswing** (`{ kind: 'glass', capFrac: 0.1 }`)
- After armor and Hunter's Mark, no single hit takes more than 10 % of its max HP (rounded, ≥ 1), so it
  always needs at least ten hits; the cap follows wave and elite scaling. Small hits are untouched.
  `glassGlance` event when a hit is capped. Weak to quick shots and beams, strong vs ballista / meteor.

**Dune Wyrm** (`{ kind: 'wyrm', coils: 3, coilSpacing: 1.3, coilGuard: 0.25, moltAt: 0.5, summonCount: 2 }`)
- Spawns with 3 Wyrm Coils (same lane, same wave/elite scaling). Each coil walks at most to 1.3 units
  behind its leader (the living coil in front, else the head); it never backs up, so a held head holds
  its coils and the one behind a broken coil closes up.
- Each living coil turns aside 25 % of every hit on the head (all three = 75 %), applied after armor.
- At 50 % head HP, once: `bossPhase` 1 + `wyrmMolt`: one broken coil grows back (last in line), and 2
  Mirage Dancers (wave-HP-scaled, 3 gold each) land behind the head (`bossSummon`).
- A broken coil is an ordinary kill (12 gold). When the head is gone (killed or leaked) its coils
  **crumble** the next tick (`wyrmCoilCrumble`, no gold, no lives, death clip plays).
- Boss-class: `isBoss` (codex crown, wave banner, boss music, shake, half stuns), `ENDLESS_UNSCALED_TYPES`
  (head + coils), `NEVER_CHAMPION` (head, coils, mirages), heavy melee look, endless pool weight +10.

**Links / determinism.** New entity fields `linkUid`, `linkIndex`, `linkedAlive` (+ scratch `linkLimit`,
not state). Links are refreshed once per tick before the movement pass, and only after a Mirage or
Coil was ever made in that world (`SunspireFoes.linking`): islands without these foes do no extra work.
`computeSimStateHash` and the QA-bot hash add `linkUid/linkIndex` and `linkedAlive` only when non-zero
(present-but-zero fields keep old hashes; tested). A Mirage / Coil that leaves the pool while held emits
`enemyUnblocked` (found by the monitored run).

**sim:balance.** On islands with chapter-six foes only, the summary line gets `| dunes: greedy N mirages
(D dmg spent on them), glass cap turned aside X% of glasswing damage (G glances), wyrm molt M, coils
broken B / crumbled C` (informational, no pass/fail). Nothing prints on today's islands.

**Code layout.** All mechanics live in the new `src/sim/sunspireFoes.ts`; `enemySystem.ts` has small
hooks only (constructor, `spawnEnemy`, `initEnemyAt` resets, `applyDamage`, the movement pass, the
ability pass), to keep merges with sky6-simperf easy.

**Endless.** `hasChapterSixEnemies(level)`: islands whose story waves use a ch6 foe get
`ENDLESS_CHAPTER6_SPOTLIGHTS` (8 pairs: dancers and glass kites with sledges, golems, healers, hounds,
veilcasters, moths, beetles) and the **Dune Wyrm leads** every 10th endless wave. Chapter 6 wins over
chapter 5. Tuning: dancer 2 / +0.4 / max 10 / 1.2 s; glasswing 3 / +0.55 / max 14 / 0.75 s. Hook in
`waveSystem.ts` is 4 changed lines (owned by codex/waves); the data lives in `sunspireFoes.ts`.

**Records.** `EnemyType`; `CHAPTER6_ENEMY_DEFS/_TYPES/_MELEE` spread last; `ENEMY_TYPES` order
`…veilcaster, mirage, mirage_double, glasswing, tempest, glacier_warden, eclipse_sovereign, eclipse_shade,
dune_wyrm, wyrm_coil, boss`. `partOf`: Mirage → dancer, Coil → wyrm (no codex tile, no first-sighting
card). Codex lore + tags (`Decoys` → Serap atar, `Hit cap` → Darbe sınırı, `Coils` → Halkalı); HUD badges
and SVG glyphs; TR name/desc/counter; wave hints; death notes (dancer 470 Hz, mirage 940, glasswing 760,
wyrm 58, coil 105); cues (cast = blink shimmer, glance = new short glass ting, crumble = stony crunch,
molt = boss phase + summon); 3D shard colours and five figurines (pass `enemyGeometry.test`); art spawn
table (`enemyArtSet.ts`). The "New" badge in the wave card is automatic (`newFoes2d.ts`); challenges and
the Daily use the island's waves, so they work unchanged once islands use the foes.

**2D visuals.** Mirage: pale, see-through, wavering, thinning over its last 0.6 s; cast = sand/shimmer
streak dancer → mirage + ring; fade = warm sparkles. Dancer: warm sand ground ring, swelling shimmer
before a cast. Glasswing: sunlight glints along the wings; capped hits = teal-white spark fan (rate
capped 12/s). Wyrm: sand trail, sand-gold sheen that weakens with each broken coil, gold ring after the
molt, molt burst; coils: sand trail; crumble = sand puffs + shards + the coil's death clip. Counters in
`__p0.state().fx.events` (`mirageCast`, `mirageFade`, `glassGlance(+Skipped)`, `wyrmMolt`,
`wyrmCoilCrumble`). All bursts go through the pooled FxLayer (quality tiers / reduce motion as before).

**Placeholder art** — see `docs/sky6/foe-art-needs.md` (silhouettes, palettes, sizes, clips): dancer =
tinted Veilcaster, mirage → dancer, glasswing = tinted Sky Skimmer kite, wyrm = big tinted Kilnback,
coil = tinted Rime Beetle. Marked by `?artcheck=1` and zoo labels.

## 4. Wave introductions (for codex/ch6-isles / codex/waves after the merge)
The island files are not on this branch, so I did not add waves. Suggested, in the ch6 18–22 wave
budget:
- **i47 — introduce `mirage`**: first in wave 4 as 2 dancers (`spawnInterval` ≥ 2.5 s) behind a grunt
  file, so the first mirage appears ahead of a known foe; then a pair in about every third wave, mixed
  with healers/sledges late. Island intro story already teaches it. Keep dancers to 2–4 per wave: the
  probe (§7b) shows a whole Dusk-Hound-pack's worth of dancers breaking even a maxed kit on i44.
- **i50 — introduce `glasswing`**: first in wave 5 as a flight of 4 (`spawnInterval` 0.8); later flights
  of 5–7 with duskhound packs or draftwings. The island needs a few anti-air plots near the air lane.
- **i54 — `dune_wyrm`** once, in the last wave, lane 0 (main road), with a glasswing escort; give the
  level `defeatOnStoryLeak: ['dune_wyrm']` like i45's Sovereign (the coils crumble when the head leaks,
  so they need no entry). `hpScale` 1.0–1.35 as balance allows.
- All three are registered (defs + melee), so `registeredChapterIslands`-style checks accept them.
- Suggested briefing subtitles (island data `subtitle`, TR in `dataTr.ts` islands), if the island agent
  wants the foe in the briefing:
  - i47: "Heat shimmers on the road. Strike the dancers, not their mirages." / "Yolda sıcak titriyor. Seraplara değil, dansçılara vur."
  - i50: "Glass kites ride the hot wind. Quick shots crack what heavy bolts cannot." / "Cam uçurtmalar sıcak rüzgârla geliyor. Ağır okların kıramadığını hızlı atışlar çatlatır."
  - i54: "Break the Dune Wyrm's coils, then its head. If the wyrm reaches the keep, Skyhold falls." / "Önce Kum Ejderi’nin halkalarını, sonra başını kır. Ejder kaleye varırsa Skyhold düşer."

## 5. Numbers changed (old → new)
- No ch1–ch5 numbers, waves or tower stats changed. Story waves of every existing island are untouched.
- `desktop/achievements.json` `STARS_ALL_ISLANDS` description: "all 46 Skyhold islands" → "all 55" (generated
  text; ID unchanged).
- `campaignFinaleId()` semantics: "last chapter's finale" → "ending chapter's (ch5) finale" (value i45 both
  before and after; it would have become i54 otherwise).

## 6. Tests and QA
- New `tests/sim/chapterSixEnemies.test.ts` (44 tests, incl. the `sim:balance` dunes tally): roster wiring (defs/melee/order, lore ≤ 90,
  badges, glyphs, TR, manifest + fallback chain, parts have no codex tile / sighting card, boss-class,
  spawns, pool weights), Mirage (timing, ahead, 35 % HP, no reward/lives, fade clock, max 2, stun holds,
  struck = no kill/gold/credit, dancer death fades its mirages, goal fade costs no lives, "first"
  targeting picks the mirage), Glasswing (cap, scaling ≥ 10 hits, armor/mark first), Wyrm (coils trail
  and wait, 25 % per coil, coil kill pays, molt regrows + summons once, no regrow when whole, head kill /
  leak crumbles the coils with no gold/lives, elite coils), hashing (present-but-zero, no linking on
  other islands), a test-only level run (deterministic hash twice), the same run under the QA-bot
  `InvariantMonitor` with barracks holding the wyrm (0 violations), endless rotation / lead / pool fit.
- New `tests/ui/chapterSixFlow.test.ts` (10 tests): i45 win plays the ending and opens i46; cards
  (campaign → new horizon); old save with i45 won (with / without the flag) opens i46, no second ending;
  i54 win = ch6 done card, no ending; story-campaign tally; paid scope; story TR/EN; DOM: horizon kicker,
  campaign card horizon line.
- Adjusted: `tests/data/chapters.test.ts`, `tests/ui/ending.test.ts`, `tests/sim/chapterTwoActivation.test.ts`,
  `tests/platform/steamAdapter.test.ts`, `tests/render/enemyArtSet.test.ts` (scans `sunspireFoes.ts` spawns).
- QA bot: Mirage/Coil link + Mirage clock invariants; a coil waiting behind its leader counts as held
  (not "stuck"); ch6 endless spotlight check.
- Browser: `qa/ch6zoo.mjs` (one Chromium, preview port 4611): 0 page/console errors (404s of the pending
  art filtered as before), mirage casts/fades, glass glances, the molt; shots below.

- Browser: `qa/ch6cards.mjs` (same port): the Chapter 6 title card ("A new horizon" / "Yeni bir ufuk") and
  the campaign card, EN + TR, 1280×800 and 932×430 phone landscape: **0 UI-audit problems** (text fit,
  frames, overlaps). The title card's painting area is empty on this branch only (no i46 yet; after the
  merge it shows i46's intro painting or its map).

![coils](shots/sky6-foes/zoo-coils-1280x800.jpg)
![molt](shots/sky6-foes/zoo-molt-1280x800.jpg)
![horizon card TR](shots/sky6-foes/card-horizon-tr-1280x800.jpg)

## 7. Gate (hermes, Node 22, final tree)
Final run on the final tree (commit 915a875a; the last src change is 4b62cdae), 2026-12-03
~07:00–07:20 UTC on hermes through `sky-heavy`, one step at a time (earlier full runs at ~04:45 and
~05:15–05:35 UTC on ffa32a6a were green too):
- `npx tsc --noEmit` ✔ · `npm run lint` ✔
- `npx vitest run --maxWorkers=2`: **201 files passed, 2530 tests passed, 2 expected fail** (with the
  dev-only `happy-dom` installed `--no-save`, so the DOM card tests ran too).
- `npm run sim:balance`: **PASSED (62 levels)**; its stdout (1498 lines without npm/limiter headers,
  SHA-256 `253500e8…14256`) is **byte-identical to the base revision 7154008b** run the same way
  (base tree extracted with `git archive` into /tmp, same node_modules).
- `npm run sim:difficulty`: 13 PASS / 0 FAIL.
- `npm run sim:items -- --workers=2`: 7 PASS / 0 FAIL.
- `npm run sim:heroes`: exit 0.
- `npm run build` ✔ (the usual chunk-size advisory).
- Browser: `qa/ch6zoo.mjs` OK (see section 6).

## 7b. Balance probe (informational, `.tune/ch6probe.ts`, gitignored)
Saturated late Normal kit (Bran L20, Workshop max), greedy script, existing ch5 islands with foes
swapped in one for one (lives lost of 20; the ch5 islands are tuned to lose 16–20 on purpose):

| island / swap | lives lost | notes |
|---|---|---|
| i45 as is | 20 | Sovereign finale |
| i45 Sovereign → Dune Wyrm (×1.35 HP) | 20 | the wyrm never leaks: molt played, 4 coils broken; losses come from the same earlier waves. Guard 0.2 / 0.15 change nothing here. |
| i40 / i42 / i44 Veilcaster → Mirage Dancer | 16→16 / 18→18 / 19→16 | about even with a Veilcaster; ~25 casts per island, 4.7–6.8 k damage spent on mirages |
| i40 / i42 / i44 Dusk Hound → Mirage Dancer | 16→16 / 18→16 / 19→**22 (lost)** | many dancers: 46–70 casts, 8–16 k damage spent on mirages; a whole hound pack of dancers on i44 breaks a maxed kit |
| i40 / i42 / i44 Slipstream Moth → Glasswing | 16→19 / 18→20 / 19→18 | a Glasswing is a much tougher flyer (130 HP, cap) than a moth (47): 2–5 leak; the cap turned aside 8–34 % of the damage aimed at them |

Reading: the boss is fair under a maxed kit (its threat is the long fight, not leaks), dancers are mid-tier
support (use them in pairs/trios with tough walkers — never in hound-pack numbers), Glasswings should come
in smaller flights than moths.

Numbers above are after 4b62cdae (a fresh Mirage joins the spatial hash the tick it is cast, so towers and
the hero can be fooled by it at once); before that fix the Mirage rows read 16→12 / 18→16 / 19→16 and
16→13 / 18→13 / 19→20. The same probe gives identical output on the trial merge with sky6-simperf
(see `docs/sky6/merge/README.md`).

## 8. Open / doubtful
1. **Balance** is first-guess (no island uses the foes). The biggest risk is the wyrm: towers on "first"
   aim at the head (75 % guarded) while coils live; splash, chains and the hero reach the coils. If it
   is too tanky: `coilGuard` 0.25 → 0.2, or coil HP 420 → 340, before touching head HP.
2. Mirage numbers: with maxed towers a dancer often dies before its first cast (2.5 s); fine for intro
   islands, later islands can use elites or `hpScale`.
3. The Sun Lens (sky6-tower, `src/sim/sunBeams.ts`), read against the trial merge (clean; full vitest
   204 files / 2556 passed on the merged tree):
   - Mirages: a beam never leaves a foe it holds, so a Mirage only takes the beam when the lens picks a
     new foe (then it is "first" and wins; when it fades the ramp resets). The beam checks uid + hp,
     so a struck / faded Mirage drops it cleanly.
   - Glasswings: the 10 % cap eats most of the heat — T3 at full ramp pulses 22 × 3.8 ≈ 84, Solar Flare
     40 × 4.6 ≈ 184, while a ch6-scaled Glasswing (~300–400 HP) takes 30–40 per hit. Cool pulses are
     untouched. Fits "glass scatters the sun"; the lens is not the Glasswing answer (archers / tesla are).
   - Dune Wyrm: the beam goes through `applyDamage`, so the coil guard applies; with coils alive the
     lens heats on a 75 %-guarded head. Break coils first (splash / chains), then the lens shines.
4. Steam achievements for ch6 are a proposal only (owner-gated IDs).
5. Story paintings for i46–i54 and real foe art are not made (see foe-art-needs.md).
6. Tests that compare published vs registered islands are tolerant until codex/ch6-isles merges.
7. **Merging with sky6-simperf needs a hand resolution** (enemySystem.ts / entities.ts): a "keep theirs"
   resolution compiles but silently drops the Glasswing cap, the wyrm guard, Mirage casts and the
   Mirage no-kill rule. Verified resolved files + patch + steps: `docs/sky6/merge/README.md`.
