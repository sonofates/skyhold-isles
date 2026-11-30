# Skyhold Isles — logic and code audit (2026-11-29, branch `hermes/sky-audit-logic`, base `art-2d`)

I made no changes to game code, data, art or existing tests. Every confirmed finding has a repro:

- **`tests/audit/*.test.ts`** use `it.fails(...)`. Each test body asserts the *correct* behaviour, so the suite stays green while the bug exists and the test turns red once the bug is fixed. When you fix one, change `it.fails` to `it`.
- **`scripts/audit/*.ts`** are probes. Run them with `node --import tsx scripts/audit/<name>.ts`. They exit 1 while the bug is present.

The two DOM repros need `npm install --no-save happy-dom`. They skip without it, like the existing `*.dom.test.ts` files.

The work was split across four passes: the sim core, platform/save/IAP, progression/rewards, and data/i18n/displayed numbers. All of it was done from code reading, unit repros and the headless sims. No browser was used.

## Baseline gate (before the audit files; still green after)

| Step | Result |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (audit files included) |
| `npx vitest run --maxWorkers=3` | 163 files / 2287 tests passed (base) |
| `npm run sim:balance` | PASSED, 62 levels |
| `npm run sim:difficulty` | exit 0 |
| `npm run sim:items -- --workers=2` | exit 0 |
| `npm run sim:heroes` | exit 0 |
| `npx vitest run tests/audit` | 9 files, 5 passed + 19 expected-fail |

## Findings (most severe first)

| # | Sev. | Area | Where | What goes wrong | Repro | Suggested fix | Status |
|---|---|---|---|---|---|---|---|
| 1 | **major** | Save / Steam Cloud | `src/render2d/ui/titleScreen.ts:262-279` (menu), `:238-244` (Play → reset); hydration starts in `src/render2d/ui/progress2d.ts:485-494` | On a fresh PC or reinstall, the first `loadProgress2D()` call on the title path is the menu build itself. That call only *starts* the async Steam Cloud pull, and nothing rebuilds the menu when the pull lands (the Market is the only subscriber to `onProgress2DCloudHydrated`). The player sees "Play", not "Continue". Pressing Play re-reads the now-hydrated save and asks "Start over?". Answering Yes runs `resetProgress2D`, which also writes the empty save to Steam Cloud. The local reset backup has no restore option in the UI. | `tests/audit/platform-title-cloud-hydration.dom.test.ts` | Subscribe `buildMenu` to `onProgress2DCloudHydrated`. Never ask "Start over?" from a menu that was built as "Play". | Fixed (04326e92): the title rebuilds on hydration; Play on a "Play" menu continues the save. |
| 2 | minor | Economy (sim) | `src/sim/world.ts:995-1005` (scaling happens only for queue spawns); hard-coded rewards in `src/sim/enemySystem.ts:259` (raiders 2), `:287` (split runners 1), `:826` (Tempest mites 1), `:953` (Glacier beetles 3), `:1167` (Sovereign hounds 2), `:1413` (Dreadnought escorts 2) | `killGoldMul` (Hard ×1.3, Bounty Charter +2/+4 %, Thin Purse ×0.85), endless Lean Pickings and the endless reward decay apply only to units the wave queue spawns. Units spawned mid-wave always pay their fixed bounty. Example: on Hard, a Cloud Hauler pays ×1.3 but its raiders pay 2 instead of 3. Thin Purse and the endless decay don't reduce child bounties either. | `tests/audit/sim-midwave-gold.test.ts`, `scripts/audit/probeMidwaveGold.ts` | Apply `getRewardMultiplier() × mods.killGoldMul × fx.killGoldMul` in `initEnemyAt`, or route mid-wave spawns through one reward helper. Re-run `sim:balance` / `sim:difficulty` afterwards. | Fixed (a1839985): one reward helper for queue spawns and every mid-wave child. Balance re-tuned (below). |
| 3 | minor | Status effects (sim) | `src/sim/enemySystem.ts:632-634` (burrow), `:663-665` (blink) | The Blinker teleport and the Burrower dive check only `frozenTimer` (Frost Lantern), not `stunTimer`. A foe stunned by Bran's Shield Bash (`heroSystem.ts:991`) stops walking but keeps its ability clock. A stunned Blinker still jumps 4.5 units. A stunned Burrower dives, becomes immune, and the dive ends the stun's usefulness. Hexer, Reedpiper and Veilcaster all hold or are interrupted while stunned. | `tests/audit/sim-stun-abilities.test.ts`, `scripts/audit/probeStunAbilities.ts` | Skip `updateBurrow` / `updateBlink` while `stunTimer > 0`. Decide the same rule for healer / warden pulses (see unconfirmed U1). | Fixed, as a defer (hermes/sky-fix-logic3): while stunned the jump / dive cannot fire; the charge waits and fires when the stun ends. |
| 4 | minor | Combat timing (sim) | `src/sim/combatSystem.ts:252-253` | The reload is set with `cooldownTimer = 1 / fireRate`, which drops the rest of the tick that emptied it. Each shot interval is rounded *up* to whole 60 Hz ticks. Repeated float subtraction also leaves a ~1e-16 remainder on exact multiples, so a 0.5/s mortar reloads in 121 ticks, not 120. Measured over 60 s, every attacking tower tier fires 0.5–3.5 % below its tooltip rate. The loss grows with Overcharge / Beacon (up to ~10 % at 5 shots/s ×1.5), and the Workshop +1/+2 % ranks act non-linearly. The effect is deterministic, so there is no desync, and the balance tables were tuned with it in place. | `tests/audit/sim-firerate-quantization.test.ts`, `scripts/audit/probeFireRate.ts` (prints every tier) | `cooldownTimer += 1 / fireRate` (carry the remainder) plus an epsilon on the `<= 0` test. Re-tune after, because the balance sims will shift. | **Quantized reload kept in the sim on purpose** (carry reverted in hermes/sky-fix-logic3, see "Fix round 2"). The UI now shows the real shots per second (`effectiveFireRate`). Repro stays `it.fails`. |
| 5 | minor | Progression / hero XP | `src/sim/world.ts:1022-1023` (and `debugForceWin` `:697-698`) → `heroSystem.ts:399` | The sim pays the victory XP with uncapped stars. An Easy win (capped to 1★ in the save, on the board and in crystals) still pays the 3★ hero bonus: 75 XP instead of 45. That makes Easy the best place to farm XP. | `tests/audit/progression-meta.test.ts` ("Easy win hero XP") | Pass `starsAwarded(stars, difficulty)` to `onVictory`, or cap the victory part in the 2D record. | Fixed (a1839985): victory XP uses `starsAwarded`; the QA-bot XP invariant follows (hermes/sky-fix-logic3). |
| 6 | minor | Endless records | `src/render2d/battle2d.ts:501` (`recordEndlessQuit`); same in 3D `src/platform/gameSession.ts:490` | Leaving Endless during the build pause records `currentWaveOneBased`, which is the wave just *cleared*. The record is meant to be the wave the run fell on (`endlessWavesCleared` subtracts 1). So a quit at the pause loses one wave, and with it, for example, the Bronze medal the briefing promised. | `tests/audit/progression-meta.test.ts` ("Endless left between waves") | When the state is `betweenWaves`, record `currentWaveOneBased + 1`. | Fixed (a1839985): `waveReachedOneBased` in 2D and 3D. |
| 7 | minor | Daily Squall | `src/render2d/ui/modes2d.ts:118` → `src/data/daily.ts:74` | Today's Daily island is hashed over the *current* list of cleared islands. Clearing one more island moves today's Daily to another island. That gives a free re-roll, and an already-open Daily link plays as a plain run. No reward is paid twice (`lastDay` guards that). This could be a design call. | `tests/audit/progression-meta.test.ts` ("Daily Squall island…") | Seed the pick from something stable for the day, for example hash the full playable list and walk to the nearest cleared island. | Fixed (04326e92): the Daily island is pinned per UTC day. |
| 8 | minor | Save code / market | `src/render2d/ui/progress2d.ts:1543-1572` (`resetProgress2D`), `src/platform/marketWriter.ts:2-16`, merge `src/game/market.ts:83-93` | Reset progress wipes the market counters but keeps the installation's market-writer id. The merge takes the max per writer id, so importing a pre-reset save code compares two unrelated histories under one id. In the repro the wallet drops from 328 to 38 crystals, and spent items can come back. This breaks the save-code promise "a load can never lose progress" (`saveCode.ts:41`). | `tests/audit/platform-market-writer-reset.test.ts` | Remove `skyhold_isles_market_writer` on reset (2D and 3D) so a fresh id is generated. | Fixed (04326e92): reset drops the market-writer id (2D + 3D). |
| 9 | minor (dormant: `MOBILE_STORE_LIVE` false) | IAP | `src/platform/iap.ts:671-678` | `products()` fetches CustomerInfo every time the store opens but uses it only to deliver crystal packs. A `full_unlock` is persisted only by `purchase()` (`:753`) and `restore()` (`:793`). If the app was killed after the charge, an Android pending payment cleared later, or the unlock was bought on another device, the islands stay locked until the player taps Restore. | `tests/audit/platform-iap-entitlement-sync.test.ts` | Call `persistEntitlements(extractEntitlementsFromCustomerInfo(info))` in `products()` and once when the store is created. | Fixed (04326e92): CustomerInfo synced at store creation, `products()` and `restore()`. |
| 10 | minor | Displayed numbers | `src/render2d/ui/enemyCard2d.ts:43` | The foe card shows the base `def.reward`, but the kill pays `e.reward`. That value includes Empowered ×1.6, Hard / Workshop kill gold and endless decay, and children pay a fixed 1–2. An Empowered grunt card says 4; the kill pays 6, or 8 on Hard. | `tests/audit/numbersUi.test.ts` (foe card) | Pass `e.reward` into `foeFacts`. | Fixed (8150490f): the foe card shows `e.reward`. |
| 11 | minor | Displayed numbers | `src/render2d/ui/briefing.ts:211` | The briefing's starting gold uses only `startingGoldForDifficulty`. The sim (`world.ts:290`) also applies Workshop Sky Treasury and Thin Purse. On l1c Normal the briefing says 200, while the real start is 220 (Treasury 2) or 140 (Thin Purse). | `tests/audit/numbersUi.test.ts` (briefing starting gold) | Derive it from the same composed run modifiers the sim gets. | Fixed (8150490f): `briefingStartGold2D` via `runStartingGold`. |
| 12 | minor | Displayed numbers | `src/render2d/ui/codexSheet.ts:74` | The codex Tesla line says "3/4/5 jumps", but `chainCount` is the number of foes hit (`combatSystem.ts:353`), which means 2/3/4 jumps. The spec card calls the same stat "Foes per bolt". The TR "{n} sıçrama" has the same error. | `tests/audit/numbersUi.test.ts` (codex Tesla) | Pass `chainCount - 1`, or relabel it "{n} foes" in EN and TR. | Fixed (8150490f): jumps = chainCount − 1 (EN + TR). |
| 13 | minor | Hero text | `src/data/heroes.ts:462-466` (Bran "Sweeping Oak") | The text says the sweep cleaves for 40 %, but the bonus is added to Bran's base 0.24, so it hits for 64 % (`heroSystem.ts:2233`). EN and TR both say 40 %. | `tests/audit/numbersUi.test.ts` (Bran) | Fix the text, or set `cleaveBonus: 0.16`. | Fixed (8150490f): text says 64 %. |
| 14 | minor | i18n | `src/render2d/ui/codexSheet.ts:87` | In Turkish, the codex "Empowered Elites" card prints `×1.75` / `×1.6` with an English decimal point, because it passes the 3D codex's preformatted strings through. | `tests/audit/i18nCodexElite.dom.test.ts` | Build the values with `num(ELITE_MODIFIERS.…)`. | Fixed (8150490f): `num()` formatting. |
| 15 | minor | i18n | `src/i18n/en.ts` lines 13, 21, 25, 45, 91, 94, 131 (+ `tr.ts`) | 7 strings are never referenced: `market.inventory`, `market.spent`, `market.price`, `market.bought`, `item.pouch`, `end.crystalsAria`, `map.hint`. `market.spent` ("Used items stay spent if you leave or restart the island") is a rule players should see, and it was never wired into the 2D UI. | `scripts/audit/i18nAudit.ts` (exit 1) | Delete them, or show `market.spent` in the market or belt. | Fixed (8150490f): `market.spent` shown in the belt picker; the others deleted. |

## Unconfirmed / design questions

Each item below comes from code reading only, with no repro. The location given is where I looked.

| # | Area | Where | Note | Status |
|---|---|---|---|---|
| U1 | Stun scope | `enemySystem.ts:696-727` | The second pass skips only `frozenTimer`. A stunned healer still heals, a stunned warden still shields, and a stunned Dreadnought / Tempest still jams towers. Whether stun should silence these abilities is a design call (related to #3). | **Kept, rule stated** (hermes/sky-fix-u1u15). A defer like #3 (the pulse / jam waits out the stun, then fires) puts 9 Normal islands outside their windows (limit 6), and the jam part alone takes i14 from 6 lives lost to 0. See "U1 and U15 (round 3)". The codex cards of the healer, warden, Dreadnought and Tempest now say that a stun stops the foe walking but not its ability (EN + TR). |
| U2 | World map after cloud pull | `src/render2d/ui/worldMap.ts:292` | When the title is skipped, the map keeps its first `loadProgress2D()` snapshot. The cloud pull updates the object in place, but nothing redraws the map. Same root cause as #1. | Fixed (04326e92): the map redraws on hydration. |
| U3 | Newer-build saves | `progress2d.ts` loader | The 2D loader ignores `version`, drops unknown fields, rewrites the save as v3 and keeps no pre-migration backup. The pull then pushes the stripped copy to Steam Cloud. A beta-branch rollback could lose fields. No v4 format exists yet. | Open. |
| U4 | Save-code format | `saveCode.ts` | 2D and 3D codes share the `SKY2-` prefix. A 2D code imported into the 3D web build maps stars by position. This only matters if the 3D build stays public. | Open. |
| U5 | Steam overlay pause | `src/render2d/game2d.ts:2098-2104` | steamworks.js 0.4 sends no overlay event, so only the Shift+Tab hotkey pauses the run. A rebound hotkey or opening the overlay from a controller probably doesn't. Not testable without Steam. | Open. |
| U6 | Steam Cloud read errors | `desktop/main.cjs:255-262` | The `steam:cloud-read` calls aren't wrapped in try. A throw falls back to the local save and skips cloud writes for the rest of the session. | Fixed (04326e92): every Steam call wrapped; one clean read-failed error. |
| U7 | Mobile store (dormant) | `iap.ts` | Crystal-pack receipts live only in the local save, so after an app-data wipe, Restore would re-grant past packs. Refunded unlocks are never revoked. | Partly fixed (04326e92): a refunded `full_unlock` is revoked. Pack receipts still local. |
| U8 | First clear on Easy | `src/game/market.ts:149` | The first-clear crystal bonus is island-wide and paid at Easy rates (29 crystals). A later Normal 3★ first win gets only the repeat payout (9, versus 46 for a first Normal clear). | Open. |
| U9 | Hand-typed URLs | `resolveQueryRun2D`, `applyWin` | `?challenge=` works on islands not cleared yet. A won `?level=<locked>` moves the single unlock frontier to that island + 1. No in-game link produces either URL. | Open. |
| U10 | Spec text | `src/render2d/ui/specInfo.ts` | "Bonus vs chilled ×N" shows the `brittle` coefficient, but the sim multiplies by `1 + brittle × slowRatio` (tier III reads ×1, real ≈ ×1.42). | Fixed (8150490f): shows 1 + brittle × slow cap. |
| U11 | Early-call gold pop | `src/render2d/game2d.ts:690-697` | The pop shows the raw bonus, while the sim credits `scaleWaveBonus`. No shipped patch sets `waveBonusMul ≠ 1`, so it's latent. | Fixed (8150490f): the pop shows the credited amount. |
| U12 | Stale comment | `src/render2d/ui/abilities2d.ts:5-10` | The comment says `canUseAbilities()` refuses on plot maps. It no longer does, so the fallback branch is dead (harmless). | Fixed (8150490f). |
| U13 | Save-code trust | `saveCode.ts` | The checksum has no secret, so a hand-made code can unlock Steam achievements. Design point. | Open. |
| U14 | Multi-PC reset | merge rules | A reset on one PC is undone by another PC's older cloud save, because merges keep the best of both. | Open. |
| U15 | Workshop fire-rate ranks | `src/data/workshop.ts:92-113` (Fletcher / Powder Kegs / Storm Coils, ×1.01 / ×1.02) | Found in fix round 2. With the whole-tick reload kept (#4), a +1 % or +2 % speed-up often saves no tick. Measured with `effectiveFireRate`: Fletcher rank 2 gives archer II, archer III and Swallow **0 %**, and archer I +2.8 %. Rank 1 gives every archer tier 0 %, frost I 0 % and tesla II/III 0 %. The other towers get 0.6–3.2 %. So "+2 % fire rate" is true on average but not per tower. | **Kept, text made honest** (hermes/sky-fix-u1u15). A tick credit that gives the full +1 % / +2 % was built and tested (3f8c7e57), then reverted (42e3b0da). The campaign kit owns fire-rate ranks from i04 on, so it moved 35 Normal islands (27 misses). The rank text now gives each family's real range (Fletcher +0–1 % / +0–3 %, Powder Works +1–2 % / +2–3 %, Storm Lore +0–2 % / +2–3 %, EN + TR). Shown rates include the Workshop rank. See "U1 and U15 (round 3)". |

## Checked and fine (coverage)

**Sim core (`src/sim`, `src/core`)**
- **Damage and shields:** flat armour with a 1-damage floor, armour pierce, mark vulnerability after armour, shields with the 2× breaker for tesla and mortar on Sledge Warden, and ceramic chip/reset.
- **Slow:** stacking up to the 0.55 cap, momentum reset, brittle crack.
- **Stun:** halved on bosses; hexer and refrain channels are interrupted.
- **Targeting:** first / last / strongest / closest, with lane-aware progress across unequal lanes, flyer gating (`hitsFlyers`), mortar min range, and burrowed foes untargetable.
- **Hit types:** splash falloff, cluster, burn zones (strongest patch wins, no double-tick), pierce corridor, tesla chain falloff, Archer volley.
- **Splits and summons:** splitter children spawn at or behind the parent. Hauler raiders land behind the wreck, more than 3 units from the goal, and a slot is freed first. Sovereign halves and the split on a lethal hit, Tempest / Glacier phases (both thresholds in one hit) and Dreadnought escorts are all correct.
- **Healer / Warden / Veil / Hex / pack enrage:** radii, intervals and target choice (deterministic id tie-breaks).
- **Waves:** queue ordering, the early-call bonus (countdown ratio; maximum while clearing), auto-wave shortening and restoration, pending clear bonuses carried across early calls, endless generation within the enemy-pool budget, and endless HP capped against Infinity.
- **Economy:** build / upgrade / spec / ability debits, sell refund = round(0.7 × total invested) including spec spend, no pay after the run ends, and kills/leaks after victory are ignored.
- **Lives and stars:** stars rated on lives lost with Heartstone healing subtracted, `defeatOnStoryLeak`, win only with lives > 0.
- **Items:** use gates (paused, endless, challenge, preFirstWave, lives-lost cadence), with the spend debited only after every rejection path.
- **Abilities:** cooldowns tick only in combat; Workshop / Hard cooldown multiplier; Overcharge cleanses stuns.
- **Hero:** respawn timer with the Hard ×1.25 multiplier shown in the HUD, XP per kill, wave and victory (see #5).
- **Determinism:** fixed 60 Hz ticks, and 2×/3× run more ticks per frame instead of a larger dt, so all speeds produce the same result. Commands are recorded at the tick boundary and replayed before the same tick. No `Math.random` in the sim. Module scratch arrays are reset per call. The EventBus is safe when listeners are added or removed during an emit.

**Progression / meta**
- **Records:** star thresholds, best-of records (stars, wins per difficulty, best lives) never lower, Easy cap on the save, the board and crystals.
- **No double rewards:** none on replay, Retry or quit. A replay's end returns before recording, and Endless records on quit only while the run is ongoing.
- **Daily:** paid once per UTC day with grace across midnight.
- **Unlocks:** unlock and chapter gating follow `LEVELS_2D` order and remap legacy saves by id.
- **Workshop:** buy and refund are consistent.
- **Challenges:** badges come only from the island's own pair.
- **Campaign complete:** set only on the first finale win.
- **State across runs:** no module-level reward state leaks between runs.

**Platform**
- **Achievements:** all 65 are reachable on a maxed 2D save (`scripts/audit/achievementReach.ts`), and the list matches `desktop/achievements.json` and `exportAchievementManifest()`. Unlocks are deduplicated, and a missing Steam is a no-op.
- **Electron without Steam:** a missing module or failed init is caught, and every IPC handler checks for Steam.
- **Pause on background:** blur on desktop, visibilitychange / mobile pause, and the overlay hotkey. On resume the run stays paused until the player resumes it. Window listeners are bound once per page, and battles run one `Game2D` per page; Retry reuses it and rebuilds the world, event bus and layers.
- **localStorage:** every read and write is wrapped; quota failures return false.
- **Save codes:** checksum, base64 and UTF-8 errors and oversized input are rejected, and a decode followed by a merge is idempotent.
- **Corrupt or truncated saves:** they are repaired and merged with the cloud mirror, and a forensic copy is kept.
- **Crystal packs and store UI:** duplicate transactions credit once, and the busy state clears on every outcome.

**Data / i18n**
- **Keys and placeholders:** EN and TR have identical key sets and placeholders, all 783 `t('…')` call sites pass the right parameters, plural messages always get a numeric `n`, and fallback goes TR → EN → key.
- **Data-table translations:** heroes, Workshop, feats, challenges, enemies, towers and wave titles are all translated, and every number matches between languages.
- **Levels and waves:** all 46 islands / 62 balance levels reference existing foes with melee profiles and valid lanes.
- **Enemy art:** `ENEMY_SPAWNS` covers every mid-wave spawn site.
- **Manifest:** all 1003 file paths exist, and every sheet and turret JSON has its image (`scripts/audit/dataArtAudit.ts`).
- **Towers, specs, heroes and items:** each has text, a price and art.
- **Badges and chapters:** every island offers 2 badges (`scripts/audit/badgeCounts.ts`), and every chapter's name and blurb exist.
- **Numbers in text:** prices, refund, range circles, cooldowns and spec stats in the UI match the sim (`scripts/audit/numbersText.ts`, `numbersUi.test.ts` "checked and matching"), apart from #10–#13.

## Notes

- **Hard islands that open with 0 gold:** Hard starts l1c, i01, i03, i04, i05, i06, i08 and i11 with 0 gold (×0.87 − 250, floored). This is documented as intended in `docs/difficulty.md` ("the first kills fund the first tower"), so it is not listed as a bug.
- **Fixes #2 and #4 move balance:** re-run `sim:balance`, `sim:difficulty` and `sim:items` after them, because the greedy scripts sit at about zero margin on Normal.

## Fix round 2 — balance after the fixes (branch `hermes/sky-fix-logic3`)

The first fix round (a1839985 / 04326e92 / 8150490f) left the gate red. I reverted each sim fix on its own
(string patches in the working tree, one test or sim run at a time) to find which fix moved what.

### Effect of each sim fix

Vitest: the six failing files (beaconOverlap, chapterEnemies, cloudbreak, level2d, qaBot, teslaChains),
9 failures with every fix in. "Reverted" means that fix alone was taken out.

| Fix | What reverting it changes |
|---|---|
| #4 reload carry | 9 → 3 failures: fixes beaconOverlap ×2, cloudbreak ×3 and the l1c windows. `sim:balance` drops from ~70 failure lines (legacy L4–L16, l1c, i03–i45) to 36. |
| #3 / U1 stun holds | With the carry also reverted: 3 → 1 (chapterEnemies, teslaChains). With carry + stun reverted, `sim:balance` passes. |
| #2 mid-wave gold | No vitest effect and no Normal effect. It moves Hard only (Hard ×1.3 now reaches raiders, escorts …): i09 Hard became a 3★ win. |
| #5 Easy XP | Only the qaBot l1c slice: its invariant expected the old uncapped Easy XP. |
| #6 endless quit | Record paths only, no sim outcome. |

The Normal campaign chain (`.tune/chain.ts`, greedy + campaign kit) shows how many islands each stun variant
moves. All rows have the carry reverted. The shifts are direct: they stay the same when each island gets
the old chain's entry kit.

| Stun rule | Islands moved | Window / drop misses |
|---|---|---|
| every hold as committed (blink/burrow + boss jam + healer/warden pulse) | 26 | 19 |
| blink/burrow hold only | 20 | 13 |
| boss-jam hold only | 5 (i12 9 → 0 lost) | 3 |
| **blink/burrow defer only (chosen)** | **10** | **7** |

### Decisions

1. **#4: the carry is reverted in the sim.** The whole campaign is tuned on whole-tick reloads. The carry
   alone moved about 26 islands, l1c, legacy L4–L16 and five scenario tests, far more than "a few small
   data changes" could fix. The UI is honest instead: `effectiveFireRate(rate, speedMul)` (`src/data/towers.ts`)
   gives the shots per second the sim really fires. It is pinned to the sim for every attack tier, plain and
   Overcharged, in `tests/sim/effectiveFireRate.test.ts`. The 2D spec card and codex show it (archer I
   1.65 → 1.62/s), and so do the 3D tower panel, radial info (with the tower's live Beacon haste) and codex.
   Overcharge says the real gain, "60–66 %", instead of 65 % (EN, TR, 3D text). The Beacon haste lines show
   their real gain range too (`effectiveRateGainRange`). `tests/audit/sim-firerate-quantization.test.ts`
   is back to `it.fails`.
2. **#3 is kept as a defer.** A stunned Blinker or Burrower cannot jump or dive. The charge keeps
   running, and the jump or dive happens the moment the stun ends. The player sees the same rule (a stunned
   foe never teleports or dives), and it moves half as many islands as a held clock. A Frost Lantern freeze
   still holds the clock.
3. **U1 is reverted** (healer / warden pulses and Dreadnought / Tempest jams while stunned). It was a design
   question in this audit, not a confirmed bug. The jam hold alone lets Bran's Shield Bash cancel the
   Dreadnought (i12: 9 → 0 lives lost). `tests/sim/stunHoldsAbilities.test.ts` now pins the defer and the
   unchanged U1 behaviour.
4. #2, #5 and #6 are kept. `qa/bot/invariants.ts` now expects the awarded (Easy-capped) victory XP.

### Scenario tests

- beaconOverlap, cloudbreak, level2d (l1c): they pass again without edits, because the carry was reverted.
- teslaChains (i19 Hard Live Wire), silkLine (i16 Hard Rimeglass + Loom) and chapterEnemies (ch2 windows):
  no expectation was changed. The island data was re-tuned until they passed.
- campaignIslands2d: its formations table gets the two new campaign overrides (i09 Royal Convoy
  healers, i16 The Furnace Marshal wardens). The test still checks every override.
- ui6: the Overcharge tooltip expects the real "60%–66%" / "%60–%66".

### Balance changes

Every change is to wave data or a purse. No tower stat, id, price or achievement changed. Each change is
one knob, except i30 (two). I searched for each with `.tune/tune.ts`, which mirrors every `sim:balance`
check for one island (window, drop, flyer share, frost share, weak, HP ×0.97–1.03, seeds, alternate heroes,
base towers, Workshop max), plus the Hard check and the two Hard scenario tests where they apply. Where I
could, I picked values that give the pre-fix Normal first clear back (same lives lost, stars and hero XP),
so the islands after it enter with the same kit.

| Island | Change (old → new) | Why |
|---|---|---|
| i14 Shattered Spires | `startingGold` 360 → 375 | The defer moved it to 10 lost 2★. i15 then failed the drop check (10 → 6). Now 6 lost 3★, as before. |
| i19 Lanternseed Fig | The Low Bough bellrunners `hpScale` 1 → 0.9 | It had become too easy (5 lost 3★, flyer-dominated). Now 10 lost 2★, and the teslaChains Hard Live Wire run clears. |
| i26 Cinderlift Terraces | The Counterweight elite wardens 5 → 4 | 0 lost (window 7–12). Now 8 lost 2★. |
| i28 Rimeharbor | Three Knocks wardens 5 → 4 | 8 lost, one under the window. Now 9. |
| i29 Hoarfrost Weir | First Basket burrowers `hpScale` 1 → 0.9 | Frostveil must rise strictly i28 < … < i32. 13 → 11 lost. |
| i30 Pinewhite Halt | Two Ruts rime beetles 5 → 6; The Trestle Sings splitters 7 → 6 | 18 lost 1★ and frost 4.2 % (want 5–15 %). Now 12 lost 2★ with frost in range. |
| i31 Crevasse Span | Under Strain rime beetles 8 → 10 | Frost 5.0 % (just under) and 10 lost. Now 14 lost, frost in range. |
| i40 Ashfall Gate | `startingGold` 425 → 430 | 15 lost: the Eclipse climb may not ease below i39 (16). Now 16. |
| i43 The First Forge | Under the Tongs splitters `spawnInterval` 0.84 → 0.76 | 14 lost 2★ (window 17–19; the throne climb needs 18). Now 18 lost 1★. |
| i21 Thornwick Pass | `startingGold` 345 → 375 | The HP ×0.985 robustness run lost. The Normal clear is unchanged (10 lost 2★). |
| i34 Stillfall Locks | Bleed the Main reedpipers 4 → 5 | The weak script won a Master island with 2 lives. The greedy clear is unchanged. |
| i09 Sunken Crown | Royal Convoy healers `spawnInterval` 1.05 → 0.95 (campaign formation) | Hard became a flawless-looking 3★ win (17/22) after #2. Now 12/22 2★. Normal unchanged. |
| i24 Lastlight Beacon | The Wick Catches elite splitters `hpScale` 1 → 1.1 | The Hard finale kept 6 lives (want 1★ with at most 5). Now 2/22 1★. Normal unchanged. |
| i16 Emberglass Sanctum | The Furnace Marshal wardens `hpScale` 1 → 1.1 (campaign formation) | The silkLine Workshop-maxed Hard run lost. Normal unchanged (7 lost 3★). A last-wave change would break the first/last ground-HP curve (groundHpCurve). |

After these changes the Normal chain matches the pre-fix chain, apart from ±1 life on i19, i20, i26, i29
and i30. That gives 24 two-star clears, 9 three-star clears and 13 one-star clears.

## U1 and U15 (round 3, branch `hermes/sky-fix-u1u15`)

The owner left both design calls to the lead. The lead decided: U1 = one stun rule (a stunned foe uses
no ability, as a *defer*), shipped only if it moves at most 6 islands out of their windows; U15 = Workshop
fire-rate ranks must give their stated gain. Both were built and measured. Neither sim change ships,
because each moves far more of the campaign than the bar allows. Both rules are now stated honestly to
players instead. **Open for the lead:** if U15's full gain is still wanted, it needs a campaign re-tune
(about 30 islands). The code is ready in 3f8c7e57.

### U1: measured, not shipped

The defer works like #3. While a healer, warden, Dreadnought or Tempest is stunned, its pulse or jam
cannot fire. The charge keeps running, and the ability fires the tick the stun ends. Measured with the
Normal chain probe (greedy + campaign kit). Each island entered with the current chain's kit, so these
are direct shifts only:

| Defer applied to | Islands moved | Out of window |
|---|---|---|
| heal / ward pulses + boss jams | 10 | 9: i05 5 → 10, i08 5 → 15, i14 6 → 0, i26 8 → 3, i16 7 → 5, i28 9 → 6, i37 14 → 12, i39 16 → 12, i40 16 → 14 (plus drop misses on i06 / i09 after i05 / i08) |
| heal / ward pulses only | 9 | 8 (all of the above except i14) |
| boss jams only | 2 | 1: i14 6 → 0 (Shield Bash timing cancels the Dreadnought's jam: trivial) |

In the full chain, where each island enters with the kit the defer gives, 12 islands move and 13 miss.
The pulse part moves the windows both ways. The deferred pulse lands while the foes bunch up at Bran's
block, so it can be stronger than the on-clock pulse (i08 gets harder by 10 lives). That is more than
"6 islands / ~6 knobs", so the current behaviour stays. The rule is now stated where players read about
these foes: the codex cards of the healer, warden, Dreadnought and Tempest carry a "Watch out" note:
"A stun stops it walking, not its ability: the pulse keeps its timer and still goes off on time"
(TR: "Sersemletme yürüyüşünü durdurur, yeteneğini durdurmaz…"). Guarded by
`tests/render/codexStunRule.dom.test.ts`. `tests/sim/stunHoldsAbilities.test.ts` pins the sim side for
all four (warden and Tempest added). The Shield Bash tooltip is unchanged: it is already one of the
longest skill lines, and the battle tooltip has no spare room for a second sentence.

### U15: built, measured, reverted; text made honest

The lead's design: keep the whole-tick reload, and give the Workshop share as a per-tower credit. Each
reload tick banks `towerFireRateMul − 1`, and each whole tick banked makes one reload tick count twice.
A reload is always the same N steps, so it takes N / mul ticks on average, and the shots per second rise by
exactly the rank's percentage. Commit 3f8c7e57 has it: `TowerEntity.rateCredit` (in the replay hash only
while present), `effectiveFireRate(rate, speedMul, workshopMul)`, and a test with a bit-identical
no-Workshop shot table, ±0.25-point gains for both ranks, and determinism.

It cannot ship with a minimal re-tune. The brief expected only the Workshop-max checks to move. But
`scripts/lib/campaignKit.ts` spends the campaign's stars on the Workshop in menu order, so the Normal kit
holds Fletcher / Powder / Storm rank 1 from i04 and rank 2 everywhere from i14. The credit changes tower
timing on every one of those islands, and the greedy sim is chaotic:

| Normal chain (greedy + campaign kit) | Islands moved | Window / drop misses |
|---|---|---|
| credit, each island with the current entry kit (direct) | 35 (i04–i43) | 27 |
| credit, full chain | 35 | 27 |

The credit is not even a plain buff. Some tiers fire less than now (cannon III: +3.2 % → +2.0 % at rank 2),
and others more (archer II / III: 0 → +2 %). This is the same scale as the reload carry (#4), which round 2
reverted for 26 islands, and it is far over the 6-island bar the lead set for U1. 42e3b0da reverts it. To
restore it, revert 42e3b0da and re-tune the campaign. That would be a full re-tune, not a few data knobs.

Shipped instead (the audit's "honest text" option):

- Rank text per family, from `effectiveRateGainRange(mul, family)` over every tier and branch, rounded:
  Fletcher's Kit "+0–1 %" / "+0–3 %" (archers gain 0 % at rank 1), Powder Works "+1–2 %" / "+2–3 %",
  Storm Lore "+0–2 %" / "+2–3 %". EN `workshop.ts`, TR `dataTr.ts` ("+%0–%1 atış hızı").
  `tests/data/workshopRateText.test.ts` recomputes the ranges from the sim timing and fails if a tier or
  rate changes without the text.
- Shown rates include the family's Workshop rank (`effectiveFireRate(rate, speedMul, workshopMul)`, the
  same whole-tick timing the sim uses, pinned to the sim for every tier and rank by the same test). Used by
  the 3D tower panel and radial info, and by the 2D codex tier lines when the codex is opened in a run.
- No sim change, so every balance sim and scenario test is byte-for-byte as before.
