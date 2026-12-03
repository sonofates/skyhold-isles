# PROGRESS — sky6-tower (Sun Lens / `sunlens`)

Branch `hermes/sky6-tower` (base `7154008b` art-2d). Deadline 16:00 TR. Final report: `docs/sky6/sky6-tower.md`.

## Decisions
- `sunlens` is `only2d: true` (like barracks): 3D lists (`TOWER_TYPES`) stay unchanged.
- Beam = discrete pulses at `fireRate` (so U15 reload quantization, Beacon haste, Workshop, Overcharge
  all apply via `cooldownTimer`); ramp is sim-time based (dt on same target), resets on retarget/loss.
  Flat armor applies per pulse, so the beam carries its own `armorPierce`.
- Unlock: per island, deterministic, no save dependency: sunlens placeable iff the level sits at/after
  `i46` in `CAMPAIGN_ORDER` (or the level id is not in the campaign: debug/test levels). This covers
  campaign, endless, daily, challenges ("only after the player reached i46" holds automatically).
- ch6 chapter entry + i18n added byte-for-byte from the shared facts (needed for CAMPAIGN_ORDER).

## Plan / status
- [ ] 1 data: TowerType, TOWER_DEFS.sunlens, stat fields, SPECIALIZATIONS (prism / flare + abilities)
- [ ] 2 sim: beam in CombatSystem, tower beam state (optional, hashed only when present), events
- [ ] 3 unlock rule (world + build ring), coach hint / New badge at i46
- [ ] 4 UI: ring entry, tooltip/stat rows, pips, tier-IV card, codex page, i18n EN/TR, hotkey order
- [ ] 5 render: beam layer (core+glow, shimmer at high ramp, ramp indicator, low tier), placeholder art (manifest fallback)
- [ ] 6 balance: campaignKit sunlens from i46, tower sim/test (ramp math, boss vs swarm)
- [ ] 7 gate + docs/sky6/sky6-tower.md + screenshots

## Known issues / blockers
(none yet)
