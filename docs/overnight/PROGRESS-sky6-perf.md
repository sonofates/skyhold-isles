# Overnight Progress — `sky6-perf`

Branch: `hermes/sky6-perf` (base `7154008b` on `art-2d`)  
Status: **COMPLETE (Rounds 1 + 2) — All render & boot optimizations implemented, profiled & verified before/after, full gate green, report & screenshots updated.**

## Completed

### Round 1 (`93788b49` .. `8827c848`)
- **Baseline measured on `7154008b`** (port `4641`, SwiftShader WebGL2, `1280×720@1`, `cpu=2`) across all 4 heavy cases (`i44` w15 `high` & `low`, `i45` boss w16, `i42` endless w32, `world_map`), `i44` `?boottrace=1` warm median, and 10-restart memory leak check + CDP heap-snapshot diff.
- **`93788b49`:** Packed procedural textures into one `1024×384` atlas (`procTextures.ts`); built painted Fredoka `512×64` digit atlas (`digitAtlas.ts`) for `DamageNumbers2D` and `GoldPops2D`; lazy `SoldierLayer` fallback placeholders; added `tests/render/perfAtlas.test.ts`.
- **`e4e5ab57`:** Always-separated normal/add FX containers on all tiers (`fxLayer.ts`), `layers.airAdd`, stage/layer pointer hit-test bypass (`eventMode = 'none'`), allocation-free `MapView.visibleMapBounds` + off-screen culling in `EnemyLayer`/`ProjectileLayer`, O(1) `viewsByUid` death lookup, zero-alloc hot loops across `TowerLayer`/`Turret`/`HeroLayer`/`battle2d`/`abilityBar2d`/`itemBelt2d`, and `TowerLayer.reset()` on `Game2D.newRun()`.
- **`55e74156`:** Lazy asset loading — `skipUnusedEnemyFronts` (+ `codexEnemyUrl` portrait support), `lazyTowerUpgrades` (`ensureTowerTierArt`), `flyingOnlyEnemyArtKeys` + `eagerEnemyAttackKeys` (`ensureEnemyAttackArt`), sliding 3-wave boot + 4-wave prefetch window (`waveWindowEnemyTypes`, `prefetchEnemyArt`), and strip-upload `enqueue()` on `textureWarmup.ts`.
- **`d514fcbb`:** World map cached pan-arrow obstacle geometry + `seaLife.ts` one-time strip background setup, reused `calmCanvas`, single `scrollLeft` read & zero-alloc `frame()`.
- **`ad8a1674`, `996eff47`, `a2b3b163`, `3e76d68c`:** Warmup priority (walk+death ahead of melee attack) & combat-safe lazy strip-upload pacing (`textureWarmup.ts`).

### Round 2 (`2a7e59df` .. `97b1f2ee`)
- **Deep CDP CPU & Heap-Allocation profiling on `8827c848`** with all 8 tower types (incl. `beacon` & `barracks`) surfaced 4 remaining high-impact bottlenecks: `FxLayer` `Graphics` stroke triangulation (`Xu` / `lineTo`), Beacon/Plot additive batch breaks, `MeleeDirector`/`towerHasTarget` O(N) per-frame scans, eager boot blur/FX canvases, and `abilityBar2d.css` animated `filter: drop-shadow(...)` causing `1.6–2.0 ms/f` `RecalcStyleDuration`.
- **`2a7e59df`:** Added 22nd tile `beam` (`32×16`) inside existing `1024×384` atlas (zero extra VRAM); replaced `PIXI.Graphics` in `FxLayer.bolt()` and `FxLayer.beam()` with pooled sprite-batched `SpriteLine` segments in `additive`; split `groundFx` into `groundNormal` + `groundAdd`; added `layers.shadowsAdd` and routed Beacon `aura` to `shadowsAdd` and T3 `star` to `airAdd`.
- **`787c138d`:** Eliminated `MeleeDirector` per-frame `enemyByUid` Map rebuild (zero-soldier fast path + `poolIndex` on `FighterState` + direct `targetEntities`); gated `TowerLayer.syncRing` preroll before `hasTarget(t)`, cached `hasTarget` once/tower/frame, and added O(1) `(poolIndex, uid)` cache in `Game2D.towerHasTarget`; added scratch `out` param to `deathBlendAlphas`, parallel `carriedP`/`carriedGen` arrays on `DeathView`, one-time HP bar sizing in `EnemyView`; separated `PlotLayer` additive `highlights` container + dirty checks.
- **`6ec5d103`:** Deferred `MapView` backdrop blur / vignette / shadow canvases until letterbox bands open (`backdropMs: 0` on 16:9/16:10/phone); deferred `AbilityFx` & `ItemFx` procedural fallback canvases until first use; moved `.pu-ab` ready pulse from `filter: drop-shadow` to compositor-only `opacity` on `.pu-ab::before`; eliminated per-frame DOM HUD allocations (`isShown`/`isVisible` getters, scratch objects in `battle2d.ts`, empty fast-paths in `laneMarks2d.ts`/`itemBelt2d.ts`, primitive key comparisons in `itemBelt2d`/`abilityBar2d`/`heroHud2d`).
- **`97b1f2ee`:** Quantized `Hud` horn countdown ring (240 → 60 steps) and `HeroLayer` respawn ring (60 steps) `Graphics` redraws; skipped HP-bar `Graphics.clear()` during respawn fade-in.
- **Final Verification & Full Gate (all PASS at `97b1f2ee`):**
  - `i44_high`: draw calls `46/67/86 → 19/23/25`, script `27.88 → 10.28 ms/f`, style `1.62 → 0.69 ms/f`, alloc `7.3 → 2.8 KB/f`, frame p95 `183.3 → 116.6 ms`.
  - `i44_low`: `35.1 fps`, frame p50/p95 `16.7 / 66.7 ms` (down from `100.0 ms` p95), script `10.40 → 4.37 ms/f`, alloc `6.1 → 1.7 KB/f`.
  - `i45_boss`: draw calls `26/41/53 → 10/12/14`, VRAM `764.4 → 356.1 MB (-53.4%)`, script `14.05 → 9.65 ms/f`, alloc `4.8 → 2.4 KB/f`.
  - `endless_w32`: draw calls `64/106/125 → 16/17/17 (-75% / -84% / -86%)`, VRAM `944.1 → 314.1 MB (-66.7%)`, script `20.81 → 6.95 ms/f`, style `1.98 → 0.63 ms/f`, alloc `29.4 → 3.4 KB/f (-88.4%)`.
  - `world_map`: FPS `44.2 → 53.8 (+21.7%)`, frame p99 `233.3 → 50.1 ms (-78.5%)`, max `383.4 → 83.4 ms (-78.2%)`.
  - `qa/levelBoot.mjs` (port `4641`): **PASS** (`framesWith50msOfUploads: 0`, `framesWith50msOfVideo: 0`, `gpuConfirmed: true`, warm `readyMs: 998 / 1,079 / 1,115 ms`, down from `1,982 ms` in Round 1).
  - 10 restarts on `i44`: 0 DOM node/listener leaks, 0 console/page errors.
  - Full gate green: `tsc`, `lint`, `vitest` (187 files / 2411 passed, incl. 8 tests in `tests/render/perfAtlas.test.ts`), `sim:balance`, `sim:difficulty`, `sim:items --workers=2`, `sim:heroes`, `build` (`3.01s`).
  - Refreshed screenshots (`docs/sky6/shots/sky6-perf/`, 1.5 MB total) and updated `docs/sky6/sky6-perf.md`.

## Decisions & Assumptions
- Kept all `src/render2d/fx/` untouched (`sky6-feel` ownership), `src/sim/**` untouched (`sky6-simperf`/`codex/waves`), `src/data/**` untouched (`codex/ch6-isles`/`sky6-foes`/`sky6-tower`).
- Kept T1 tower sheets + wave-0 ground enemy attacks eager so wave-1 gameplay and `qa/levelBoot.mjs` have zero mid-wave upload spikes.
- Debug/QA scenes (`?ab`, `?bench`, `?zoo`, `?melee`, `?towers`, `?artcheck`) keep eager loading untouched.

## Next / Open
- Backlog complete on `hermes/sky6-perf`. Only remaining big VRAM lever (KTX2/Basis Universal GPU texture compression) is an asset-pipeline change outside this branch's scope.
