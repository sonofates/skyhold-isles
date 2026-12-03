# sky6-tower — the Sun Lens (`sunlens`)

Branch `hermes/sky6-tower` (base `7154008b`, art-2d). Owner: sky6-tower agent (Claude Opus, hermes).

## What it is

A mirror-lens tower that holds a continuous sun beam on one foe. The beam **heats up** the longer it
stays on the same foe and **resets** when it changes target. Strong against bosses and armor, weak
against swarms. Hits ground and air. Tiers I–III plus two tier-IV branches:

- **Prism Split** — three beams at once (the extra two take the foes nearest the first), lower heat cap.
- **Solar Flare** — the hottest, fastest-heating beam; at full heat it bursts every 2 s around the target.

Introduced on **i46** and available on every island from i46 on.

## Numbers (`src/data/towers.ts`)

The beam is drawn continuously but deals damage in **pulses** on the normal reload clock
(`fireRate` 2.55 → 2.5 pulses/s real, 24 ticks), so the whole-tick reload rule (U15), Beacon haste,
Workshop and Overcharge all apply exactly like they do to other towers. Pulse damage =
`damage × (1 + heat)`, heat = `min(beamRampMax, beamRampRate × seconds on this foe)`.
Armor is flat per pulse, so the beam carries its own armor pierce.

| | cost | damage / pulse | range | pierce | heat gain /s | top heat | full heat after | full-heat DPS |
|---|---|---|---|---|---|---|---|---|
| T1 | 115 | 14 | 5.6 | 4 | 0.8 | ×3.0 | 2.5 s | 105 |
| T2 | 110 | 19 | 6.2 | 6 | 0.9 | ×3.4 | 2.7 s | 162 |
| T3 | 175 | 22 | 6.5 | 8 | 1.0 | ×3.8 | 2.8 s | 209 (Searing Focus: ignores all armor at full heat) |
| Prism Split | 210 | 22 ×3 beams | 6.5 | 8 | 1.0 | ×2.6 | 1.6 s | 143 per beam |
| ↳ Cut Facets | 100 | | | | | ×3.2 | 2.2 s | 176 per beam |
| Solar Flare | 220 | 40 | 6.5 | 8 | 1.2 | ×4.6 | 3.0 s | 460, + flare 90 dmg r 2.0 every 2 s |
| ↳ Corona | 110 | | | | | | | flare 150 dmg r 2.6 |

Total to T3: 400 g (Ballista 395, Tesla 350). In game the top heat reads as a bonus (×3.0 = "+200%"),
so `scripts/audit/numbersText.ts` can check every number in the branch texts against the data.

### Why these numbers (`npx tsx scripts/sunlensCompare.ts`)

A) One pass down a straight road, equal investment, damage dealt (per 100 g):

| setup | gold | boss Golem ×1 (HP×40) | 6 Brutes (HP×3) | 24 Grunts |
|---|---|---|---|---|
| **sunlens T3** | 400 | 1903 (476) | 1977 (494) | 1060 (265) |
| **sunlens Prism** | 710 | 1640 (231) | 4680 (659) | 2712 (382) |
| **sunlens Flare** | 730 | 4137 (567) | 3799 (520) | 1786 (245) |
| ballista T3 | 395 | 1480 (375) | 2500 (633) | 2057 (521) |
| ballista Laneweaver | 710 | 1600 (225) | 2826 (398) | 2712 (382) |
| ballista Anchor | 725 | 4600 (634) | 2620 (361) | 1130 (156) |
| tesla T3 | 350 | 423 (121) | 2115 (604) | 2311 (660) |
| tesla Relay | 660 | 423 (64) | 3287 (498) | 2712 (411) |
| tesla Stormheart | 670 | 918 (137) | 3389 (506) | 2545 (380) |

- vs a boss: T3 ≈ 1.3× a Ballista T3 per gold; Solar Flare ≈ Anchor Winch (Anchor still wins a lone
  boss thanks to Drag Chain's slow; the flare wins when the boss has escorts).
- vs armored files: T3 a bit under the Ballista (the Ballista pierces through the line); Prism Split is
  the best anti-armor-group option.
- vs swarms: T3 ≈ 0.4× a Tesla per gold — the ramp resets on every kill. This is the intended weakness.

B) Late islands played as if they were chapter six (id renamed to `i46`), greedy Normal, maxed kit,
one Ballista swapped for a Sun Lens at the same plot (lives lost; lower is better):

| island | base (Ballista) | Sun Lens T3 (equal gold) | Sun Lens + Solar Flare/Corona |
|---|---|---|---|
| i36 | 20 | 16 | 16 |
| i40 | 16 | 13 | 13 |
| i42 | 18 | 18 | 14 |
| i44 | 19 | 11 | 11 |
| i45 | 20 | 20 | 20 |

On boss-heavy late islands the lens is moderately better than the Ballista it replaces (0–8 lives,
the greedy sim is bimodal). That is the intended late-game reward; chapter-six waves get tuned with
this kit (below), so it does not leak into ch1–ch5.

## Sim behaviour (`src/sim/combatSystem.ts` `updateBeams`)

- Slot 0 follows the tower's targeting order; the beam is **sticky**: it stays on its foe while it can
  and only picks a new one when the foe is lost (dead, burrowed, out of reach, flyer-rule). Each slot's
  heat clock (`times[i]`) runs on sim `dt`; a new foe starts at 0.
- **Stun** (hex, Glacier Warden freeze, etc.) drops every beam (heat to 0). **Targeting change** drops
  them too. **Range cuts** (veil, eclipse) and **Beacon / hero range** go through `attackReach`, so a cut
  that leaves the foe outside reach breaks the beam. **Slow / Frost patches / Overcharge / Workshop /
  Beacon haste / hero haste** change the pulse rate only (reload clock), never the heat clock.
- **Shields** (wards, Stormwall, Sledge Warden) absorb pulses through the normal `applyDamage`; the beam
  is not a shield breaker. **Burrowers** are untargetable underground (beam drops). **Splitters**: the
  parent dies → children are new foes → cold beams. **Flyers**: hit.
- **Prism**: extra slots hold their own foes; empty ones take the foe nearest slot 0 not already held.
  If slot 0 loses its foe and re-acquires one an extra beam already holds, that beam's heat moves to
  slot 0 (the light did not move).
- **Solar Flare**: when slot 0 is at full heat and the flare cooldown is up, every other foe (ground
  and air) within `flareRadius` of the target takes `flareDamage` (+pierce). Event `sunFlare`.
- One `towerFired` per **lock-on** (not per pulse): turret pulse anim + a soft lock-on audio cue.
- **Determinism / saves / replays**: new state `TowerEntity.beam` (`SunBeamState`) is created only for
  Sun Lens towers and hashed only when present (`src/sim/replay.ts`, `qa/bot/hash.ts`), so every
  existing replay hash is unchanged. No save-format change.

## Unlock (`src/data/towerUnlock.ts`)

`towerUnlockedOn(type, levelId)`: the Sun Lens can be built on its unlock island (`i46`) and every
island after it in `CAMPAIGN_ORDER`. Decision for the other modes: **the same per-island rule in every
mode** (story, Hard, Endless, Daily, challenges). Each of those runs on a campaign island, and you can
only play i46+ after reaching i46, so "endless/daily only after the player reached i46" holds without
any save lookup — deterministic and replay-safe. Island ids not in the order yet (chapter six before
its chapter entry is merged) compare by island number; debug/test levels allow every tower.

- Sim: `SimWorld.isTowerLocked` → `canPlaceTowerAt` refuses it.
- Ring: `BuildRing.lockedTowers` hides it (no crossed-out token before i46); `newTowers` adds the line
  "New tower! The beam heats up the longer it stays on one foe." to its tooltip on i46.
- New-tower tip (`src/render2d/ui/towerHint2d.ts`): a coach card on i46 until the player builds a Sun
  Lens or presses "Got it" (`skyhold2d_towerhint_v1`, cleared by Reset progress). `?towerhint=1` forces it.
- The **ch6 chapter entry is not on this branch**: adding it broke ~25 chapter-flow / ending / Steam
  tests that sky6-foes owns. The unlock works with or without it.

## UI

- Build ring: 9th token (`manifest.buildRing`), only from i46. Tooltip pips: **Damage** (full-heat DPS
  over all beams), **Range**, **Heat** (top heat).
- Tier-IV ring / comparison card rows (`specInfo.ts`): Beams, Top heat (×N), Heat gained per second,
  Flare damage / radius / cooldown.
- Codex (`codexSheet.ts`): the tower page with lore, tags (`Heating beam`), a "New in Chapter 6" note
  (`towerUnlockChapter`), tier lines incl. "heats to ×3 in 2.5 s", both branches and abilities.
- TR/EN: `en.ts`/`tr.ts` block `// [sky6-tower]`, `i18n/data.ts` + `dataTr.ts` (names, roles,
  signature, strong/weak, branches, abilities, tag).
- Keyboard / gamepad: the ring is angle-navigated (no number hotkeys), so the 9th token is reached like
  the others; `TOWER_DEFS.sunlens.hotkey = 9` for completeness. Not separately browser-tested with a pad.

## Beam rendering (`src/render2d/sunBeamLayer.ts`)

Procedural, no art: per beam a warm additive glow (amber → white-gold with heat), a bright core, a
breathing heat-shimmer haze above 60 % heat, an impact glow on the foe; a lens orb at the muzzle that
swells with heat and a **heat ring** (24-step arc, gold at full heat) as the ramp indicator. Pools grow
to the peak, no per-frame allocation (the ring Graphics is redrawn only when its step changes).
- `low` tier: core + orb + heat ring only (no glow, haze, shimmer).
- Reduced motion (`fxPrefs.reduceFlashes`): no flicker / breathing.
- Solar Flare: gold ground ring of the flare radius + flash + sparks (`game2d.ts`), audio = ignite cue.
- Reaching full heat: a one-time gold flash + sparks at the lens (`onFullHeat`; not on `low`).

## Art (placeholder until codex/ch6-isles lands it)

Registered in `public/art2d/manifest.json`; dropping files in needs no code change:

| file | size | now |
|---|---|---|
| `tower-sunlens-t1.webp`, `-t2`, `-t3` | ~300–350 × 512 RGBA, feet at anchor [0.5, 0.9], on the shared plot base (like `tower-beacon-t*.webp`) | missing → tinted Windcaller Beacon (`fallback: beacon #ffd27a`) |
| `specializations/prism.webp`, `specializations/flare.webp` | ~280–350 × 512 RGBA portrait (like `horizon.webp`) | generated placeholders (tinted horizon / tailwind) — overwrite |
| optional: `anim-towers/t3-sunlens-{1,2,3}-attack.json`, `towers.sunlens.ring`, `muzzlePx` | as for other towers | the lens orb sits at the measured muzzle when present |

Merge note: if codex/ch6-isles also adds `towers.sunlens` / `prism` / `flare` to the manifest or the two
portrait files, take theirs (same keys and file names).

## Balance kit (`scripts/lib/specializationBuilds.ts` `withSunLens`)

All campaign sims go through `balanceBuildOrder`. From i46 on (never before), when an island's own
script builds no Sun Lens, its first Ballista (else Tesla, else Archer) on a plot with road within 0.8 × the T1 reach becomes a
Sun Lens on `strongest`, and once it reaches tier III it buys Solar Flare + Corona. Islands whose
script already builds a Sun Lens are played as written. `tests/sim/sunlensKit.test.ts` checks every
ch1–ch5 island (greedy and weak) is untouched. **No ch1–ch5 number changed.**

## Audits

- `scripts/audit/numbersText.ts`: no Sun Lens findings (the remaining Workshop / Bran lines are pre-existing on the base).
- `scripts/audit/dataArtAudit.ts`: flags `tower-sunlens-t{1,2,3}.webp` missing — expected until the painted art lands.

## Files touched outside my area (small, local)

`src/render2d/game2d.ts` (beam layer, flare FX, ring lock list), `battle2d.ts` (tip mount/update),
`buildRing.ts` (lock filter + "new" line), `towerLayer.ts` (fire profile), `uiLayout.ts` (pips),
`progress2d.ts` (reset key), `audio/soundManager.ts` (lock-on cue, flare = ignite), `world.ts`
(lock check, targeting drop), `replay.ts` + `qa/bot/hash.ts` (hash), `manifest.json`, 3D
type-completeness records (`towerPicking.ts`, `buildBar.ts`, `codexData.ts`, `codexScreen.ts`, `icons.ts`).
Tests adjusted: `numbersUi`, `towerSpecializations` (off-campaign level id so the lens can be built),
`effectiveFireRate` (beam towers have no per-shot event; their timing is in `sunlens.test.ts`),
`coverage` (18 branches).

## Tests / QA

- `tests/sim/sunlens.test.ts` (16): data, ramp math, unlock order, world refusal, heat-up, sticky
  target, reset on loss / targeting / stun, flyers / burrowers / veil, armor + Searing Focus, pulse
  timing incl. Beacon haste, boss-vs-swarm duel, Prism, Flare, replays with both branches, no beam
  state without a lens.
- `tests/sim/sunlensKit.test.ts` (2).
- Browser: `python3 qa/withDev.py --port=4621 node qa/sunlensshots.mjs --out=…` (dev server; serves
  `towerUnlock.ts` with the unlock moved to l1c). Shots below.

## Gate (hermes, 2026-12-03, commit d8c910ad + later UI-only fixes re-tested)

- `npx tsc --noEmit` — exit 0
- `npm run lint` — exit 0
- `npx vitest run --maxWorkers=2` — 202 files, 2495 passed, 2 expected fail (happy-dom + playwright installed `--no-save`, so the DOM suites ran too)
- `npm run sim:balance` — `Balance check PASSED: Greedy & Weak targets met across 62 level(s)!`
- `npm run sim:difficulty` — every check PASS (Easy 46/46 ≥12 lives, Normal 46/46, Hard 10/19 ch1, …)
- `npm run sim:items -- --workers=2` — exit 0
- `npm run sim:heroes` — exit 0
- `npm run build` — exit 0

## Screenshots (`docs/sky6/shots/sky6-tower/`)

- `en-01-newtower-tip.jpg` new-tower tip · `en-02-ring-tooltip.jpg` ring + tooltip (9 tokens, placeholder art)
- `en-03-t1-beam-heating.jpg` T1 half heat · `en-04-t3-full-heat.jpg` T3 full heat
- `en-05-prism-split.jpg` three beams · `en-06-prism-ring.jpg` tier-IV ring
- `en-07-solar-flare.jpg` Solar Flare · `en-08-low-tier.jpg` low quality tier (core only)
- `en-09-phone-ring.jpg` 9-token ring on a phone (after the fix) · `en-09b-phone-ring-8.jpg` the old 8-token ring, same plot
- `en-10-codex-page.jpg` codex page ("New in Chapter 6" note, heat line)
- `tr-01-newtower-tip.jpg`, `tr-02-ring-tooltip.jpg`, `tr-06-prism-ring.jpg` Turkish

## Phone ring with nine tokens

On a short phone screen the nine-token build ring (chapter six) is too tall to clear every HUD rect, so
the old dodge left it in place with a medallion under the item belt (`en-09-phone-ring.jpg` before the
fix had 1 covered token; the eight-token ring on the same plot, `en-09b-phone-ring-8.jpg`, had 0).
`layoutRadial` (uiLayout.ts) now, only when the dodge fails, scans the safe bounds for the centre
that covers the fewest medallions. Rings that already cleared the HUD are unchanged (all render tests
unchanged). After the fix: 0 covered.

## Open

- Painted art (codex/ch6-isles). Until then the tinted Beacon stands in.
- Chapter-six waves are tuned by others; this branch only makes the kit field the lens from i46.
- The ch6 chapter entry + its i18n keys come from the chapter-flow branch.
