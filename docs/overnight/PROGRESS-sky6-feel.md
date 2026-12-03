# PROGRESS — sky6-feel (game feel / juice)

Branch `hermes/sky6-feel` (base `7154008b` art-2d). Deadline 16:00 TR (13:00 UTC), 2026-12-03.
Report: `docs/sky6/sky6-feel.md`. Shots: `docs/sky6/shots/sky6-feel/` (JPG, < 8 MB total).

## Survey (round 1) — what already exists (do NOT redo)
- Tower recoil/muzzle flash per kind (towerLayer FireProfile), build dust ring, upgrade sparks, tier-IV `specFlourish`, sell puff + refund pop.
- Kill: puffs + coin + "+N" gold pop (GoldPops2D, rate-limited 14/s, off on low), painted death clips, hit tint flash (hitFlashTimer).
- Shake: `triggerShake2D` on mortar/cannon/ballista fire, mortar impact, meteor, boss phase, boss kill; `cameraShake` toggle (default ON); reduce motion forces it off (battle2d readSettings). Wave-start camera ease.
- HUD: lives bump red, gold bump, wave text bump; lives vignette flash per leak + low-lives pulse (lowLives2d).
- Wave callout (waveBanner2d) for boss / final waves; new-foe toast; music stinger on boss spawn.
- Audio: SoundManager has cues for nearly every sim event (wave start triad, leak saw, outcome, boss phase...).

## Gaps found (the plan)
A. Wave clear: nothing (only music switch) → stinger chime + small "Wave N cleared +bonus" lettering.
B. Castle leak: only edge vignette → castle-local burst + "-N ♥" pop + thud cue + tiny nudge.
C. Boss arrival on field (enemySpawned isBoss): no field FX → shock ring + dust at spawn + rumble + nudge.
D. Armour clink on heavily resisted hits: none → small grey spark + throttled metallic tick.
E. Final blow of the island (last foe of final wave): nothing → short slow-mo beat + gold ring (off w/ reduce motion / setting).
F. Busy late waves: per-kill FX (7 puffs + coin + pop) saturate the particle pool → FX budget director (fx/feelBudget.ts) that thins low-priority kill FX by load + multi-kill aggregate flourish.
G. Shake policy: default gentle strength, never on phone low tier, strength setting (Gentle/Strong) + "Impact moments" toggle in Settings → Graphics.
H. Wave start: dust burst at cave mouths used by the wave (cheap).

## Done
- before shots (docs/sky6/shots/sky6-feel/before-*.jpg: l1c, i33, i45 — busy/clear/leak/boss)
- fx/feelPrefs.ts, fx/feelBudget.ts, fx/slowMo.ts (pure, tests/render/feelPure.test.ts) — 026dd323
- fx/feelFx.ts + fx/textPops.ts glue, game2d hooks (kick() shake gate, slow-mo on stepper dt, end board waits for the final beat), SoundManager cues (waveClear, castleHit, bossArrive, armorClink, multiKill, finalBlow), i18n blocks — 4bc15c25
- Settings → Graphics rows: shake strength + Battle moments (graphicsSettings fields, engine.feel → setFeelPrefs in battle2d) + tests — 91cd92a0

## Next
1. after shots with qa/feelshots.mjs (PREFIX after) on port 4631 → compare with before; check stinger/heart pop/boss ring visually
2. perf check: busy late wave FX budget numbers (debug().feel.budget) i33/i45
3. docs/sky6/sky6-feel.md report
4. full gate (tsc, lint, vitest, sim:balance, sim:difficulty, sim:items, sim:heroes, build) via sky-heavy
5. extras if time: final-wave horn variation, tier-IV unlock moment check

## Decisions
- New code under `src/render2d/fx/`; hooks in game2d.ts (the run scene; battle2d.ts is the lazy loader).
- Slow-mo = render-side time scale on dt fed to the fixed-step stepper (sim ticks identical → replays/hashes unaffected).

## Known issues / blockers
(none)
