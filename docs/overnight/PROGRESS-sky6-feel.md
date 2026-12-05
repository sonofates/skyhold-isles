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

- after shots (after-*.jpg), busy-wave particle-spend test (240 → ~71/s), report docs/sky6/sky6-feel.md
- full gate GREEN (round 5, ~07:30 UTC) — gate driver /tmp/sky6feel_gate.py (python, sequential, sky-heavy)
- qa/feelsettings.mjs settings QA EN/TR desktop+phone all ok, shots settings-*.jpg

- grey "armour held" damage numbers (322241fe) + final-wave war horn (d93e1854); tsc/lint/vitest/build re-run green

- round 6: busy-battle cost measured (qa/perfBattle.mjs on vite dev :4631 via /tmp/sky6feel_perf.py;
  feel code 0.0 % CPU self, 0.06 KB/frame alloc) + merge check vs sibling branches: only
  damageNumbers2d.ts conflicts with sky6-perf → resolved copy docs/sky6/merge/damageNumbers2d.feel+perf.ts.txt
  (tsc + tests pass on simulated merged trees). Report sections "Cost in a busy late battle" + "Merge notes".

- round 6: qa/feelcrowd.mjs live crowd check (30/120/220 alive on i42 via replay.probe) + gold pop
  merging under load (fx/popMerge.ts, tests/render/popMerge.test.ts) — run with
  `sky-heavy timeout 1700 python3 /tmp/sky6feel_dev.py qa/feelcrowd.mjs` (driver = vite dev :4631 + node script)

- round 6: FX budget occupancy vs tier cap fix (FxLayer.particleOccupancy) — 1d65753b;
  phone heart pops min 18 css px (textPops minScreenScale) + phone stills
- round 6 full gate GREEN after db47d4f9 (vitest 203 files / 2499 passed, all sims PASS, build ok)
  — /tmp/sky6feel_gate.py (sets node22 PATH itself)

- round 7: "last ones" ground ring + ping (fx/stragglers.ts, d673c641; QA qa/feelstragglers.mjs via
  /tmp/sky6feel_dev.py) + hit squash (fx/hitPulse.ts + 3 lines in enemyLayer.ts, 83a0487c);
  merge re-check .tune/mergecheck.py → 0 conflicts. Report section "Round 7 additions".
  Checks without bash env vars: `python3 .tune/run.py npx tsc --noEmit` (sets node22 PATH).

- round 7: white (not gold = elite) last-ones ring 6e2b0176; top-centre boss health bar
  (fx/bossBar.ts, 8ae6b462, QA qa/feelbossbar.mjs desktop + phone). vitest full 205 files green
  after hit squash; tests/i18n + tests/render green after the boss bar.

- round 7: low-lives heartbeat cue (fx/lowLivesCue.ts + playLowLives, c68d78be); merge check incl.
  soundManager clean.

- round 8: missing sounds — hero cues (b068fcd1, fx/heroCue.ts), soldier fall / ward soak / move
  order (070ccc15), battle UI ticks pause/speed/ring + rally ack (fc6eb3e4, fx/uiTicks.ts, QA
  qa/feeluiticks.mjs via `.tune/dev.py` = vite dev :4631 + node script, wrap in sky-heavy).
  Report section "Round 8 additions". `__p0.hero.tap(x,y)` is the tap hook (not `__p0.tap`).
- round 8: refused ring tap = token wiggle + buzz, preview tick (5e126bb1). Shots dir 6.2 MB of 8.
- round 8: DOM nope buzz + cooldown-ready bell (5de69ffc, fx/uiCue.ts); tests/render+ui+i18n+audio
  104 files / 1292 passed.
- round 8: leak-free streak line + third bell (2f7548dc, fx/cleanStreak.ts, QA qa/feelstreak.mjs
  EN desktop + TR phone). Shots 6.3 MB.
- round 8: end-board star bells + level-up fanfare (b1fb1732, fx/endChimes.ts). Fast gate (tsc,
  lint, vitest 210/2531, build) green at 2f7548dc; .tune/gate_fast.py = that gate in one job.
- round 8: tier-IV gong + ward tunk 250 ms (9ac4ed08).
- round 8: hero-select tick (cb515989). Round 8 closed GREEN: tsc, lint, vitest 211 files / 2536
  passed, build (sims unaffected: no scripts/sim* import of touched files).
- round 8 open idea NOT done: world-map / menu click sounds — the mixer lives in the lazy battle
  chunk and bundleSplit forbids the entry reaching it; would need a tiny entry-side synth (perf area).

- round 9: five-way trial merge with current heads (feel e8ce0dff, tower bd1381cf, perf e9414a8c,
  foes 044b9317, simperf b98a8ba5): no new conflict; merged tree tsc/lint/vitest 220/2650/build green.
  Drivers: /tmp/sky6feel_m5.py (build tree), /tmp/sky6feel_m5gate.py, /tmp/sky6feel_m5dev.py
  (dev :4631 on the merged tree; copies to .tune/m5*.py). qa/feelwyrm.mjs = ch6 Dune Wyrm vs boss
  bar / arrival / beat — all ok, shots ch6-wyrm-*.jpg. Report "Five-way trial merge" section.

- round 12: bonus coins fly horn → gold counter (wave bonus + early call; fx/coinFlight.ts,
  hud.goldScreenInto/tapGold, playCoinLand) abfba973; QA qa/feelcoins.mjs via
  `sky-heavy timeout 1200 python3 .tune/dev.py qa/feelcoins.mjs` (ok: 4 coins land, early call 3,
  reduced motion 0) 4a8d7ad7. Merge check: only the known damageNumbers2d x perf conflict.
  Shots dir 7.1 MB of 8 — little room left for more stills.
  Fast gate green at 3aea2fd2 (tsc, lint, vitest 212/2542, build). Round 12 closed; backlog
  otherwise done (same verdict as round 9).

- round 13: status marks — dizzy stars on stunned foes (fx/stunStars.ts, b47289c1) + flame tongues
  on burning foes (fx/burnFlames.ts, b98d9593), one pool scan in FeelFx.updateStatusMarks, art
  height via new `artHeight` dep in game2d. QA `qa/feelstun.mjs --mode=stun|burn` via
  `sky-heavy timeout 1200 python3 .tune/dev.py qa/feelstun.mjs ...` (all ok). Fast gate green
  (214/2549, build). Merge check: only the known damageNumbers2d x perf conflict. Shots 7.2 MB.
  Report section "Round 13 additions".
- round 14: castle smoke as lives fall (fx/castleSmoke.ts 15023f29 + own plume pool fx/smokePlume.ts
  ebfd3477; QA qa/feelsmoke.mjs via `sky-heavy timeout 3000 python3 .tune/smokeqa.py` = 4 variants,
  all ok). Sibling heads unchanged (perf e9414a8c, simperf b98a8ba5, foes 044b9317, tower bd1381cf):
  merge check = only the known damageNumbers2d x perf conflict. Shots 7.3 MB. Report "Round 14".
- round 14: gate under threat (fx/gateThreat.ts 28ff253a + ring outside the arch 0bc4775e;
  SoundManager.playGateAlarm; QA qa/feelgate.mjs i01 + i45 reduced, ok). Shots 7.4 MB.
  Full gate driver `.tune/gate_full.py` (tsc, lint, vitest, 4 sims, build; run under one sky-heavy).
- round 14 FULL gate GREEN after 0bc4775e (vitest 217/2567, all 4 sims PASS, build) ~10:30 UTC.
  Next round: only clearly valuable feel items; else BACKLOG BİTTİ.
- round 15: wave-rhythm call-outs (fx/waveRhythm.ts, f64962ac + spacing 06ad33bb): sky wave /
  horde / halfway beats on the existing centre call-out, RHYTHM_GAP 3, stinger yields under any
  call-out (FeelFx.yieldStinger). QA `sky-heavy timeout 1500 python3 .tune/dev.py qa/feelrhythm.mjs
  --island=i01 --expect=7:Flyers,10:Final` (+ i25 TR 7:yarısı,12:Son) ok. Fast gate green at
  f64962ac (218/2574, build); merge check = only known damageNumbers2d x perf. Calibration script
  `.tune/rhythm.ts` (python3 .tune/run.py npx tsx .tune/rhythm.ts). Report "Round 15 addition".
- round 15 FULL gate GREEN at 3276cf71 (vitest 218/2575, all 4 sims PASS, build) ~11:20 UTC.
- round 17: boss footfalls (fx/bossSteps.ts a9470c0b + own-trail exclusion c6ff4236: Glacier
  Warden, ch6 dune_wyrm/wyrm_coil by string): dust per stride paced by road walked, thud every 2nd
  step (playBossStep, 420 ms). QA `sky-heavy timeout 1500 python3 .tune/dev.py qa/feelsteps.mjs`
  (i24 0.67 s/step, i45 0.89, 0 frozen) — NOTE `__p0.replay.step(1)` = one 0.1 s frame, count
  ticks with replay.probe. Merge check: only known damageNumbers2d x perf. Report "Round 17".
- round 17: "3, 2, 1" countdown ticks (fx/countdownTicks.ts, f13297d6; playCountdownTick; game2d
  HUD sync hook + `countdown` in debugState). QA `qa/feelcount.mjs` (--manual=1 forces auto-wave
  off via replay.probe): 3 ticks per 12 s countdown, 0 for auto-wave gaps / frozen.
- round 17 FULL gate GREEN at 06d7e5c4 (vitest 220/2588, all 4 sims PASS, build) ~11:35 UTC
  (log .tune/gatefull17.txt). Shots 7.39 MB of 8. Next round: only a clearly valuable feel item,
  else BACKLOG BİTTİ.
- still unmarked (checked, left): enemy slow has the specials' frost tint already; marks have the
  hero reticle; frozen = ice tint. Hit numbers for burn ticks exist.

## Next (optional; core deliverable complete)
- (round 7 closed green: vitest 207 files / 2517 passed, lint, tsc, build)
- remaining ideas are marginal (boss bar shield overlay, damage-type colours need a sim event field
  = out of scope); next round: if nothing clearly valuable, write BACKLOG BİTTİ.
- re-run feelshots after the ch6 branches merge (200+ foe waves) to see load thinning live — not possible on this branch alone
- If nothing else adds value: write BACKLOG BİTTİ.
- Round 9 verdict: BACKLOG DONE. Every eventBus event has a render/audio answer (the 5 without one
  are 3D-only or non-visual); Sun Lens sounds are sky6-tower's (done there); fly-to-counter gold,
  damage-type colours and menu clicks stay open on purpose (reasons in the report). Later rounds:
  only re-run `.tune/m5.py` + `.tune/m5gate.py` if a sibling head moves, else end the round.

## Decisions
- New code under `src/render2d/fx/`; hooks in game2d.ts (the run scene; battle2d.ts is the lazy loader).
- Slow-mo = render-side time scale on dt fed to the fixed-step stepper (sim ticks identical → replays/hashes unaffected).

## Known issues / blockers
(none)
