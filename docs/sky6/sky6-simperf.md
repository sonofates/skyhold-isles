# Sky6 — Sim/CPU Performance & Longer-Wave Stress (`sky6-simperf`)

Branch: `hermes/sky6-simperf` (base `7154008b` on `art-2d`).

## Summary of What Was Built

1. **Headless Simulation Benchmark (`npm run bench:sim` → [`scripts/benchSim.ts`](../../scripts/benchSim.ts)):**
   - Pure Node 22 headless benchmark (no browser) running 8 fixed-seed scenarios with a deterministic bot strategy (scripted builds, tier-IV specializations, L20 heroes, Meteor/Overcharge, auto-wave/overlap):
     - Heaviest campaign islands: `i13` (28 plots, 254 path points, 552 foes), `i16` (26 plots, 3 lanes, Tempest Colossus), `i24` (Ch3 finale), `i36` (Ch4 Glacier Warden / Rime Beetle frost patches / Sledge Warden shields), `i45` (Ch5 Eclipse Sovereign / Dusk Hounds / Veilcasters).
     - Long-run Endless to wave 40: `i16-endless-w40` (112,170 ticks) and `i45-endless-w40` (70,946 ticks).
     - Peak-capacity overlap stress: `i16-overlap-w40` (aggressive early wave calls stacking dense endless waves 25–40 right at the 360-enemy pool cap).
   - Reports per-tick latency (`mean`, `p50`, `p95`, `p99`, `max` ms), V8 GC pause counts & total ms (`PerformanceObserver` `'gc'`), heap allocation volume (`MB` and `B/tick`), peak live foes / projectiles / burn zones / frost patches, and `computeSimStateHash` for deterministic regression checks.
   - Supports `--json`, `--filter=<substr>`, `--muted`, and `--endless-wave=<N>`.

2. **Pool-Capacity Hardening & Stress Tests ([`src/sim/enemySystem.ts`](../../src/sim/enemySystem.ts), [`src/sim/world.ts`](../../src/sim/world.ts), [`src/sim/replay.ts`](../../src/sim/replay.ts), [`tests/sim/simCapacityStress.test.ts`](../../tests/sim/simCapacityStress.test.ts)):**
   - **Audit finding:** While `WaveSystem` already retained main-queue spawns at `BALANCE.pools.maxEnemies` (`360`), mid-wave spawns triggered when the pool was full (`360/360`) were silently dropped:
     - `splitter` called `spawnSplitChild` *before* `pool.releaseAtActivePos(pos)`, dropping **both** hatchlings at 360/360 even though its own slot was being freed.
     - `carrier` dropped 2 of 3 raiders, `eclipse_sovereign` dropped its **2nd Shadow Half** and all summoned Dusk Hounds, and `tempest` / `glacier_warden` / `boss` dropped phase summons at 360/360.
   - **Fix:** Added a bounded power-of-two FIFO ring buffer (`MAX_DEFERRED_SPAWNS = 512`) in `EnemySystem` that activates **only** when `pool.acquire()` returns `null` during mid-wave spawns. Slots freed during Pass 1 are immediately reused by `flushDeferredSpawns(true)` at the end of Pass 1; `SimWorld.getActiveEnemiesFn` reports `enemyPool.getActiveCount() + enemySystem.pendingSpawnCount` so `WaveSystem` neither prematurely completes waves nor steals slots from already-split children/boss halves; `computeSimStateHash` includes `pendingSpawnCount` only when `> 0` (keeping all existing replay hashes untouched).
   - **Stress suite ([`tests/sim/simCapacityStress.test.ts`](../../tests/sim/simCapacityStress.test.ts)):** 7 tests verifying splitter / carrier / Eclipse Sovereign split at 360/360, early-called overlapping dense waves hitting 360/360 with zero silent loss, projectile (`240`) / burn zone (`14`) / frost patch (`24`) saturation with zero NaN/crash, Endless wave 40 overlap determinism, a synthetic **22-wave Ch6-scale** dense multi-lane campaign with early-call overlap and Eclipse Sovereign split determinism, and `CompiledPath.nearestPointInto` / `GroundGraph` reachability cache bit-parity.

3. **Zero-Behavior-Change Hot-Path & GC Optimizations (`src/sim/**`, `src/core/eventBus.ts`):**
   - **`CompiledPath` ([`src/sim/path.ts`](../../src/sim/path.ts)):** 2D painted island paths had up to 254 beveled points, causing linear scans + `Math.atan2` on every enemy every tick (`13.2%` CPU). Precomputed flat `Float64Array` segment tables (`xs`, `ys`, `zs`, `cumDists`, `segLens`, `segYaws`, `segAbx`, `segAbz`, `segLenSq`), added `sampleWithHint` and zero-float-boxing `sampleEntityPose` (O(1) monotonic segment hint + binary search fallback, zero float64 arguments/returns, no runtime `Math.atan2`) via `EnemyEntity.pathSeg`, and added 2-pass tight-upper-bound 8-segment AABB chunk pruning in `nearestDist` and zero-boxing `nearestPointInto` (preserving exact earliest-segment `1e-9` tie-breaking while skipping ~90% of chunks on mid/late-road queries).
   - **`SpatialHashGrid` & `acquireTarget` ([`src/sim/spatialHash.ts`](../../src/sim/spatialHash.ts), [`src/sim/targeting.ts`](../../src/sim/targeting.ts)):** Profiling uncovered both V8 `Array.length = 0; push(...)` `FixedArray` reallocations (~101 B/call) and V8 float64-argument `HeapNumber` boxing (~117 B/call on 5-float `queryInRangeSq`, ~50 B/call on 3-float `queryInto`). Added single-pass fused `pickTarget` directly on `SpatialHashGrid` (zero float64 arguments, zero intermediate candidate buffer traffic, 4 monomorphic targeting loops preserving exact `(cz, cx)` and bucket order), `queryBuf` (`Float64Array(5)`) + `queryIntoFromBuf`, `cellIndexOf`/`updatePose`/`insertPose`, per-row `Uint32Array` occupancy bitmasks (`31 - Math.clz32(mask & -mask)`), active cell bounds clamping, sparse `clear()`, and contiguous `posX`/`posZ` caches. Migrated `CombatSystem`, `ProjectileSystem`, `AbilitySystem`, `EnemySystem`, `SoldierSystem`, `HeroSystem`, and `SimWorld.findHoveredEnemy` to `Int32Array` + `queryBuf` + stamp `Uint32Array`s.
   - **`EnemySystem`, `CombatSystem`, `ProjectileSystem`, V8 Map Stability ([`src/sim/enemySystem.ts`](../../src/sim/enemySystem.ts), [`src/sim/combatSystem.ts`](../../src/sim/combatSystem.ts), [`src/sim/projectileSystem.ts`](../../src/sim/projectileSystem.ts), [`src/sim/entities.ts`](../../src/sim/entities.ts), [`src/sim/world.ts`](../../src/sim/world.ts)):** Split `EnemySystem.update` into a tight monomorphic `stepMovementPass` (with spawn-time integer `pass1Kind` / `pass2Kind` / `holdCost` tags and outlined cold death/leak/special handlers) plus a sparse `stepAbilitiesPass` iterating only active Pass-2 actors. Pre-generalized `EnemyEntity` and `ProjectileEntity` V8 hidden classes (`Smi → Double`) once at module load, eliminating ~20+ mid-run `wrong map` TurboFan deoptimizations across hot sim loops. Cached `activeFrostPatchCount`, initialized all optional `TowerEntity` fields at creation, inlined angle-diff and single `TOWER_DEFS` lookup in `CombatSystem.update`, converted `burnTickOrder` to a fixed `Int32Array` + insertion sort, and added zero-alloc `EnemySystem.applyDamageFast`.
   - **`GroundGraph`, `SoldierSystem`, `HeroSystem` ([`src/sim/groundGraph.ts`](../../src/sim/groundGraph.ts), [`src/sim/soldierSystem.ts`](../../src/sim/soldierSystem.ts), [`src/sim/heroSystem.ts`](../../src/sim/heroSystem.ts)):** Added 8-slot `clampToGroundOut` pure cache using `CompiledPath.nearestPointInto`, 2-pass chunked `nearestNodeIndex`, an 8-slot `(startIdx, maxGraphDist)` `Uint8Array` reachability cache in `areNodeIndicesLocallyConnected` (O(1) lookup, bit-identical to Dijkstra), sparse binary-heap Dijkstra, and zero-boxing `queryBuf` (`isLocallyConnectedFromBuf`, `clampFromBuf`). In `HeroSystem`, added lazy top-K connectivity checks in `applyMeleeHolds` + cheap dominance filtering before `canEngageMeleeTarget`, pre-sort striker filtering in `updateEnemyStrikesAgainstHero`, `Int32Array` hold tracking, and `hasActiveBurns` / `hasActiveHeroHolds` fast-paths. In `SoldierSystem`, converted `spreadOrder`/`extraHoldOrder` to `Int32Array` + insertion sort and skipped redundant full 360-enemy `spatialHash` rebuilds whenever spread enemies stay inside their 4-unit cells (`cellIndexOf` + `updatePose` + `insertPose`).
   - **`EventBus` ([`src/core/eventBus.ts`](../../src/core/eventBus.ts)):** Added `hasListeners(event)` to skip event payload & `lightningChain` point-array allocations when muted or unlistened.

---

## Before / After Benchmark Results (`npm run bench:sim`)

Measured on Node `v22.21.1` (Linux x64) through `sky-heavy`. **All 8/8 scenario `computeSimStateHash` digests are 100% identical before and after.**

### Live-like EventBus listeners (mirrors `battle2d.ts` subscriptions)

| Scenario | Ticks | Peak Foes / Projs | Before p50 / p95 (ms) | After p50 / p95 (ms) | Before Total (ms) | After Total (ms) | Speedup | Before Alloc / GCs | After Alloc / GCs | Alloc Reduction | State Hash (Before = After) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `i13-story` | 31,678 | 60 / 15 | 0.009 / 0.035 | **0.004 / 0.015** | 459.4 | **201.1** | **2.28× (p95 2.33×)** | 224.7 MB / 14 | **79.0 MB / 5** | -64.8% | `84dc543fea303cd0` |
| `i16-story` | 28,991 | 61 / 13 | 0.017 / 0.087 | **0.005 / 0.015** | 889.8 | **205.4** | **4.33× (p95 5.80×)** | 244.2 MB / 15 | **53.7 MB / 3** | -78.0% | `5c424f279c53dfca` |
| `i24-story` | 19,723 | 31 / 7 | 0.011 / 0.024 | **0.007 / 0.015** | 304.3 | **193.7** | **1.57× (p95 1.60×)** | 130.7 MB / 8 | **68.0 MB / 4** | -48.0% | `e539dc8d6a1d0d9c` |
| `i36-story` | 20,022 | 26 / 7 | 0.012 / 0.025 | **0.007 / 0.017** | 365.2 | **197.6** | **1.85× (p95 1.47×)** | 209.8 MB / 13 | **75.3 MB / 4** | -64.1% | `0e78acce363f79b3` |
| `i45-story` | 15,147 | 16 / 7 | 0.012 / 0.024 | **0.007 / 0.018** | 266.6 | **168.5** | **1.58× (p95 1.33×)** | 149.1 MB / 9 | **68.2 MB / 4** | -54.3% | `f319ea94ae705387` |
| `i16-endless-w40` | 112,170 | 272 / 25 | 0.048 / 0.225 | **0.011 / 0.043** | 8,760.4 | **1,836.5** | **4.77× (p50 4.36×, p95 5.23×)** | 5,635.0 MB / 403 | **301.9 MB / 19** | **-94.6% (18.7× less)** | `d6414aa75099b213` |
| `i45-endless-w40` | 70,946 | 248 / 13 | 0.023 / 0.110 | **0.010 / 0.037** | 2,743.9 | **978.2** | **2.81× (p50 2.30×, p95 2.97×)** | 2,466.1 MB / 168 | **159.6 MB / 10** | **-93.5% (15.5× less)** | `2069777e705b2d3f` |
| `i16-overlap-w40` | 14,114 | **360 / 23** | 0.239 / 0.326 | **0.064 / 0.089** | 3,121.9 | **855.0** | **3.65× (p50 3.73×, p95 3.66×)** | 2,387.6 MB / 203 | **64.6 MB / 4** | **-97.3% (37.0× less)** | `3bd721fbe2fb32ec` |
| **TOTAL** | **312,791** | **360 / 25** | worst p95 **0.326** | worst p95 **0.089** | **16,911.6** | **4,636.1** | **3.65× (p95 3.66×)** | **11,447.2 MB / 835 GCs** | **870.2 MB / 52 GCs** | **-92.4% alloc / -93.8% GC** | **8/8 exact match** |

### Muted EventBus (`npm run bench:sim -- --muted`, headless sim / replay fast-forward)

- **Before:** `312,791` ticks in `18,300.6 ms` (`avg 0.0585 ms/tick`, worst `p95 0.343 ms`, `GC 444.2 ms`, `alloc ~11,382.7 MB`).
- **After:** `312,791` ticks in **`4,605.4 ms`** (`avg 0.0147 ms/tick`, **3.97× faster**, worst `p95 0.093 ms` (**3.69× faster**), `GC 45.2 ms` (**-89.8%**), `alloc ~739.3 MB` (**-93.5%, 15.4× less**)).
- `i16-overlap-w40` muted: `p50 0.239 → 0.065 ms` (**3.68× faster**), `p95 0.343 → 0.093 ms` (**3.69× faster**), `alloc 2,380.3 → 42.8 MB` (**-98.2%, 55.6× less**), `GCs 202 → 2` (**-99.0%**).

At peak 360-enemy saturation (`i16-overlap-w40`), p95 sim tick time is now **`0.089 ms`** — **0.53% of a 16.67 ms 60 Hz frame budget** (~1.6% even at 3× game speed), with GC pause total across 312,791 ticks reduced from `490.2 ms` to **`31.4 ms`** (`-93.6%`).

---

## Pool & Cap Audit + Proposal for `waveSystem.ts` / Ch6 (18–22 Waves)

| Cap | Location | Current Value | Behavior at Cap | Assessment for 18–22 Wave Campaigns |
|---|---|---:|---|---|
| `maxEnemies` | `src/data/balance.ts:46` | `360` | Wave queue retains remaining spawns (`waveSystem.ts:722`); mid-wave spawns now defer into `EnemySystem` FIFO ring (`MAX_DEFERRED_SPAWNS = 512`) with zero silent loss. | **Safe today, tight for Ch6 Endless overlaps** (see proposal below). |
| `maxProjectiles` | `src/data/balance.ts:47` | `240` | `spawnProjectile` returns `null` (no crash/NaN). Observed peak across all 8 bench scenarios: **25** (10% of cap). Even 28 T4 Swallow Roost Archers + Overcharge peaks well below 240. | **Ample headroom.** |
| `MAX_BURN_ZONES` | `src/sim/projectileSystem.ts:15` | `14` | Evicts soonest-to-expire slot deterministically; burn zones do not stack damage. | **Sufficient.** |
| `FROST_PATCH_CAP` | `src/sim/enemySystem.ts:44` | `24` | Evicts soonest-to-expire slot deterministically; frost patches do not stack. | **Sufficient.** |
| `MAX_DEFERRED_SPAWNS` | `src/sim/enemySystem.ts` | `512` | Bounded ring buffer for mid-wave children spawned while `enemyPool` is full (`360/360`). | **Ample** (exceeds worst-case single-tick death burst). |

### Proposal for `src/sim/waveSystem.ts` & `BALANCE.pools.maxEnemies` (Owned by `codex/waves` — NOT edited on this branch)

We deliberately left `src/sim/waveSystem.ts` and `BALANCE.pools.maxEnemies` untouched so `sim:balance` and `endlessMutators.test.ts` remain byte-for-byte identical. However, when Ch6 lands with `18–22` story waves, note `waveSystem.ts:188`:

```ts
const scaleFactor = 1 + Math.max(0, level.waves.length - 10) * 0.05;
```

On a 22-wave Ch6 island (`scaleFactor = 1.60`), a single late Endless wave (e.g., offset +25) already reaches `baseWorst ≈ 325` weighted pool slots *before* mutators (`36 grunts + 36 runners + 24×3 splitters + 34 flyers + 26 brutes + 12 healers + 48 mites + 18 blinkers + bosses`), leaving only ~35 slots of headroom before the 360 cap and causing frequent pool throttling when two dense waves overlap via early-call.

**Recommended post-merge change (coordinate with `codex/waves` & `sky6-perf`):**
1. Either cap `scaleFactor` in `src/sim/waveSystem.ts:188` at `1.30` (`Math.min(1.3, 1 + Math.max(0, level.waves.length - 10) * 0.05)`) so 20–22 wave islands don't inflate Endless spawn counts 60% above 10-wave islands, **or**
2. Decouple `ENDLESS_WAVE_BUDGET = 360` in `waveSystem.ts:292` from `BALANCE.pools.maxEnemies` and raise `BALANCE.pools.maxEnemies` from `360` → `512` (giving early-called overlapping waves 152 extra live slots while keeping Endless wave composition & `sim:balance` 100% unchanged; note `src/render/enemyMeshes.ts` sizes instanced mesh capacity from `BALANCE.pools.maxEnemies`, so confirm VRAM budget with `sky6-perf`).

---

## Numbers Changed (Old → New)

- **Gameplay / Balance numbers:** **None** (`0` changes).
- **Sim outputs (`sim:balance`, `sim:difficulty`, `sim:items`, `sim:heroes`):** Verified **byte-for-byte identical** (`diff` = 0 bytes across all 4 sims).
- **Internal capacity constant added:** `MAX_DEFERRED_SPAWNS = 512` in `src/sim/enemySystem.ts` (inactive unless enemy pool reaches 360/360 during mid-wave spawns).

## Files Modified / Created

- Owned sim files: `src/sim/path.ts`, `src/sim/spatialHash.ts`, `src/sim/targeting.ts`, `src/sim/entities.ts`, `src/sim/enemySystem.ts`, `src/sim/combatSystem.ts`, `src/sim/projectileSystem.ts`, `src/sim/abilitySystem.ts`, `src/sim/soldierSystem.ts`, `src/sim/heroSystem.ts`, `src/sim/groundGraph.ts`, `src/sim/world.ts`, `src/sim/replay.ts`
- Minimal shared helper: `src/core/eventBus.ts` (added 5-line `hasListeners()` helper)
- Benchmark & script hook: `scripts/benchSim.ts` (new), `package.json` (added `"bench:sim"` script)
- Tests & docs: `tests/sim/simCapacityStress.test.ts` (new), `docs/sky6/sky6-simperf.md`, `docs/overnight/PROGRESS-sky6-simperf.md`

## What Is Still Open

- `src/sim/waveSystem.ts` `scaleFactor` / `maxEnemies` decoupling proposal above awaits `codex/waves` merge of 18–22 wave Ch6 campaigns.
- No screenshots were required (pure headless sim/CPU optimization with no visual/UI changes).

## Gate Summary

All 8 required gates passed cleanly on `hermes/sky6-simperf` (at `6a7b0290`, before this docs commit):

| Gate | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | **PASS** (0 errors) |
| Lint | `npm run lint` | **PASS** (0 errors / 0 warnings) |
| Unit & Stress Tests | `npx vitest run --maxWorkers=2` | **PASS** — `187 passed \| 13 skipped (200)` files; `2410 passed \| 2 expected fail \| 67 skipped (2479)` tests (`131.38s`) |
| Balance Sim | `npm run sim:balance` | **PASS** (`Greedy & Weak targets met across 62 level(s)`) |
| Difficulty Sim | `npm run sim:difficulty` | **PASS** (all Easy/Normal/Hard windows green) |
| Hero Balance Sim | `npm run sim:heroes` | **PASS** |
| Item Balance Sim | `npm run sim:items -- --workers=2` | **PASS** (all 6 item economy/difficulty gates green) |
| Production Build | `npm run build` | **PASS** (`built in 3.48s`) |
