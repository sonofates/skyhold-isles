# sky6-feel — game feel / juice (branch `hermes/sky6-feel`, base `7154008b`)

## What already existed (kept, not redone)
Tower recoil + muzzle flash per kind, build dust, upgrade sparks, tier-IV flourish, sell puff +
refund pop, kill puffs + coin + "+N" gold pop, painted death clips, hit tint flash, screen shake on
mortar / cannon / ballista / meteor / boss phase / boss kill, wave-start camera ease, HUD bumps,
lives vignette + low-lives pulse, boss / final-wave call-out banner, new-foe toast, boss music
stinger, and a sound cue for nearly every sim event.

## What felt flat (play survey, l1c / i33 / i45)
1. **Wave cleared** — nothing happened except the music changing; the wave bonus arrived silently.
2. **Castle hit** — only the screen-edge vignette; nothing at the keep itself, no sound weight.
3. **Boss arrival on the field** — the banner shows, but the boss just walks out of the cave.
4. **Armour** — a 2-damage hit on an armoured foe looked and sounded like any other hit.
5. **Island won** — the last foe died like any grunt and the board slammed in.
6. **Busy late waves** — every kill spent the same 7 puffs + coin; in crowded waves the 360-slot
   particle pool filled and dropped the *newest* effects (boss hits, tier-IV flourishes lost to the
   hundredth grunt's smoke).
7. **Shake** — on/off only, always full strength, also on struggling low-tier phones.

## What I built (all render-side; the sim, saves, replays and hashes never see it)
New modules in `src/render2d/fx/`:

| module | what | tested |
|---|---|---|
| `feelBudget.ts` | FX budget director: token buckets per kill detail (`full` 7 puffs+coin / `lite` 3+coin / `trace` 1), refill shrinking with load (foes on the road 60→200, particle-pool occupancy 50→90 %), bosses always full, multi-kill "mass" detector (6 kills in 0.6 s → one ring + chime, 1.6 s cooldown), armour-clink rate limit. Per-tier rates (high 10/18/6 per s, med 6/12/4, low 2/6/0). No allocation per call. | yes |
| `feelPrefs.ts` | shake strength (Gentle 0.55× default / Strong 1×), Battle moments toggle; never shakes with Screen shake off, Reduced motion, or a phone on the Low tier. | yes |
| `slowMo.ts` | render-side time dilation: eases to a floor, holds, smoothsteps back; re-triggers only extend (cap 1.6 s, floor ≥ 0.2). Applied to the real dt fed to the fixed-step stepper, so the same ticks run in the same order. | yes |
| `textPops.ts` | pooled rising painted text (6 slots, round-robin, re-rasterises only when the string changes) — the red "−N" over the keep. | via QA |
| `feelFx.ts` | the moments, wired to the run's EventBus by `game2d.ts`. | via QA |
| `popMerge.ts` | sums a volley's kill bounties into one "+N" under load (round 6). | yes |
| `stragglers.ts` | "last ones" ground ring + ping under a wave's last 1–2 foes (round 7). | yes + QA |
| `hitPulse.ts` | the brief hit squash curve `enemyLayer` applies (round 7). | yes |
| `bossBar.ts` | top-centre boss name + health bar with a damage trail (round 7). | yes + QA |

The moments (`feelFx.ts`):
- **Kills** go through the budget (above). Volleys get one gold ring + glow + rising arpeggio.
- **Armour clink**: a hit where what got through ≤ half the foe's armour (armour ≥ 3) throws two grey
  sparks and a metallic tick (rate-limited; none on Low).
- **Castle hit**: red ring + dust + flash at the keep, red "−N" pop, low wooden thud (heavier for 2+
  lives), small nudge (moments on).
- **Boss arrival**: two shock rings, dust, a scorch (ground bosses), deep rumble + falling horn, nudge.
- **Wave start**: dust puffs at each cave mouth the wave marches from.
- **Wave cleared** (not the last wave): two soft bells, "Wave N cleared!" lettering (pops in, fades;
  calm with Reduced motion), the wave bonus rises from the horn as a coin + gold "+N".
- **Final blow** (island won by a kill within 0.75 s): gold rings, glow, spark burst, low swell; with
  moments on a 1.1 s slow-motion beat at 0.3× and the end board waits for it.
- **Boss down** mid-island: a short 0.55 s beat at 0.5×.

Also (round 5):
- **Armour-turned damage numbers** (`damageNumbers2d.ts`, `fx/feelBudget.ts damageTint`): a floating
  number whose every merged hit was mostly turned by armour reads steel-grey and a size smaller;
  it turns normal / gold again once a clean hit merges in or it grows past the heavy threshold.
  Two typed arrays per pool slot, no allocation. Shot: `after-i33-armor.jpg` (grey "5" on a lava
  golem next to white numbers).
- **Final-wave war horn** (`playFinalWaveHorn`): a low two-note horn under the usual triad when the
  island's last wave starts (not endless, not one-wave islands); the existing call-out banner
  already shows "Final wave". Test `tests/audio/feelCues.test.ts`.

Sound (`src/audio/soundManager.ts`): six new procedural cues (+ `playLowLives`, round 7) — `playWaveClear`, `playCastleHit`,
`playBossArrive`, `playArmorClink`, `playMultiKill`, `playFinalBlow` — all via the existing
`tone`/`noiseBurst` voices and `canPlay` throttles, panned to the event's screen x.

Settings → Graphics (`ui/graphicsSettings.ts`, `ui/metaScreens.ts`): **Shake strength** (Gentle /
Strong) and **Battle moments** (on/off), stored in the existing `graphics` object; old saves without
the fields load Gentle + on. Both rows dim with Reduced motion; strength dims with Screen shake off.
`graphicsEngineState().feel` → `setFeelPrefs` in `battle2d.ts`.

Hooks in shared files (small, local):
- `game2d.ts`: one `FeelFx`, a screen-space container under the HUD, `kick()` (every old
  `triggerShake2D` call now goes through the strength / phone-low gate), the slow-mo scale on the
  stepper dt, the end board waits on `feel.holdingEnd`, the kill handler's fixed burst moved into the
  budget, `feel` in the QA state; round 7: `feel.update(..., alpha)` and `feel.layoutTop(...)`.
- `battle2d.ts`: `setFeelPrefs(engine.feel)` next to `setFxPrefs`.
- `enemyLayer.ts` (round 7): one import + the hit squash factor on the body scale (3 lines).
- i18n `en.ts` / `tr.ts`: one `// [sky6-feel]` block after the shake keys (7 keys).

## Numbers changed (old → new)
- Screen shake default amplitude: 1× → **0.55× (Gentle)**; Strong = the old 1×. Phones on Low: shake → none.
- Kill FX under full load (220 foes, 30 kills/s, high tier): **240 → ~71 particles/s** steady state
  (−70 %); calm play (≤ 60 foes, ≤ 10 kills/s) unchanged: every kill still gets the full burst.
  (`tests/render/feelPure.test.ts`, "busy late wave".)
- No balance numbers, tower stats, sim code, wave data or save formats touched.

## Screens (`docs/sky6/shots/sky6-feel/`, before = base build, after = this branch)
`qa/feelshots.mjs` (port 4631, frozen ticker, frame-exact): busy late wave, wave-cleared frame,
boss's first steps, first leak — on l1c (ch1), i33 (ch4), i45 (ch5 finale).
- `before-i33-clear.jpg` → `after-i33-clear.jpg`: "Wave 13 cleared!" lettering + "+46" bonus at the horn.
- `before-i45-leak.jpg` → `after-i45-leak.jpg`: red "−1" + ring + dust at the keep.
- `before-i45-boss.jpg` → `after-i45-boss.jpg`: shock ring / scorch under the arriving boss.
- `after-l1c-clear.jpg`: the final-blow frame (slow-mo active, scale 0.3, end board held).

QA state lines (after): l1c final blow fired (`finalBlows 1`, `slowMo.scale 0.3`, `holdingEnd true`);
castle hits / heart pops on all three; i45 boss arrival counted; no page errors; particle pool
dropped 0 during the 30 s busy-wave pressure window on all three islands.

## Still open / why
- The QA waves on these islands peak at ~30 foes; the 200+ foe case is now checked live with
  extra foes fed in (`qa/feelcrowd.mjs`, see "Crowd check"). A rerun on the real ch6 waves is
  still worth doing after the merge.
- Kill bounties "+N" still rise in place (no fly-to-counter per kill): a flying coin per kill
  would add per-kill motion in exactly the busy case the budget is trying to calm. The purse-sized
  payouts (wave bonus, early call) do fly to the counter since round 12 (see below).
- Damage-type colours on the numbers: the sim's `enemyHit` event carries no damage type (fire /
  frost / arcane / physical), and adding one is a sim event change outside this area. The numbers
  only tell "armour held" (grey) and "heavy" (gold) apart.
- World map / title / menu sheets still have no click sounds (round 8 gave the *battle* its UI
  ticks). The mixer lives in the lazy battle chunk and `tests/render/bundleSplit.test.ts` forbids
  the entry from reaching it; a tiny entry-side click synth would be boot/bundle work (sky6-perf's
  area), so it is left for after the merge.

## Cost in a busy late battle (round 6, measured)
`qa/perfBattle.mjs` against the Vite dev server (so the CPU profile keeps file names), i42 from
wave 5 at 3×, every plot built, next waves called early, `--quality=high`, 1280×800, 20 s sample,
CPU profile + allocation sampling (driver: dev server on port 4631, then perfBattle `--profile=400
--alloc=400`). Feel code = `src/render2d/fx/*`, `goldPops2d`, feel cues in `soundManager`.
- CPU self time: every feel function rounds to **0.0 %** of the sampled window (11 functions seen:
  `onKill`, `onHit`, `noteKill`, `resistedHit`, `textPops.update`, `goldPops.update`, …). The page
  is GPU-bound in SwiftShader (main thread ~80 % idle, 12.6 fps); script ≈ 11.7 ms/frame overall.
- Allocation: **0.06 KB/frame** for all feel code out of 7.9 KB/frame for the page (< 1 %); the
  biggest are a closure per (throttled) sound cue and the gold pop's `+N` string.
- A first run from wave 8 on the auto tier (SwiftShader → low): also 0.0 % CPU, 0.06 KB/frame.
- Canvas text: the remaining re-rasterising in battle is the damage numbers (~2.3 strings/frame, a
  new string per new value). sky6-perf already moved them to a painted digit atlas
  (`93788b49` on `hermes/sky6-perf`), so no second fix here.
`qa/perfBattle.mjs` got two small QA-only options for this: a fallback to any cached
`chromium_headless_shell-*` (the shared Playwright cache had lost the pinned build) and
`--graphics='{"moments":false}'` to seed Settings → Graphics fields for A/B runs.

## Crowd check: 30 / 120 / 220 foes alive, live (round 6)
`qa/feelcrowd.mjs` (dev server :4631): i42 with the autoplay defence, wave 3, then
`__p0.replay.probe` feeds the lanes so N foes stay alive (ordinary HP ×1.5, so the towers keep
killing); 200 frozen steps (20 sim s) per size, `--quality=high`, 1280×720.

| alive | kills | full / lite / trace | full share | load avg | particles spawned (dropped) | gold pops shown |
|---|---|---|---|---|---|---|
| 30  | 163 | 157 / 6 / 0     | 0.96 | 0.01 | 4928 (0)   | 163 (no merging) |
| 120 | 445 | 134 / 226 / 85  | 0.30 | 0.44 | 6666 (97)  | 119 (325 folded in) |
| 220 | 760 | 41 / 180 / 539  | 0.05 | 1.00 | 7434 (290) | 137 (624 folded in) |

4.7× the kills cost 1.5× the particles; the thinning that was only covered by the synthetic pure
test now shows in a real battle. The pool drops at 120/220 are the 360-slot cap refusing extra
tower-hit dust once it is full (no frame cost; the kill FX are already at "trace" there).

**Low tier (`--quality=low`, `crowd-i42-220-low.jpg`).** 220 alive: 756 kills → full 10 /
lite 64 / trace 682 (full share 0.01), live particles never above 62 (the low cap is 64), no gold
pops (off on low), no clinks. 40 alive: load avg 0.36, full share 0.13.

**Fix found by this check:** the budget read pool occupancy as `active / 360`, but the FX layer
caps live particles at 64 on low and 144 on med. On low a full pool read as ≤ 0.17, so with fewer
than 60 foes the load stayed exactly 0 while the pool was refusing particles. `FxLayer` now has a
`particleOccupancy` getter (live / this tier's cap, no allocation — the old path also built four
`stats()` snapshot objects per frame) and FeelFx feeds that to the budget.

**Gold pop merging (new, `src/render2d/fx/popMerge.ts`).** The crowd still exposed one flat
spot: kills on the same stretch of road stacked their "+4" pops into a "+4+4+4" smear
(`crowd-before-i42-220.jpg`), and the 14/s pop limit silently dropped most of them (760 kills →
at most 280 pops in 20 s). Now, from FX load 0.3, a bounty waits up to 0.22 sim s and joins any
open pop within 56 map px; the pop rises with the volley's sum ("+16", "+28", "+34",
`crowd-i42-220.jpg`). Calm play (load < 0.3) is unchanged — every pop goes out at once (the 30-foe
row). Fixed 8 buckets, no allocation, gold is never lost (drained when the island is won,
dropped on a new run); `__p0.state().feel.goldMerge` shows emitted / merged / open. Tests:
`tests/render/popMerge.test.ts` (5).

## Phone check (round 6, 915×412)
`qa/feelshots.mjs --size=915x412` on i33: the "Wave 13 cleared!" lettering sits under the top HUD
row and covers nothing (`phone-i33-clear.jpg`). The castle-hit "−1" was ~7 css px tall: phones
draw the map at about half size and the pop is sized in map px (`phone-i33-leak.jpg`). The heart
pops now keep at least 18 css px on screen (`minScreenScale` in `fx/textPops.ts`, from the FX
parent's world scale each frame; 1 on desktop, ~1.8 on this phone) — `phone-after-i33-leak.jpg`.
Test `tests/render/textPopsScale.test.ts`. The gold "+N" and damage numbers have the same
map-px sizing; they are left to their owner (sky6-perf rewrote both onto the digit atlas).

## Round 7 additions
- **"Last ones" marks** (`fx/stragglers.ts`, hook in `feelFx.ts`): once a wave has nothing left
  to send (`WaveSystem.state` `clearing` / `allSpawned`, read only) and at most 2 of its foes are
  still on the road for 1.4 sim s (the wave must have had ≥ 6 alive at once), a white ring sits on
  the ground under each, with a slow ping (one every 1.3 s, grows to 2.3×, fades). It follows the
  interpolated position `enemyLayer` draws (`feel.update(..., alpha)`), fades in/out in 0.25 s and
  goes the moment the road is empty. On the ground, not over the head: a first try with a chevron
  over the health bar collided with the damage numbers. Steady ring, no ping, with Reduced
  motion; works on every tier (4 pooled `Graphics`, drawn once, no allocation). Long 18–22-wave
  islands often end a wave on one slow tank or a lone flyer far down a lane — this finds it.
  QA `qa/feelstragglers.mjs` (i33, i45): marks show only with ≤ 2 foes after the wave marched out
  (0 frames early), and 0 once the road is empty; no page errors. Shots
  `after-i33-lastones.jpg`, `after-i45-lastones.jpg`. Tests `tests/render/stragglers.test.ts` (6).
- **Hit squash** (`fx/hitPulse.ts`, 3-line hook in `enemyLayer.ts`): a foe that takes a hit goes
  +7 % wide / −6 % tall and eases back over the sim's 0.12 s hit-flash window (k², 1/60 s ticks so
  it is smooth), on top of the existing warm tint. Bosses at half strength so a big figure under
  constant fire does not wobble; none with Reduced motion. Zero cost beyond two multiplies per foe.
  Tests `tests/render/hitPulse.test.ts` (4, incl. a check that the sim still sets 0.12).
- **Boss health bar** (`fx/bossBar.ts`, hook in `feelFx.ts` + one `feel.layoutTop(dock.info,
  dock.buttons, top)` line in `game2d.ts` resize): while a boss is on the road, its (translated)
  name and a wide red health bar sit at the top centre, centred between the info cards and the
  buttons (≤ 360 × `--ux` px, hidden if < 170 fits). A pale trail shows the last chunk of damage
  and slides down after 0.35 s (none with Reduced motion). Bosses are tracked by uid from
  `enemySpawned` (≤ 4; the pool is scanned only while one lives); the Eclipse Sovereign's split
  halves show under the Sovereign's name as a summed second bar. Under the HUD, `eventMode
  'none'` (taps go through), nothing created per frame. The over-head bar is ~34 px and lost in a
  crowd; the finales (i36, i45, i54) now read at a glance. QA `qa/feelbossbar.mjs`: bar shows
  only with a boss (0 early frames), fraction follows its health; shots `after-i36-bossbar.jpg`,
  `after-i45-bossbar.jpg`, phone `after-i45-bossbar-phone.jpg` (fits between the new-foe card and
  the buttons). Tests `tests/render/bossBar.test.ts` (4).
- **Low-lives heartbeat** (`fx/lowLivesCue.ts`, `playLowLives` in `soundManager.ts`): two slow
  "lub-dub" beats (sine 62→44 Hz / 54→40 Hz) the frame lives drop *into* the low band — the same
  `livesLow` rule (≤ 25 % of the start or ≤ 3) as the red edge pulse, so sound and picture agree.
  Not for a run that starts low, not again while lives stay low, again only after leaving the
  band; 8 s throttle. Tests `tests/render/lowLivesCue.test.ts` (3).
- Merge re-check (round 7, `.tune/mergecheck.py` = `git merge-file` on blobs): `enemyLayer.ts`,
  `game2d.ts`, `battle2d.ts`, `en.ts`, `tr.ts`, `soundManager.ts` × perf / simperf / foes / tower
  → 0 conflicts.

## Round 8 additions — sounds that were missing
A pass over every sim event against `SoundManager.bindEvents` / `bindAudio2D` showed that the
hero, the soldiers' deaths, ward-soaked blows, the player's orders and every battle UI button made
no sound at all. All procedural (oscillator + filtered noise), throttled, through the existing SFX
volume / mute / background suspend, and panned at the event like the other 2D cues.
- **Hero** (`bindAudio2D`, `fx/heroCue.ts`): melee blow = low thwack (110 ms throttle), ranged
  shot = string twang (120 ms), crit adds a bright ting (200 ms); a cleave's second hit is the same
  swing (no extra sound). Skill cast = airy whoosh under a rising call (slot 2 a fourth higher).
  Fall = thud + falling minor third; respawn = quick rising major arpeggio. **One "in danger"
  warning** (two low pulses) on the hit that takes the hero below 30 % — not again while low;
  re-armed only once the hero was above 60 % before a blow (regen emits no event, so the pre-hit
  health `hp + damage` is used) or respawns. Tests `tests/render/heroCue.test.ts` (5).
- **Soldier falls** (dropping grunt + soft thud, 220 ms), **ward / shield soaked a blow** (dull
  glassy "tunk", quieter than the armour clink, 250 ms so shielded waves do not drone), **move orders**: the hero's move
  (`heroMoved` is only emitted by the player's command) and the rally flag (only when the `rally`
  command succeeds; `rallyMoved` also fires on build, so it is not used) get a two-note
  acknowledgement.
- **Battle UI ticks** (`fx/uiTicks.ts`, 6 lines in `game2d.ts`): pause / resume (falling / rising
  blip), speed (one blip per step, 1× = 1 … 3× = 3), build / tower ring opened or the hero selected (soft wooden tick).
  Pause and speed change from HUD buttons, keys, the pad cursor and menus, so the *state* is
  watched once per frame instead of hooking every source — one tick per frame at most, none on a
  run's first frame, none while the end board shows or the tab is hidden. Tests
  `tests/render/uiTicks.test.ts` (4). Live QA `qa/feeluiticks.mjs` (dev server :4631, i01, real
  HUD taps through `__p0.hero.tap`): first frames 0, speed +1, speed +1, pause +1, resume +1, ring
  open +1, idle 0 — ok, no page errors. `state().uiTicks` counts them.
- **Refused ring tap** (too dear / banned): tapping such a token used to do nothing at all after
  its preview. Now the token shakes its head (three damped sideways swings over 0.32 s, peak
  ~13 % of the token radius; none with Reduced motion — `denyWiggle` in `fx/uiTicks.ts`, 8 lines in
  `buildRing.ts`) and a short double low buzz plays; the first tap's preview gets a light tick.
  `BuildRing.selects` / `.denied` are plain counters the per-frame watcher reads (no callbacks into
  the ring). QA `qa/feeluiticks.mjs` with 0 gold: preview +1, refusal counted (7 ticks total, as
  expected); still `after-ring-denied.jpg`.
- **Refused DOM presses + cooldown ready**: the ability bar, hero skills, item belt and hero
  portrait already had a visual "nope" shake and a "ready-pop", both silent. Each site now bumps a
  counter (`fx/uiCue.ts`, import-free, one line per site); the same per-frame watcher sums the
  refusals with the ring's (→ the same buzz) and plays a soft high bell (400 ms throttle) when an
  ability / skill comes off cooldown — in a busy wave you now hear the Meteor is back. QA
  `qa/feeluiticks.mjs`: pause (+1), ability pressed while paused (+1, refused) — ok.
- **Leak-free streak** (`fx/cleanStreak.ts`, hook in `feelFx.ts`): with 18–22-wave islands the
  "Wave N cleared!" lettering repeats a lot; from the 3rd wave in a row with no foe reaching the
  keep, a smaller green second line counts it ("3 waves in a row without a leak" / "Üst üste 3
  dalga, hiç kaçak yok") and the clear bells get a third, higher note. Any leak since the last
  clear breaks it at the next clear (early-called waves overlap, so a leak is not pinned to one
  wave). One extra pooled `Text`, rides the stinger's fade; font ≥ 15 px on phones. QA
  `qa/feelstreak.mjs` (i01 autoplay, frame-stepped): line shows at streak 3, never missing at
  ≥ 3 — EN 1280×720 and TR 915×412 ok; stills `after-i01-cleanstreak-en.jpg`, `-tr.jpg`.
  Tests `tests/render/cleanStreak.test.ts` (2).
- **End-board bells** (`fx/endChimes.ts`, 2 counters in `endPanel.ts`, 7 lines in `game2d.ts`):
  the 2D victory board's stars stamped in silently (the old 3D board had `playStarChime`). Each
  star now rings the existing rising star bell as it lands (one per frame; stars that land in the
  same frame are spread over the next frames), and the hero's XP bar bursting into a new level
  plays a short bright run (`playHeroLevelUp`). Tests `tests/render/endChimes.test.ts` (4). QA
  `qa/feeluiticks.mjs`: forced win → 3 stars, 3 bells, no UI ticks under the board.
- **Tier-IV branch gong**: buying a branch played the same chime as tier III; the existing
  `specFlourish` (only the branch itself, not a later ability buy) now also plays a low gong swell
  with a late shimmer (`playSpecUnlock`, 800 ms throttle) — the "tier-IV unlock moment".
- Merge re-check incl. `audio2d.ts`, `buildRing.ts`, `heroHud2d.ts`, `abilityBar2d.ts`, `endPanel.ts`,
  `itemBelt2d.ts`: 16 file × branch merges, 0 conflicts.

## Round 12 addition — bonus coins fly to the counter
- **Coin flight** (`fx/coinFlight.ts`, owned by `FeelFx`; 2 small methods in `hud.ts`
  (`goldScreenInto`, `tapGold`), the deps + one `addChildAt` in `game2d.ts`, and the early-call
  handler there now calls `feel.payFromHorn`): when a wave bonus or an early-call bonus is paid,
  3–7 coins (by the amount; ≤ 3 on Low) hop out of the horn, fan out to alternate sides and arc
  into the gold counter on the HUD plaque, 0.62 s each, 70 ms apart. Each landing bumps the
  counter (same warm bump as an earn) and ticks a note that climbs a major scale with the coin's
  place in the flight (`playCoinLand`, 35 ms throttle), so a payout "counts up". The "+N" at the
  horn stays. At most one payout per wave, so busy waves pay nothing extra; a 12-sprite pool made
  up front, the target is re-read into a held object while coins fly (no allocation per frame).
  Coins wait in the air while paused. Reduced motion: no flight (the old in-world coin shows).
- Tests `tests/render/coinFlight.test.ts` (6: counts by amount / tier, arc ends + clamp, fan sides,
  ordered landings, pause + pool cap, clear without landings); `tests/audio/feelCues.test.ts` +
  `playCoinLand` safe before unlock.
- Fast gate after this (3aea2fd2): tsc 0, lint 0, vitest 212 files / 2542 passed (+2 expected
  fail), build ok. Sims unaffected (no `scripts/sim*` imports hud / game2d / soundManager / fx).
- QA `qa/feelcoins.mjs` (i01 autoplay, frame-stepped): wave 1 clear → 4 coins, all 4 land; at the
  wave 2 clear an early call through the command layer pays and sends its own 3 (7 in the air);
  reduced motion → 0 flights. Stills `after-i01-coins-midflight.jpg`, `-landing.jpg`, `-earlycall.jpg`.

## Round 13 additions — status marks on foes (stunned, burning)
Survey gap: Bran's Shield Bash (1.5 s cone stun, his first skill) and the chain-lightning stun left
foes simply standing still, and Mira's Kindling / Fire Ring burns showed only small tick numbers.
In a crowd, neither read. Frost Lantern freezes already tint icy blue; hunter's marks already have
a reticle. Both new marks are render-only and read sim state the render already sees (`stunTimer`,
`frozenTimer`, and the hero system's public `getEnemyBurnRemaining`), so no sim, hash or replay
change.
- **Dizzy stars** (`fx/stunStars.ts`): three small gold stars (dark round-joined rim, reads on sand
  and snow) circle the crown of a stunned, unfrozen foe while the stun lasts and fade over its last
  0.25 s. Flat ring seen from above; the stars behind the head draw 80 % size / 75 % alpha. They
  sit on the painted crown: a new `artHeight(type, flying)` dep in `game2d.ts` returns the height
  enemyLayer draws the type at (cached per type in `FeelFx`), so `enemyLayer.ts` (heavily edited by
  sky6-perf) is untouched. Reduced motion: the stars stand still (it is state, not juice).
- **Flame tongues** (`fx/burnFlames.ts`): two orange/yellow tongues lick from the hips up the body of
  a burning foe, uneven flicker, shrinking over the last 0.3 s. No flicker with reduced motion. The
  burn lookups are skipped without a hero on the field.
- **Budget:** one pool scan per frame for both (a numeric check per foe), at most 24 / 16 / 6 marked
  foes per kind on High / Medium / Low; one shared `GraphicsContext` per shape, 72 + 48 Graphics
  made up front; no allocation per frame. Nothing in bench / endless scenes.
- Tests `tests/render/stunStars.test.ts` (4: who wears stars, fade, orbit ring + calm, tier cap +
  hide unused) and `tests/render/burnFlames.test.ts` (3: strength fade, flicker band + calm, tier cap
  + shrinking tongues).
- QA `qa/feelstun.mjs` (frame-stepped autoplay; QA-only hp floor through the tick probe so the
  marked foes live until the still): `--mode=stun` Bran walks up and bashes → stars on 1–2 foes,
  0 stars 2.5 s later (i12 high + low, i20 high + reduced motion); `--mode=burn` Mira's hits set foes
  alight → flames, 0 flames 2.5 s after she falls (i20 high, i20 low + reduced motion, i12 high).
  Stills `after-stun-i20.jpg`, `after-burn-i20.jpg` (cropped).
- Fast gate after both (b98d9593): tsc 0, lint 0, vitest 214 files / 2549 passed (+2 expected fail),
  build ok. Merge check vs the sibling heads: still only the known `damageNumbers2d.ts` × perf
  conflict; sky6-simperf's `heroSystem.ts` keeps `getEnemyBurnRemaining`.

## Round 14 addition — the keep smoulders as lives fall
Survey gap: losing lives showed only on the HUD (the number, the red edge pulse, the heartbeat) —
the castle on the map looked the same at 20 lives and at 2. Now the keep itself tells the story:
- **Stages** (`fx/castleSmoke.ts`, pure): none while the castle is whole or above half its lives;
  **hurt** (≤ half the start) = a thin grey wisp from the roof; **burning** (the low band, the same
  `livesLow` rule as the red edge pulse) = dark smoke from the roof, a second plume from the tower
  and a few embers floating up. Never before a foe got in (a 1-life run starts whole). A life back
  above the band stops the plume.
- **Where:** vents follow the painted gatehouse (`goalGate.front.rect` + facing: the roof sits on
  the side away from the road's mouth; checked on W / E / S castles), or hang above the goal point
  on maps without a front sprite.
- **Look** (`fx/smokePlume.ts`): its own fixed pool of soft blobs (one shared `GraphicsContext`,
  22 / 16 / 9 puffs + 6 embers on High / Medium / Low), fade in → hold → thin out, the soot lifting
  to a pale grey as it rises (dark smoke alone vanished over the dark ch5 ground; the generic FX
  puff was too faint and got dropped when a busy battle filled the shared 360-slot pool — the first
  try used it). A light breeze leans every plume the same way. Emission and ageing run on sim time
  (paused = still; same body at 2× / 3×).
- **Tier / settings:** Low keeps a thinner plume (it is information) without embers; Reduced motion
  slows the rise and drops the embers. Nothing in bench / endless debug scenes.
- **Cost:** 28 Graphics made up front, ≤ 3.6 puffs/s at most, no allocation per frame or per puff.
- Tests `tests/render/castleSmoke.test.ts` (6: stage rule, vents per facing + fallback, rates per
  stage, pause / long frame, low tier + reduced motion, stop + reset) and
  `tests/render/smokePlume.test.ts` (5: alpha curve, colour mix, fixed pool reuse, rise / lift /
  expiry / pause, low cap + clear).
- QA `qa/feelsmoke.mjs` (real-time play, lives pinned into the band; asserts stage, puffs, embers
  only where wanted, and no new puffs once lives are back): i01 hurt, i33 burning (snow), i45
  burning (busy autoplay battle) + Low tier, i22 burning + reduced motion — all ok. Stills
  `after-smoke1-i01.jpg`, `after-smoke2-i33-calm-field.jpg`, `after-smoke2-i45.jpg`,
  `after-smoke2-i22-calm.jpg`.

## Round 14 addition — gate under threat
Survey gap: a leak was felt only after the lives were gone (ring, "−N", thud, edge flash). Nothing
said "a foe is about to get in" while there was still a beat to send the hero or fire an ability.
- **Rule** (`fx/gateThreat.ts`, pure `GateWatch`): a foe counts as *at the gate* when its road left
  (`getPath(flying, lane).totalLength − dist`) is under `GATE_NEAR` = 4 world units (~2 s at a
  common pace; flyers on their flight path too). Intensity eases up in ~0.15 s (one foe 0.7, a
  crowd up to 1) and fades in ~0.4 s once nobody is near.
- **Look:** one flat red ellipse ring (the castle-hit hue: red on the ground = the keep; gold =
  elite, white = last ones are taken) on the road just outside the arch (`gateMouth`, along the
  gate's facing), pulsing at 1.6 Hz. Reduced motion: a steady ring.
- **Sound:** `SoundManager.playGateAlarm` — two quick watch-bell taps, only when a threat starts
  after 8 sim seconds with nobody at the gate (plus a 6 s cue throttle), so a losing wave does not
  ring constantly.
- **Cost:** one Graphics made up front; one subtraction + compare per foe per frame (a 220-foe
  crowd = 220 compares). Nothing in bench / endless debug scenes.
- Tests `tests/render/gateThreat.test.ts` (7: target, ease + pulse + fade, bell rule incl. quiet
  window, pause / inactive, calm, mouth spot per facing, pooled ring) + the cue in
  `tests/audio/feelCues.test.ts`.
- QA `qa/feelgate.mjs` (no towers, wave 1 called, lives pinned): ring off before the wave, on with
  one bell when the first foe nears the keep, off again after — i01 (W gate) and i45 (E gate,
  reduced motion), i33 on a 915×412 phone at the Low tier. Stills `after-gate-i01.jpg`,
  `after-gate-i45-calm.jpg`, `after-gate-i33-low.jpg` (phone).

## Round 15 addition — wave-rhythm call-outs
Owner goal 4 says every wave feels the same. The data side is `codex/waves`; the feel side was that
only boss and final waves got a centre call-out, so the waves between had no beats at all.
- **Rule** (`fx/waveRhythm.ts`, pure; plan computed once per island's wave list):
  - `air` — flyers ≥ half of the wave (and ≥ 6), after two waves that were not: "Flyers overhead! /
    Turn your towers to the sky" (blue glow). The one actionable beat.
  - `horde` — the biggest wave yet by 1.5× (≥ 24 foes, from wave 4): "A horde approaches! / The
    biggest wave yet" (orange glow).
  - `half` — the halfway wave of a 12+ wave island: "Halfway there! / N waves left to hold"
    (N counts the wave that is starting).
  - One per wave (air > horde > half). Never on wave 1, the final wave, boss waves (those keep their
    own call-outs), Endless waves or the wave right after a boss wave, and rhythm beats are at least
    `RHYTHM_GAP` = 3 waves apart. That spacing holds on any wave data, so the longer ch6 / retuned
    waves cannot turn it into spam.
- On today's campaign: 49 beats on 46 islands (8 air, 15 horde, 26 halfway); e.g. i01 → wave 7 sky
  wave, i25 → wave 7 halfway. ch1–ch3 mostly get horde/air beats, ch4–ch5 (12–16 waves) halfway.
- **Look:** the existing call-out lettering (`waveBanner2d.ts`, same 2.6 s animation and the calm
  fade with reduced motion), head ~25 % smaller than boss / final. No sound of its own: the wave
  start triad already plays.
- **Overlap fix (helps boss / final too):** when the next wave is called early, the "Wave N
  cleared" stinger (and streak line) was still up under the call-out. Any call-out now calls
  `FeelFx.yieldStinger()`, which jumps the stinger into its fade (~0.35 s left).
- Not gated by Settings → Battle moments: like the boss / final call-outs it is information, not
  motion.
- Tests `tests/render/waveRhythm.test.ts` (8: counts, air / horde / half rules, never first / final
  / boss, quiet after a boss, spacing on a 22-wave all-sky island, the shipped campaign, banner
  priority + EN / TR lines). QA `qa/feelrhythm.mjs --island=… --expect=wave:word,…` (frame-stepped
  autoplay, one live frame per chunk so the HUD watcher runs; also asserts the stinger is gone
  450 ms after the call-out): i01 EN → `7:Flyers, 10:Final`, i25 TR → `7:yarısı, 12:Son`, both ok.
  Stills `after-i01-rhythm-air-en.jpg`, `after-i25-rhythm-half-tr.jpg`.

## Round 17 addition — boss footfalls
A boss arrived with a shock ring and a rumble, then walked the road as lightly as a grunt.
- **What:** each footfall of a ground boss kicks pale dust (`0xc9b596`, reads on grass, sand and
  snow) out from the landing foot, left / right alternating; every second footfall lands with a soft
  low thud (`SoundManager.playBossStep`: 66→42 Hz sine 0.18 s + a short low noise, panned to the
  boss, at most one per 420 ms however many bosses walk).
- **Paced by road walked** (`fx/bossSteps.ts`, pure): one step per `0.35 + 0.35 × radius` road units,
  so a boss held by soldiers, stunned, frozen or paused takes no steps and a fast one steps faster; a
  jump along the road (> 2.5 units in a frame) re-syncs without a step; at most one step per frame
  (3× speed never stamps twice). Measured live: Tempest Colossus 0.67 s/step, Eclipse Sovereign
  0.89 s/step (slowed by the defence), 0 steps while frozen.
- **Who:** ground bosses on foot. Not flyers, not burrowed, and not the bosses that leave a trail of
  their own (Glacier Warden's ice flakes; the ch6 Dune Wyrm and its coils plough a sand furrow on the
  foes branch — listed by string so it holds before ch6 merges).
- **Budget:** rides the boss bar's existing scan (≤ 4 tracked uids, fixed typed-array slots, no
  allocation). Dust per step: 2 puffs; 1 still puff with reduced motion or FX load ≥ 0.7; none on
  low tier (the thud stays: it is sound, not motion).
- Tests `tests/render/bossSteps.test.ts` (8: pace + alternating feet, step time for the shipped
  bosses' radius / speed, no steps standing still, re-sync on first sight / jumps, one step per long
  frame, slot reuse, who walks, puffs per tier) + the cue in `tests/audio/feelCues.test.ts`. QA
  `qa/feelsteps.mjs` (frame-stepped autoplay to the boss wave, counts sim ticks via `replay.probe`):
  i24 + i45 ok. Stills `after-i24-steps.jpg`, `after-i45-steps.jpg`.

## Round 17 addition — "3, 2, 1" countdown ticks
Between waves the horn's ring runs down and its seconds pulse red over the last three, but the count
was silent: for anyone not watching that corner the next wave still came out of nowhere.
- The last three seconds now tick softly (`SoundManager.playCountdownTick`: a 784 Hz wooden
  triangle tick with a faint octave, the "1" at 1046 Hz), straight into the wave-start horn triad.
- Rules (`fx/countdownTicks.ts`, pure, watched once per frame in game2d's HUD sync): only a
  countdown at least 4 s long (the 12 s between-waves count; auto-wave's 0.75 s gaps stay silent),
  each number must follow the one before it (a reload or a call-early never ticks out of turn),
  silent while paused and on the endless bench. 250 ms cue throttle.
- No visual change (the red pulse is already there); sound only, so not gated by Battle moments.
- Tests `tests/render/countdownTicks.test.ts` (5: 3-2-1 at 60 / 30 / 10 / 3.3 fps, every countdown,
  short gaps silent, mid-count join + call-early, not live + reset). QA `qa/feelcount.mjs` (i01
  autoplay with auto-wave forced off through `replay.probe`): 3 ticks in each of three 12 s
  countdowns, none while frozen; with auto-wave on (0.7 s gaps) 0 ticks.

## Merge notes (checked against the sibling branches, round 6)
Per-file 3-way merges (`git merge-file` on blobs; no refs touched) of this branch with
`hermes/sky6-perf`, `-foes`, `-tower`, `-simperf` as they stood at ~07:45 UTC:
- **One conflict:** `src/render2d/damageNumbers2d.ts` with sky6-perf (they replaced `Text` with the
  digit atlas; I added the grey "armour held" tint). The resolved file is
  `docs/sky6/merge/damageNumbers2d.feel+perf.ts.txt` — perf's atlas version plus my
  `resisted`/`resistedSeq` bookkeeping, `spawn(..., armor)` and a `RESISTED_TINT 0xa3b6ca` /
  size 16 branch in `update`. Copy it over the conflicted file.
- Everything else merges clean: `battle2d.ts`, `game2d.ts`, `fxLayer.ts` (perf, tower, foes), `soundManager.ts`,
  `en.ts`, `tr.ts` (foes, tower). simperf shares no files.
- Simulated merged trees (my side + theirs + the resolution above): `tsc --noEmit` exit 0 for all
  three; feel+perf: feelPure, feelCues, perfAtlas, ui6, settingsMigration, pcControls, n2Ui —
  7 files / 95 tests pass; feel+foes and feel+tower: feelPure + feelCues (21 tests) and
  `tests/i18n` + `tests/audio` (6 files / 51 tests) pass each.

### Five-way trial merge with the current heads (round 9, ~09:30 UTC)
The round-6 check above used my round-1 head; sky6-foes' own five-way merge used `026dd323` too.
Re-done with everything this branch has now: base `7154008b` + feel `e8ce0dff` + tower `bd1381cf`
+ perf `e9414a8c` + foes `044b9317` + simperf `b98a8ba5`, merged file by file (`git merge-file`
on blobs into `/tmp`, no refs touched; 258 files). Known resolutions applied: my
`damageNumbers2d.feel+perf.ts.txt` (still current — perf last touched that file at 03:39, the
resolution is from 07:48) and sky6-foes' `simperf-resolved-{enemySystem,entities}.ts.txt`, with
tower's `entities.ts` lines merged on top. **No other conflict.** On the merged tree:
`tsc --noEmit` ok · `npm run lint` ok · `vitest run --maxWorkers=2` **220 files, 2650 passed |
2 expected fail** · `vite build` ok.

Read against the merged code (no change needed):
- simperf's `applyDamageFast`/`applyDamageCore` still emit `enemyHit` / `enemyKilled` with fresh
  payloads whenever a listener exists, so the clink, grey numbers, hit squash and kill budget keep
  working.
- Sun Lens beam pulses (2.55/s, armour pierce 4–6) only clink / show grey numbers while the beam is
  cool on heavy armour and stop as the ramp builds, so the player can hear the beam heating up. The
  clink stays capped at 6/s (high tier).
- Mirage doubles leave the pool through `mirageFade`, not `enemyKilled`: no coin / "+0" pop.
  Wyrm coils are `partOf` but not `isBoss`: no arrival ring per coil, not in the boss bar.

**Chapter-six boss with the feel layer, live** (`qa/feelwyrm.mjs`, Vite dev server of the merged
tree on :4631, i45 at 1280×720, one Dune Wyrm spawned on the road through `replay.probe`):
arrival ring + rumble **once** (+1 `bossArrivals`, not per coil), boss bar shows "Dune Wyrm" and
tracks **1** uid with 3 coils out, the bar follows the head's own health (largest gap 0.0004),
the boss-down beat plays when the head falls, the bar fades out after. No page errors.

![wyrm arrives](shots/sky6-feel/ch6-wyrm-arrive.jpg)
![wyrm bar](shots/sky6-feel/ch6-wyrm-bar.jpg)

(The second still also shows the white "last ones" ring under the head — sized by the sim radius,
1.0, like the Eclipse Sovereign's 0.95; it looks wide only because the wyrm art is still the
tinted placeholder.)

Settings QA (`qa/feelsettings.mjs`, EN/TR desktop 1280×720 + TR phone 915×412): both rows present,
fit their row, Gentle default, Strong + moments-off persist, Reduced motion dims both — all ok, no
page errors. Shots `settings-en-1280x720.jpg`, `settings-tr-1280x720.jpg`, `settings-tr-915x412.jpg`.

## Latest gate (round 17, ~11:35 UTC, at `06d7e5c4`, all exit 0)
tsc ok · lint ok · vitest 220 files / 2588 passed | 2 expected fail · sim:balance PASSED (62 levels)
· sim:difficulty all PASS · sim:items all PASS · sim:heroes ok · build ok. No balance numbers
changed (render / audio only).

Round 15 (~11:20 UTC, at `3276cf71`): same, vitest 218 files / 2575 passed.

## Gate (2026-12-03 ~07:30 UTC, commit after `06adcd5d`, all exit 0)
- `npx tsc --noEmit` ok · `npm run lint` ok
- `npx vitest run --maxWorkers=2`: 200 files, 2488 passed | 2 expected fail
- `npm run sim:balance`: Balance check PASSED: Greedy & Weak targets met across 62 level(s)
- `npm run sim:difficulty`: all PASS (Normal clears 46/46, …)
- `npm run sim:items -- --workers=2`: all 6 PASS
- `npm run sim:heroes`: ok
- `npm run build`: built
- Re-run after the round-5 extras (grey numbers, final horn; ~08:00 UTC): tsc ok, lint ok, vitest
  201 files / 2491 passed | 2 expected fail, build ok. The sims do not import the changed render /
  audio files (`grep` of `scripts/`), so the sim results above stand.
- Full re-run after round 6 (gold merging, occupancy fix, phone heart pops; ~08:20 UTC, commit
  after `db47d4f9`), all exit 0: tsc ok · lint ok · vitest 203 files / 2499 passed | 2 expected
  fail · sim:balance PASSED (62 levels) · sim:difficulty all PASS (Normal 46/46) · sim:items all 6
  PASS · sim:heroes ok · build ok.
- Round 7 (last-ones ring, hit squash, boss bar; commit after `6ad65f2f`, ~08:40 UTC): tsc ok ·
  lint ok · vitest 206 files / 2514 passed | 2 expected fail · build ok. After the heartbeat cue
  (`08fa62bc`): vitest 207 files / 2517 passed | 2 expected fail, lint ok. Render-only changes; the
  balance sims (`scripts/sim*`) import no render code, so the round-6 sim results stand.
- Round 8 (hero / soldier / order sounds, UI ticks, refused-press buzz + token wiggle, ready bell,
  clean streak; commit after `2f7548dc`, ~09:00 UTC): tsc ok · lint ok · vitest 210 files / 2531
  passed | 2 expected fail · build ok. Render / audio / UI-only; no `scripts/sim*` imports any
  touched file, so the round-6 sim results stand.
- Round 8 close (after `cb515989`: end-board bells, tier-IV gong, hero-select tick): tsc ok · lint
  ok · vitest 211 files / 2536 passed | 2 expected fail · build ok.
- **Round 14 full gate** (after `0bc4775e`: castle smoke, gate under threat; ~10:30 UTC), all exit 0:
  tsc ok · lint ok · vitest 217 files / 2567 passed | 2 expected fail · sim:balance PASSED (62
  levels) · sim:difficulty all PASS · sim:items all PASS · sim:heroes ok · build ok
  (`.tune/gate_full.py`, one sky-heavy job).
