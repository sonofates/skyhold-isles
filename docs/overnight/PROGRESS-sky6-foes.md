# PROGRESS — sky6-foes (branch hermes/sky6-foes, base art-2d 7154008b)

Deadline 16:00 TR (13:00 UTC). Runner pushes after each round. Heavy cmds via `sky-heavy`.
Preview port 4611. Node 22 already on PATH. Bash restrictions: see memory hermes-bash-restrictions
(no heredocs/loops/redirects; python drivers in /tmp with unique names `/tmp/sky6foes_*.py`).

## Design decisions (round 1, fixed — do not re-litigate)
- **Foe A `mirage` — Mirage Dancer / Serap Dansçısı** (ground, introduce on i47). Every 6 s (first 2.5 s)
  casts a `mirage_double` (Mirage / Serap, `partOf: 'mirage'`) 1.6 units AHEAD on its lane: 35 % of the
  dancer's HP, armor 0, no reward, no lives, no kill event, fades after 4 s (or at the goal). Doubles
  draw "first" targeting → wasted shots; breaks sunlens ramp. Max 2 doubles alive per dancer.
- **Foe B `glasswing` — Glasswing / Camkanat** (flyer, introduce on i50). Glass wings: no single hit
  takes more than 8 % of its max HP (cap after armor/mark). Big single shots are wasted, many small hits
  and beams work. `glassGlance` event when a hit is capped.
- **Boss `dune_wyrm` — Dune Wyrm / Kum Ejderi** (only i54) + 3 `wyrm_coil` (Wyrm Coil / Ejder Halkası,
  `partOf`). Coils spawn with the head and trail it (clamped ≥ spacing behind the leader). Head takes
  −25 % damage per living coil (all 3 = −75 %). At 50 % head HP: "molt" — regrows one broken coil and
  summons 2 Mirage Dancers (bossPhase 1). Head gone (killed/leaked) → coils crumble (no reward/lives).
- Chapter flow: `campaignFinaleId()` stays the ENDING island = ch5 finale i45 (ending + credits +
  campaign card play there, old saves keep `campaignComplete`). Ch6 is a post-ending frontier: after the
  campaign card, the ch6 title card shows with a "new horizon" kicker. Campaign card replaces the
  ENDING chapter's done card (not "last chapter").
- No new Steam achievement IDs (owner-gated) — proposal only in docs.
- Island files i46–i54 are NOT on this branch (codex/ch6-isles) → foe introduction documented, not wired.

## Done (commits on hermes/sky6-foes)
- 9f637dbd ch6 chapter entry + flow (ENDING_CHAPTER_ID=ch5, isPastEnding, new-horizon kicker, campaign
  card horizon nudge, campaign tally = story campaign only), story i46–i54 TR/EN (storyBeats, no art),
  tests/ui/chapterSixFlow.test.ts; chapter/ending/steam tests tolerate ch6 slots w/o islands;
  desktop/achievements.json STARS_ALL_ISLANDS "46" -> "55".
- 5657c86d foes: data/types/melee/events/entity link fields, src/sim/sunspireFoes.ts (+hooks in
  enemySystem), hash, codex/icons/TR/hints/sound/3D shard colours, endless ch6 spotlight (waveSystem
  3-line hook), manifest placeholders, tests/sim/chapterSixEnemies.test.ts.
- 8d3e2db4 3D figurines, QA-bot invariants + ch6 endless check, saveSweep pending-slot tolerance,
  enemyUnblocked on silent release. Full vitest was green after this (2529 tests) except fixed items.

## Next (ordered)
4. 2D visuals (enemySpecials/specialFx): mirage shimmer/alpha, cast trail, fade puff; glass glance
   spark; wyrm coil guard glint + molt burst + crumble dust; debugScenes zoo specials; debugState fx.
5. docs/sky6/sky6-foes.md + docs/sky6/foe-art-needs.md; zoo shot (qa/ch6zoo.mjs, port 4611).
6. Full gate (tsc, lint, vitest, sim:balance, sim:difficulty, sim:items --workers=2, sim:heroes, build).
7. Extra value: wave-intro docs for i47/i50/i54, sim:balance ch6 metrics line (informational).

## Known issues / blockers
- none yet
