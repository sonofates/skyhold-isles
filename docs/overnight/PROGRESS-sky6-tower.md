# PROGRESS — sky6-tower (Sun Lens / `sunlens`)

Branch `hermes/sky6-tower` (base `7154008b` art-2d). Deadline 16:00 TR. Final report: `docs/sky6/sky6-tower.md`.

## Decisions
- `sunlens` is `only2d: true` (like barracks): 3D lists (`TOWER_TYPES`) stay unchanged.
- Beam = discrete pulses at `fireRate` 2.55 (2.5 real/s, 24 ticks) so U15 quantization, Beacon haste,
  Workshop, Overcharge apply via `cooldownTimer`. 2.55 chosen because it keeps the Overcharge / Beacon
  real-gain ranges shown in UI text unchanged (5 or 5.5 widened "60–66%" to "57–66%").
  Ramp is sim-time (dt on same target), resets on retarget/loss/stun/targeting change. Beam is sticky
  (does not jump to a "better" target). Flat armor per pulse; the beam carries `armorPierce`.
- Unlock: `src/data/towerUnlock.ts` `towerUnlockedOn(type, levelId)`: sunlens only at/after `i46` in
  `CAMPAIGN_ORDER`; ids not in the order compare by island number (i46+ ok); non-campaign ids allow all.
  Same rule in every mode (campaign/endless/daily/challenges) => no save dependency, replays OK.
- ch6 chapter entry NOT added on this branch (it broke ~25 chapter-flow/ending/steam tests owned by
  sky6-foes). The unlock rule works with or without it.
- Placeholder art: manifest `towers.sunlens` with tiers `tower-sunlens-t{1,2,3}.webp` (missing) +
  fallback `beacon` tinted `#ffd27a`; portraits `specializations/prism.webp` / `flare.webp` are tinted
  copies of horizon/tailwind (generated, to be replaced by codex/ch6-isles art with the same names).
- QA: `qa/sunlensshots.mjs` via `qa/withDev.py --port=4621` (dev server, route-rewrites the unlock to l1c).

## Numbers (towers.ts)
T1 115g dmg13 r5.0 pierce4 ramp0.5/s max+2.0 | T2 110g dmg17 r5.4 p6 0.6 +2.4 | T3 175g dmg22 r5.8 p8 0.7 +2.8 searing
Prism 210g dmg15 3 beams max+1.2 (facets 100g → +1.8) | Flare 220g dmg26 max+3.2 flare 90/r2/2s (corona 110g → 150/r2.6)

## Status
- [x] 1 data (+ i18n data EN/TR, codex lore, icons, 3D type-completeness records)
- [x] 2 sim beam + hash only when present + tests/sim/sunlens.test.ts (16 tests)
- [x] 3 unlock rule (world + ring hides locked), new-tower tip (towerHint2d.ts) + ring "New tower!" line
- [x] 4 UI: ring, pips (Damage=full-heat DPS, Range, Heat), tier-IV stat rows, codex heat line, audio cue
- [x] 5 render: sunBeamLayer.ts (core/glow/haze/heat ring/impact; low tier core only; reduced motion no flicker), flare FX
- [ ] 6 balance: campaignKit sunlens from i46 (+ boss vs swarm sim script)
- [ ] 7 gate + docs/sky6/sky6-tower.md

## Known issues / next
- Full vitest after the ch6 revert not re-run yet in full (targeted files pass).
- Possibly: keyboard/gamepad ring order check, TR screenshots, tests for towerHint2d pure fns + beamHeat.
