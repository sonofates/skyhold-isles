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
- **Final before/after `npm run bench:sim` (all 8/8 state hashes bit-identical):**
  - Live-like (312,791 ticks): `16,911.6 ms → 8,313.9 ms` (**2.03× faster**), worst `p95 0.326 → 0.105 ms` (**3.10× faster**), `alloc 11,447.2 → 1,790.2 MB` (**-84.4%**), `835 → 113 GCs` (**-86.5%**).
  - `i16-overlap-w40` (peak 360 foes / 23 projs): `p50 0.239 → 0.072 ms` (**3.32×**), `p95 0.326 → 0.105 ms` (**3.10×**), `alloc 2,387.6 → 158.1 MB` (**-93.4%, 15.1× less**), `GCs 203 → 10`.
  - Muted (`--muted`): `18,300.6 → 8,136.1 ms` (**2.25× faster**), worst `p95 0.343 → 0.103 ms` (**3.33× faster**), `alloc 11,382.7 → 1,652.4 MB` (**-85.5%**).
- **All 8 gates PASSED on `hermes/sky6-simperf`:**
  - `npx tsc --noEmit`: PASS
  - `npm run lint`: PASS
  - `npx vitest run --maxWorkers=2`: PASS (`187 passed | 13 skipped (200)` files, `2408 passed | 2 expected fail | 67 skipped (2477)` tests)
  - `npm run build`: PASS (`built in 2.15s`)
  - `npm run sim:balance`: PASS — **0-byte `diff`** vs `7154008b` baseline
  - `npm run sim:difficulty`: PASS — **0-byte `diff`** vs `7154008b` baseline
  - `npm run sim:heroes`: PASS — **0-byte `diff`** vs `7154008b` baseline
  - `npm run sim:items -- --workers=2`: PASS — **0-byte `diff`** vs `7154008b` baseline
- **Final report written:** [`docs/sky6/sky6-simperf.md`](../sky6/sky6-simperf.md).

## Next
- Core `sky6-simperf` deliverables and all 8 gates are complete.
- Optional future pass (only if time/value warrants in a subsequent round): profile the remaining `1.79 GB / 8.3s` in `bench:sim` (primarily EventBus payload allocations in live-like mode and `HeroSystem`/`SoldierSystem` remaining per-tick work) or add a synthetic 22-wave Ch6-scale stress benchmark scenario.

## Decisions & Notes
- Did **not** touch `src/sim/waveSystem.ts`, wave data, or `BALANCE.pools.maxEnemies` (changing `maxEnemies` alters `buildEndlessWaveDef` budget in `waveSystem.ts` and would break `sim:balance` / `endlessMutators.test.ts`). Exact proposal for raising caps / capping `scaleFactor` alongside Ch6's 18–22 wave campaigns is documented in `docs/sky6/sky6-simperf.md`.
- Zero gameplay balance changes; all 8 benchmark state hashes and all 4 `sim:*` stdout reports match baseline bit-for-bit.
