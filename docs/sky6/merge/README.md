# sky6-foes × sibling branches — merge notes (prepared on hermes, 2026-12-03)

Trial merges were run with `git merge-tree --write-tree` (no worktree touched) against the sibling
branch heads present on hermes. Last refresh: 2026-12-03 ~07:30 UTC (round 5):

| other branch (head) | result |
|---|---|
| `hermes/sky6-tower` (80c1b01c) | clean |
| `hermes/sky6-perf` (84a22215) | clean |
| `hermes/sky6-feel` (026dd323) | clean |
| `hermes/sky6-simperf` (b98a8ba5) | **conflicts** in `src/sim/enemySystem.ts` (6 hunks) and `src/sim/entities.ts` (2 hunks) |
| `codex/ch6-isles`, `codex/waves` | not on hermes — not checked |

The resolved files and the patch below are for simperf **b98a8ba5** (its round 4: V8 map warm-up in
`entities.ts`, split `pickTarget`, deferred spawns queued straight into `pass2Actors`). They were made by
carrying the earlier resolution (for 87c7baac) onto b98a8ba5 with `git merge-file` (0 conflicts) and
re-verified (below). If simperf moves again: `git merge-file <old resolved> <old simperf> <new simperf>`
does the same, then re-run the checks.

## sky6-simperf: why a plain "take both" is NOT enough

sky6-simperf moved the body of `applyDamage` into `applyDamageCore` (also used by the new
`applyDamageFast`, which projectiles / combat now call) and replaced the per-type `if/else` dispatch
of the abilities pass with integer tags (`pass1Kind` / `pass2Kind`) assigned at spawn. If the
conflicts are resolved by keeping the simperf side, the code still compiles but chapter six silently
breaks:

- the Glasswing cap and the Dune Wyrm coil guard vanish (no `shapeDamage` in `applyDamageCore`);
- a struck Mirage counts as a kill (gold 0, but kill events / kill credit / item on-kill hooks);
- Mirage Dancers never cast (no pass-2 tag for the `mirage` ability, so they are never queued).

## The resolution (verified)

Files: `simperf-resolved-enemySystem.ts.txt`, `simperf-resolved-entities.ts.txt` (complete resolved
files) and `simperf-resolution.patch` (= the resolved files diffed against the **simperf** side, i.e.
"chapter six on top of simperf"). In words:

1. `entities.ts`: keep both field groups (`linkUid/linkIndex/linkedAlive/linkLimit` and
   `pathSeg/pass1Kind/pass2Kind/holdCost`), in the interface and in `createEnemyEntity`.
2. `enemySystem.ts`
   - add `const PASS2_MIRAGE = 11;` and `if (kind === 'mirage') return PASS2_MIRAGE;` in
     `computePass2Kind`; add `case PASS2_MIRAGE: this.sunspire.updateMirage(actor, dt); break;` to the
     `stepAbilitiesPass` switch;
   - constructor: keep `this.sunspire = new SunspireFoes({...})` **and** `this.pass2Actors = ...`;
   - `applyDamage`: take simperf's two-line wrapper; inside `applyDamageCore` add, right after the
     Hunter's Mark line,
     `if (entity.type === 'glasswing' || entity.type === 'dune_wyrm') reduced = this.sunspire.shapeDamage(entity, reduced);`
     and set `_dmgOut.killed = entity.type !== 'mirage_double';` in the `hp <= 0` branch;
   - `update`: `this.sunspire.refreshLinks();` before simperf's guarded `tickFrostPatches` line;
   - movement pass: simperf's `PASS1_SOVEREIGN` line, then the chapter-six `beforeMove` block; the step
     becomes `const stepDist = ...; const prevDist = e.dist; e.dist += stepDist;` + the `linkUid`
     `clampMove/afterMove` block + `e.walkPhase += stepDist * 3.4;`.

Verification on the merged tree with simperf b98a8ba5 (overlaid in the sky6-foes worktree, then
restored; round 5):
- `npx tsc --noEmit` ✔, `npm run lint` ✔;
- full `npx vitest run --maxWorkers=2`: **202 files, 2539 passed, 2 expected fail** (incl. simperf's
  `simCapacityStress` and all chapter-six tests);
- **per-tick `computeSimStateHash` identical** for i40 with Dusk Hounds swapped for Mirage Dancers
  (greedy, late Normal kit; 31 081 ticks), sky6-foes alone vs merged — and `.tune/ch6probe.ts` (all
  19 swap scenarios, incl. the Dune Wyrm in the i45 finale) prints byte-identical output on both trees.
- (Same checks were green for the earlier simperf head 87c7baac: 202 files / 2537 passed.)
- `createEnemyEntity` keeps the four chapter-six link fields next to simperf's dispatch tags, so the
  pooled-entity shape stays one hidden class; `linkLimit` starts as `Infinity` (already a double),
  the other three are small ints, so simperf's warm-up block needs no chapter-six lines.

## All five hermes branches together (round 5)

Chain merged without touching any ref (`git merge-tree` + `git commit-tree`): sky6-foes 915a875a +
tower 80c1b01c + perf 84a22215 + feel 026dd323 (all clean) + simperf b98a8ba5 (the same two files
conflict). sky6-tower adds 28 lines to `entities.ts` (Sun Lens beam fields on towers), so for the
five-way tree `entities.ts` = `simperf-resolved-entities.ts.txt` **plus tower's lines** (they merge
without conflict: `git merge-file` of the resolved file with sky6-foes' and the four-way tree's
`entities.ts` gives 0 conflicts); `enemySystem.ts` = `simperf-resolved-enemySystem.ts.txt` as is (no
other branch touches it). Overlaid in the sky6-foes worktree, then restored:
- `npx tsc --noEmit` ✔ · `npm run lint` ✔
- full `npx vitest run --maxWorkers=2`: **209 files, 2600 passed, 2 expected fail, 0 skipped** — so
  sky6-tower's `tests/sim/sunlensCh6Foes.test.ts` (which skips itself until the chapter-six foes exist)
  ran for real and passed;
- `.tune/ch6probe.ts` output byte-identical to sky6-foes alone.

Suggested merge order for the integrator: tower, perf, feel (clean, any order), then simperf with the
two resolved files above (adding tower's `entities.ts` lines if tower went in first — `git` keeps them
in the non-conflicting part of the file; only check the two conflict regions).

## Found on the way (fixed on sky6-foes, 4b62cdae)

The first merged probe diverged from sky6-foes alone at tick 2 577 of that run: the hero grabbed the
Mirage Dancer instead of its fresh Mirage. Cause: a Mirage is cast in the abilities pass, after the
spatial hash is built, and was never inserted (the boss's mites, Glacier Warden beetles and escorts
are). sky6-foes' hero scanned the pool and saw it; simperf's hero looks foes up in the hash and did
not. Fix on sky6-foes: `SunspireHost.insertHash` — the Mirage joins the hash the tick it appears
(towers see it at once too). Test: "a fresh Mirage joins this tick's spatial hash at once".
The resolved file above already contains the `insertHash` host line.

## Other notes for the integrator
- simperf's `waveSystem.ts:188` note (endless / long ch6 waves) is theirs; sky6-foes only adds a
  3-line chapter-six spotlight hook in `buildEndlessWaveDef` (merges cleanly).
- `src/sim/replay.ts`: both sides add hash lines only when present (sky6-foes: link fields;
  simperf: `pendingSpawnCount`), auto-merged, old replays unaffected.
