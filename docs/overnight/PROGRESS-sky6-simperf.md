# PROGRESS — sky6-simperf (hermes/sky6-simperf)

Branch: `hermes/sky6-simperf` (base `7154008b` on `art-2d`)

## Done
- **Baseline capture (before any `src/sim/**` edits):**
  - Captured stdout baselines for `npm run sim:balance`, `npm run sim:difficulty`, `npm run sim:heroes`, `npm run sim:items -- --workers=2` (all PASSED on base).
  - Built headless Node sim benchmark [`scripts/benchSim.ts`](../../scripts/benchSim.ts) and wired `npm run bench:sim` (`node --expose-gc --import tsx scripts/benchSim.ts`) covering 5 heaviest campaign islands (`i13`, `i16`, `i24`, `i36`, `i45`), Endless to wave 40 (`i16`, `i45`), and an aggressive overlapping early-call stress scenario (`i16-overlap-w40`, hitting 360/360 live enemies) — reports tick latency (`mean`/`p50`/`p95`/`p99`/`max`), GC counts & pause ms (`PerformanceObserver` `'gc'`), heap allocations (`MB`, `B/tick`), peak live foes/projectiles/burn zones/frost patches, and `computeSimStateHash`.
  - Recorded baseline `bench:sim` (live-like & `--muted`):
    - Total (312,791 ticks): `16,911.6 ms` (`avg 0.0541 ms/tick`, worst `p95 0.326 ms`, `GC 490.2 ms`, `alloc ~11,447.2 MB`).
    - `i16-overlap-w40` (peak 360 foes): `3,121.9 ms` (`p50 0.239 ms`, `p95 0.326 ms`, `203 GCs / 92.8 ms`, `alloc 2,387.6 MB` = `177,381 B/tick`).
    - `i16-endless-w40`: `8,760.4 ms` (`p50 0.048 ms`, `p95 0.225 ms`, `403 GCs / 265.5 ms`, `alloc 5,635.0 MB` = `52,676 B/tick`).
- **Commit `443ed384`**: Added `scripts/benchSim.ts` + `npm run bench:sim`.
- **Commit `12eef44d`** — Pool capacity hardening & stress tests:
  - Found silent mid-wave foe loss at 360/360 pool capacity (`splitter` dying at 360/360 failed to spawn both hatchlings because `releaseAtActivePos` ran after `spawnSplitChild`; `carrier` raiders, `eclipse_sovereign` 2nd Shadow Half & Dusk Hounds, `tempest` mites, `glacier_warden` beetles, `boss` escorts dropped silently when pool was full).
  - Added bounded FIFO ring buffer (`MAX_DEFERRED_SPAWNS = 512`) in `EnemySystem` that activates **only** when `pool.acquire()` returns `null` during mid-wave spawns, flushes into freed slots at the end of Pass 1, feeds `SimWorld.getActiveEnemiesFn` (`activeCount + pendingSpawnCount`), clears on skip/end/dispose, and enters `computeSimStateHash` only when `pendingSpawnCount > 0`.
  - Added `tests/sim/simCapacityStress.test.ts` (5 tests: splitter at 360/360, carrier + Eclipse Sovereign split at 360/360, dense overlapping early-called waves hitting 360/360, projectile 240 / burn 14 / frost 24 saturation, Endless w40 overlap determinism).
- **Commit `2375da5e`** — `CompiledPath` optimization:
  - Precomputed flat `Float64Array`s (`xs`, `ys`, `zs`, `cumDists`, `segLens`, `segYaws`, `segAbx`, `segAbz`, `segLenSq`) + 8-segment chunk AABBs for `nearestDist`.
  - Added `sampleWithHint` (O(1) monotonic segment hint + binary search fallback, Smi return index, zero float64 return boxing, no runtime `Math.atan2`) using `EnemyEntity.pathSeg`.
- **Commit `27aa3af8`** — Zero-allocation `SpatialHashGrid` & targeting:
  - Diagnosed V8 `Array.length = 0; push(...)` reallocating backing `FixedArray` on every `spatialHash.query()` (~101 B/call).
  - Added `queryInto(..., Int32Array)`, per-row `Uint32Array` occupancy bitmasks (`clz32`), active cell bounds clamping, sparse `clear()`, and contiguous `posX`/`posZ` caches in `SpatialHashGrid`.
  - Specialized 4 monomorphic targeting loops in `acquireTarget` (`first`, `strongest`, `closest`, `last`) and converted `CombatSystem`, `ProjectileSystem`, `AbilitySystem`, `EnemySystem`, and `SimWorld.findHoveredEnemy` to `Int32Array` + stamp `Uint32Array`s.
  - Added `EventBus.hasListeners()` to skip payload allocations when muted or unlistened.
- **Commit `f0ee03de`** — `EnemySystem` / `CombatSystem` / `TowerEntity`:
  - Split `EnemySystem.update` into monomorphic `stepMovementPass` (with integer `pass1Kind`/`pass2Kind`/`holdCost` tags on `EnemyEntity` and outlined cold death/leak/special helpers) + sparse `stepAbilitiesPass` iterating only active Pass-2 actors.
  - Cached `activeFrostPatchCount` (preserving direct `frostPatches[0]` test mutation compatibility) and fast-pathed `CombatSystem.applyFrostPatches`.
  - Initialized all optional `TowerEntity` fields at creation in `SimWorld.placeTowerInternal` for a single monomorphic V8 Map; split `CombatSystem.fireTower`.
- **Commit `862c9782`** — `GroundGraph` / `SoldierSystem` / `HeroSystem`:
  - Added 4-slot pure clamp cache and sparse binary-heap Dijkstra in `GroundGraph.areNodesLocallyConnected`.
  - Replaced `SoldierSystem` hot `number[]` scratch arrays with `Int32Array`s; skipped redundant full 360-enemy `spatialHash` rebuild in `applyBlockedSpread` whenever no spread enemy crossed a cell boundary (`spatialHash.cellIndex` + `updatePos`).
  - Converted `HeroSystem` hot spatial queries to `Int32Array` + `queryInto`, added `hasActiveHeroHolds` & `hasActiveBurns` fast-paths.
- **Commit `02877df2`** — Fused `SpatialHashGrid.queryInRangeSq`, `insertPose`, and zero-alloc `EnemySystem.applyDamageFast`.
- **Commit `8f8fbb0c`** — Fixed `HeroSystem` active burn tracking (`hasActiveBurns` boolean instead of counter) after `bench:sim` hash check caught a recycled-slot edge case on Mira; all 8/8 benchmark state hashes now match baseline byte-for-byte.
- **Commit `bb21defb`** — Added spy-safe forwarding in `EnemySystem.applyDamageFast` (`this.applyDamage !== DEFAULT_APPLY_DAMAGE`) so `vi.spyOn(world.enemySystem, 'applyDamage')` in `tests/sim/chapterFourEnemies.test.ts` (4 Sledge Warden shield-breaker tests) intercepts hot-loop calls without adding allocations in production.
- **Round 2 profiling & deep optimization pass:**
  - CPU + heap profiling & `--trace-deopt` on `i16-endless-w40` uncovered three major remaining bottlenecks:
    1. `CompiledPath.nearestDist` + `GroundGraph` accounted for **28% of `fixedTick` CPU** (forward chunk scanning never pruned for mid/late-road queries near merge points, linear `nearestNodeIndex`, repeated Dijkstra in `isLocallyConnected`, and ~338 B/call float64 boxing).
    2. V8 float64 argument `HeapNumber` boxing (~117 B/call on 5-float `queryInRangeSq`, ~50 B/call on 3-float `queryInto`, ~50 B/call on `nearestDist`) + double-pass candidate buffer traffic in `acquireTarget`.
    3. ~20+ mid-run `wrong map` TurboFan deoptimizations caused by lazy `Smi → Double` field transitions on pooled `EnemyEntity` / `ProjectileEntity` objects.
  - **Commit `87c7baac`** (`CompiledPath`, `GroundGraph`, `HeroSystem`):
    - Added 2-pass tight-upper-bound chunk pruning to `nearestDist` and zero-boxing `nearestPointInto` + `sampleEntityPose` in `src/sim/path.ts`.
    - Added 8-slot `clampToGroundOut` cache, 2-pass chunked `nearestNodeIndex`, 8-slot `(startIdx, maxGraphDist)` `Uint8Array` reachability cache in `areNodeIndicesLocallyConnected`, and zero-boxing `queryBuf` (`isLocallyConnectedFromBuf`, `clampFromBuf`) in `src/sim/groundGraph.ts`.
    - Converted `HeroSystem` hold tracking to `Int32Array`, added lazy top-K connectivity checks in `applyMeleeHolds`, cheap dominance pruning before `canEngageMeleeTarget`, and pre-sort striker filtering in `updateEnemyStrikesAgainstHero`.
  - **Commit `6ca2ee03`** (`SpatialHashGrid`, `targeting`, `CombatSystem`):
    - Added single-pass fused `SpatialHashGrid.pickTarget` (zero float64 args, zero candidate buffer traffic), `queryBuf` + `queryIntoFromBuf`, `cellIndexOf` / `updatePose`.
    - Inlined angle diff and single `TOWER_DEFS` lookup in `CombatSystem.update`; guarded `beaconPulse` with `hasListeners`.
  - **Commit `d9435494`** (`entities`, `EnemySystem`, `SoldierSystem`, `ProjectileSystem`, `HeroSystem`, `AbilitySystem`):
    - Pre-generalized `EnemyEntity` and `ProjectileEntity` V8 hidden classes (`Smi → Double`) at module load (cut `wrong map` deopts from ~25+ to 4 one-time sites).
    - Converted `SoldierSystem.spreadOrder`/`extraHoldOrder` and `ProjectileSystem.burnTickOrder` to `Int32Array` + insertion sort, switched hot `queryInto` / `sampleWithHint` / `cellIndex` / `updatePos` / `insert` sites to zero-boxing variants, and guarded hot event emits with `hasListeners`.
  - **Commit `6a7b0290`** (`tests/sim/simCapacityStress.test.ts`):
    - Added synthetic **22-wave Ch6-scale** dense multi-lane overlapping stress & determinism test (with Eclipse Sovereign split, >200 peak live foes, exact spawn/kill/leak/split accounting) and `CompiledPath.nearestPointInto` / `GroundGraph` reachability cache bit-parity test.
- **Round 3 profiling & targeting / movement / spread pass (`cdeaa151`):**
  - CPU profiling on `i16-overlap-w40` identified `SpatialHashGrid.pickTarget` as the #1 remaining hotspot (~34% of sim CPU), followed by `EnemySystem.stepMovementPass`, `CompiledPath.sampleEntityPose`, and `SoldierSystem.applyBlockedSpread`.
  - Added `SpatialHashGrid.insertEnemy(e)` caching per-slot `progress`/`flying` and per-cell min/max progress bounds (`cellMaxProgress`, `cellMaxGroundProgress`, `cellMinProgress`, `cellMinGroundProgress`), plus 2-pass tight-bound cell pruning for `'first'`/`'last'`, open-border cell-vs-circle AABB rejection, distance-pruned `'closest'`, and flyer-only cell skipping for ground towers — preserving exact `(cz, cx)` and linked-list tie-breaking.
  - Precomputed `CompiledPath.segAby`, wrote `path.sampleEntityPose(e, e)` directly into `EnemyEntity` in `stepMovementPass` (with hoisted `BURROW_SPEED_MUL`), and replaced the full 360-enemy scan in `SoldierSystem.applyBlockedSpread` with sparse `activeSpreadSlots` tracking.
  - Added `SpatialHashGrid.pickTarget` 2-pass bit-parity test across ties, flyers, `minRange`, border clamping, and compact/wide grids in `tests/sim/simCapacityStress.test.ts`.
- **Final before/after `npm run bench:sim` (all 8/8 state hashes 100% bit-identical to `7154008b` baseline):**
  - Live-like (312,791 ticks): `16,911.6 ms → 4,007.6 ms` (**4.22× faster**), worst `p95 0.326 → 0.075 ms` (**4.35× faster**, 0.45% of 60 Hz frame), `alloc 11,447.2 → 868.3 MB` (**-92.4%, 13.2× less**), `835 → 53 GCs` (**-93.7%**, GC pause `490.2 → 26.4 ms` **-94.6%**).
  - `i16-endless-w40`: `8,760.4 → 1,630.6 ms` (**5.37× faster**), `p50 0.048 → 0.010 ms`, `p95 0.225 → 0.037 ms` (**6.08× faster**), `alloc 5,635.0 → 297.8 MB` (**-94.7%, 18.9× less**), `GCs 403 → 19`.
  - `i45-endless-w40`: `2,743.9 → 792.7 ms` (**3.46× faster**), `p50 0.023 → 0.008 ms`, `p95 0.110 → 0.027 ms` (**4.07× faster**), `alloc 2,466.1 → 153.0 MB` (**-93.8%, 16.1× less**), `GCs 168 → 9`.
  - `i16-overlap-w40` (peak 360 foes / 23 projs): `3,121.9 → 668.9 ms` (**4.67× faster**), `p50 0.239 → 0.050 ms` (**4.78×**), `p95 0.326 → 0.075 ms` (**4.35×**), `alloc 2,387.6 → 64.8 MB` (**-97.3%, 36.8× less**), `GCs 203 → 4`.
  - Muted (`--muted`): `18,300.6 → 3,873.4 ms` (**4.72× faster**), worst `p95 0.343 → 0.073 ms` (**4.70× faster**), `GC 444.2 → 23.4 ms` (**-94.7%**), `alloc 11,382.7 → 720.8 MB` (**-93.7%, 15.8× less**); `i16-overlap-w40` muted alloc `2,380.3 → 43.5 MB` (**-98.2%, 54.7× less**, `202 → 2 GCs`).
- **All 8 gates PASSED on `hermes/sky6-simperf` (at `cdeaa151`):**
  - `npx tsc --noEmit`: PASS
  - `npm run lint`: PASS
  - `npx vitest run --maxWorkers=2`: PASS (`187 passed | 13 skipped (200)` files, `2411 passed | 2 expected fail | 67 skipped (2480)` tests in `84.95s`)
  - `npm run build`: PASS (`built in 3.54s`)
  - `npm run sim:balance`: PASS (`Greedy & Weak targets met across 62 level(s)`)
  - `npm run sim:difficulty`: PASS
  - `npm run sim:heroes`: PASS
  - `npm run sim:items -- --workers=2`: PASS
- **Final report updated:** [`docs/sky6/sky6-simperf.md`](../sky6/sky6-simperf.md).

## Next
- All `sky6-simperf` deliverables, Round 2 & Round 3 deep optimizations (4.22×–4.72× total speedup, 0.075 ms worst p95 at 360-enemy saturation, -92.4% to -98.2% allocations), 22-wave Ch6-scale stress & parity coverage, and all 8 verification gates are complete. Remaining CPU is flatly distributed across irreducible per-enemy movement and combat state updates. No remaining high-value backlog items in owned `src/sim/**` files without touching `src/sim/waveSystem.ts` or wave data (owned by `codex/waves`).

## Decisions & Notes
- Did **not** touch `src/sim/waveSystem.ts`, wave data, or `BALANCE.pools.maxEnemies` (changing `maxEnemies` alters `buildEndlessWaveDef` budget in `waveSystem.ts` and would break `sim:balance` / `endlessMutators.test.ts`). Exact proposal for raising caps / capping `scaleFactor` alongside Ch6's 18–22 wave campaigns is documented in `docs/sky6/sky6-simperf.md`.
- Zero gameplay balance changes; all 8 benchmark state hashes match `7154008b` baseline bit-for-bit and all 8 required gates pass cleanly.
