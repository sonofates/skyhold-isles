# sky6-foes × sibling branches — merge notes (prepared on hermes, 2026-12-03)

Trial merges were run with `git merge-tree --write-tree` (no worktree touched) against the sibling
branch heads present on hermes:

| other branch (head) | result |
|---|---|
| `hermes/sky6-tower` (93e63c78) | clean |
| `hermes/sky6-perf` (3e76d68c) | clean |
| `hermes/sky6-simperf` (87c7baac) | **conflicts** in `src/sim/enemySystem.ts` (5 hunks) and `src/sim/entities.ts` (2 hunks) |
| `hermes/sky6-feel` | branch head was still the base on hermes — not checked |
| `codex/ch6-isles`, `codex/waves` | not on hermes — not checked |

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

Verification on the merged tree (overlaid in the sky6-foes worktree, then restored):
- `npx tsc --noEmit` ✔, eslint on the three sim files ✔;
- full `npx vitest run --maxWorkers=2`: **202 files, 2537 passed** (incl. simperf's
  `simCapacityStress` and all chapter-six tests);
- **per-tick `computeSimStateHash` identical** for i40 with Dusk Hounds swapped for Mirage Dancers
  (greedy, late Normal kit; 31 081 ticks), sky6-foes alone vs merged — and `.tune/ch6probe.ts` (all
  19 swap scenarios) prints the same numbers on both trees.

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
