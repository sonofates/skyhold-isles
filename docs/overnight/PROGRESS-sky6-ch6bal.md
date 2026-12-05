# PROGRESS — sky6-ch6bal (Chapter 6 waves + balance)

Branch `hermes/sky6-ch6bal` (base `sky6/integration` 8c37ad9e). Deadline 09:00 TR (06:00 UTC).

## Round log
- R1 (2026-12-05 18:05 UTC): read docs, npm ci, writing plan.

## Plan / checklist
- [ ] 1. Author real ch6 waves (i46–i54) with mirage (i47 w4), glasswing (i50 w5), dune_wyrm (i54 last wave, lane 0, glasswing escort, defeatOnStoryLeak)
- [ ] 2. Rhythm profiles for i46–i54 in CAMPAIGN_RHYTHMS (18–22 waves, rising)
- [ ] 3. Subtitles EN/TR for i47/i50/i54
- [ ] 4. ch6 balance windows (islandLossWindow) + tune enemyHpScale/waves
- [ ] 5. sim:difficulty / sim:items / sim:heroes pass
- [ ] 6. Browser QA shots i47/i50/i54 (port 4691)
- [ ] 7. docs/sky6/sky6-ch6bal.md + full gate

## Decisions
- (none yet)

## Known issues
- Base: sim:balance fails i51 (3 lives left, window 6-13) and i54 (12, window 4-11).

## Tools
- `.tune/` is gitignored — throwaway probes live there.
