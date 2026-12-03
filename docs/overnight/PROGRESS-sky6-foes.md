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

- 2D visuals (specialFx bursts + enemySpecials looks), zoo specials (wyrm at 36/42 s), qa/ch6zoo.mjs
  (uses cached chromium_headless_shell; `npm install --no-save playwright happy-dom` needed after npm ci),
  shots docs/sky6/shots/sky6-foes/zoo-{coils,molt}-1280x800.jpg.
- 5f48d980 docs/sky6/sky6-foes.md (section 7 has placeholder GATE_RESULTS to fill) + foe-art-needs.md.
- Gate part 1 (round 1, 04:10 UTC): tsc ✔, lint ✔, vitest 2528 passed / 2 expected fail ✔.

## Next (ordered)
6. Gate part 2: /tmp/sky6foes_gate.py balance difficulty items heroes build (logs /tmp/sky6foes_gate_*.log);
   base compare: python3 /tmp/sky6foes_base.py --run (base tree in /tmp/sky6foes_base) → IDENTICAL expected.
   Fill GATE_RESULTS in docs/sky6/sky6-foes.md. (If /tmp scripts are gone: recreate from this file.)
7. Extra value ideas: sim:balance ch6 metrics line (informational, prints only for ch6 islands);
   double-check world map with an empty ch6 page (browser) — tab shows fogged/0 islands?

## Known issues / blockers
- none yet
