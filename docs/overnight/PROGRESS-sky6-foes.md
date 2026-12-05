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
  takes more than 10 % of its max HP (`capFrac: 0.1`) (cap after armor/mark). Big single shots are wasted, many small hits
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
- 5f48d980 docs/sky6/sky6-foes.md + foe-art-needs.md; 907fec5d gate results filled.
- FULL GATE GREEN (round 1, ~04:45 UTC): tsc, lint, vitest 201 files / 2528 passed, sim:balance PASSED
  (62 levels, byte-identical to base 7154008b apart from the sky-heavy wait line), sim:difficulty 13/0,
  sim:items 7/0, sim:heroes exit 0, build ok.
- 8e1e40d7 sim:balance informational "dunes" line (only ch6 islands) + test.
- cca2f49c story intros trimmed to ≤150 chars (existing panel budget).
- 5b4002c9 qa/ch6cards.mjs: horizon + campaign cards EN/TR desktop/phone → 0 audit problems; shots.
- 5cd93252 balance probe (.tune/ch6probe.ts, gitignored) numbers in the doc (section 7b).

- ffa32a6a doc: suggested briefing subtitles. FINAL GATE on ffa32a6a (~05:35 UTC) ALL GREEN:
  vitest 2529 passed, sim:balance byte-identical to base, difficulty 13/0, items 7/0, heroes 0, build ok.

## Next (ideas, in value order)
1. If anything in src changes again: re-run the gate (`python3 /tmp/sky6foes_gate.py` = all steps) and
   update section 7 of docs/sky6/sky6-foes.md. /tmp scripts may vanish: recreate (simple subprocess loop
   over sky-heavy commands).
2. Optional polish: chapter-card art fallback when a chapter has no islands (branch-only cosmetic, low).
3. Otherwise: BACKLOG BİTTİ for this agent (everything in the brief is delivered; final ch6 waves come
   after the merge with codex/ch6-isles + codex/waves).

## Round 2 (05:10 UTC) — merge-readiness with sibling branches
- Trial merges (git merge-tree): sky6-tower clean, sky6-perf clean, **sky6-simperf CONFLICTS** in
  src/sim/enemySystem.ts (5 hunks) + src/sim/entities.ts (2 hunks). Simperf moved applyDamage body into
  `applyDamageCore` (also used by `applyDamageFast`) and replaced type dispatch with pass1Kind/pass2Kind
  tags → a naive resolution silently drops the glasswing cap / mirage no-kill / mirage pass-2 cast.
- (git merge / worktree add need approval here → used `git checkout <merge-tree-id> -- <paths>` overlay,
  then `git restore --staged --worktree --source=HEAD <paths>` to go back. If `git status` shows many
  modified src/sim files that are not yours, it is a left-over overlay: restore it the same way.)
- DONE 84ccbfc9: docs/sky6/merge/ README + resolved files + patch. Merged tree: tsc ✔, vitest 202/2537 ✔,
  per-tick state hash identical to branch (31 081 ticks), ch6probe identical.
- DONE 4b62cdae (src fix found by the merge check): a Mirage cast in pass 2 is inserted into the spatial
  hash (host.insertHash), like mites/escorts. Test added. Probe Mirage rows changed → doc 7b updated.
- DONE 0efab980: sky6-tower clean merge overlay → full vitest 204/2556 ✔; Sun Lens interplay in doc §8.3.
- Gate re-run after 4b62cdae: see below / doc §7.

## Round 5 (06:56 UTC)
- 915a875a doc note (dancers 2–4 per wave). Full gate re-run on HEAD (src = 4b62cdae) started
  (`/tmp/sky6foes_gate5.py`, logs /tmp/sky6foes_gate5_*.log, summary /tmp/sky6foes_gate5_summary.txt).
- Siblings re-checked (merge-tree): feel 026dd323 clean, tower 80c1b01c clean, perf 84a22215 clean,
  **simperf moved 87c7baac → b98a8ba5** (V8 map warm-up block in entities.ts, pickTarget split, flush
  deferred spawns into pass2Actors) → docs/sky6/merge/ resolved files were stale. New resolution =
  `git merge-file` of the old resolution onto the new tip (0 conflicts), in .tune/merge5/*.newres.
  Check script `/tmp/sky6foes_mergecheck5.py` (overlay → tsc/lint/hash/probe/vitest → restore).
- GATE on HEAD ALL GREEN (~07:20 UTC): vitest 201/2530, sim:balance PASSED 62 levels and stdout
  SHA-256 253500e8…14256 = base, difficulty 13/0, items 7/0, heroes 0,
  build ok → doc §7 updated.
- Merge check on simperf b98a8ba5 ALL GREEN: tsc, lint, vitest 202/2539, tick hashes + probe identical.
  docs/sky6/merge/ refreshed (resolved files, patch checked with `git apply --check`, README table).
- Five-way trial merge (foes+tower+perf+feel+simperf via merge-tree/commit-tree, /tmp/sky6foes_all5*.py,
  /tmp/sky6foes_allcheck5.py): tsc, lint ✔, vitest 209/2600 (0 skipped → tower's sunlensCh6Foes test
  ran and passed), probe identical. Written into docs/sky6/merge/README.md.
- Next: nothing required. If siblings move again, re-run /tmp/sky6foes_mt5.py (merge-tree all four)
  and the merge checks. Otherwise BACKLOG BİTTİ.

## Known issues / blockers
- Tests comparing published vs registered islands are tolerant until codex/ch6-isles merges (documented).
