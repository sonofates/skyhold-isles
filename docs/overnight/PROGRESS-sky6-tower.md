# PROGRESS — sky6-tower (Sun Lens / `sunlens`)

Branch `hermes/sky6-tower` (base `7154008b` art-2d). Deadline 16:00 TR. Final report: `docs/sky6/sky6-tower.md`
(numbers, decisions, gate lines, art file names, screenshots — keep it current).

## Decisions (details in the report)
- `sunlens` only2d; beam = pulses on the reload clock (fireRate 2.55 → 2.5/s real; keeps Overcharge/Beacon gain texts);
  heat = sim-time on same foe; sticky beam; reset on loss/stun/targeting change; state `TowerEntity.beam` hashed only when present.
- Unlock `src/data/towerUnlock.ts`: i46+ in CAMPAIGN_ORDER, every mode; ids not in order compare by number; non-campaign ids allow all.
- ch6 chapter entry NOT on this branch (broke sky6-foes-owned chapter tests); unlock works either way.
- Placeholder art via manifest fallback (tinted beacon) + generated prism/flare portraits; rings "auto".
- Kit: `withSunLens` in scripts/lib/specializationBuilds.ts (i46+ only; Ballista near road → Sun Lens + Flare/Corona).
- Phone: layoutRadial fallback when a ring can't clear the HUD (fewest covered medallions).

## Status
- [x] data, sim, unlock, tip, ring, pips, tier-IV rows, codex, i18n EN/TR, audio cue
- [x] beam renderer (sunBeamLayer.ts) + flare FX + low tier / reduced motion
- [x] balance retune (scripts/sunlensCompare.ts) + kit + tests (sunlens, sunlensKit, sunlensUi)
- [x] full gate green at d8c910ad (tsc, lint, vitest 202 files, sim:balance/difficulty/items/heroes, build)
- [x] phone ring fix (31b4c347) — render tests re-run green
- [x] TR QA shots, codex QA step, codex 'New in Chapter 6' note, full-heat flash, heat as +% text, kit fallback
- [x] final full gate green on 57323f62 (see report); independent code review: no defects

- [x] round 6: ch6-foes test committed (green on trial merge with hermes/sky6-foes);
      trial merges (python /tmp driver: git merge-tree + archive into /tmp, node_modules symlink):
      tower+foes+feel+perf → tsc 0, vitest 208 files green. tower+simperf → text clean but tsc TS2552
      (`stats` local gone) → fixed in 2ab4a149 (hook keys on type, SunBeamSystem reads towerStats).
      tower+simperf after fix: vitest green. Browser QA on tower+foes+feel(026dd323)+perf(84a22215): all OK
      after fixing the QA (flare step silently missed full heat: pulses one-shot l1c grunts → pad HP).
      Newer perf (00dda9c4) / feel (6407c7db): tower merges clean + tsc 0 with each; feel↔perf conflict
      (damageNumbers2d.ts) is theirs. Drivers: /tmp/sky6tower_combo.py, /tmp/sky6tower_mergecheck.py.
- Considered, not changed: Strongest ties go to the foe nearest the goal (shortest dwell for a beam);
  rare after first damage, shared targeting code, ch1–ch5 untouched → left as is.

- [x] round 9: sims + build re-run on 23b0b29b (after the CombatSystem hook moves) — all green, report updated.
      sky6-foes did a five-way trial merge incl. this head (044b9317 report); feel 1d65753b only adds fx files.

## Remaining / for the merge
- All deliverables done; report `docs/sky6/sky6-tower.md` is final (numbers, decisions, gate, art names, shots).
- Not done on purpose: ch6 chapter entry (chapter-flow branch), painted art (codex/ch6-isles), ch6 wave tuning.
- Pad: ring navigation is generic over token positions (game2d.ts padTargets), so the 9th token is reachable; not browser-tested with a pad.
