# Overnight Progress — `sky6-perf`

Branch: `hermes/sky6-perf` (base `7154008b` on `art-2d`)  
Status: **COMPLETE (Rounds 1–5) — All render & boot optimizations + Tier-IV upload gating implemented, profiled & verified before/after, full gate green, report & screenshots updated.**

## Completed

### Round 1 (`93788b49` .. `8827c848`)
- **Baseline measured on `7154008b`** (port `4641`, SwiftShader WebGL2, `1280×720@1`, `cpu=2`) across all 4 heavy cases (`i44` w15 `high` & `low`, `i45` boss w16, `i42` endless w32, `world_map`), `i44` `?boottrace=1` warm median, and 10-restart memory leak check + CDP heap-snapshot diff.
- **`93788b49`:** Packed procedural textures into one `1024×384` atlas (`procTextures.ts`); built painted Fredoka `512×64` digit atlas (`digitAtlas.ts`) for `DamageNumbers2D` and `GoldPops2D`; lazy `SoldierLayer` fallback placeholders; added `tests/render/perfAtlas.test.ts`.
- **`e4e5ab57`:** Always-separated normal/add FX containers on all tiers (`fxLayer.ts`), `layers.airAdd`, stage/layer pointer hit-test bypass (`eventMode = 'none'`), allocation-free `MapView.visibleMapBounds` + off-screen culling in `EnemyLayer`/`ProjectileLayer`, O(1) `viewsByUid` death lookup, zero-alloc hot loops across `TowerLayer`/`Turret`/`HeroLayer`/`battle2d`/`abilityBar2d`/`itemBelt2d`, and `TowerLayer.reset()` on `Game2D.newRun()`.
- **`55e74156`:** Lazy asset loading — `skipUnusedEnemyFronts` (+ `codexEnemyUrl` portrait support), `lazyTowerUpgrades` (`ensureTowerTierArt`), `flyingOnlyEnemyArtKeys` + `eagerEnemyAttackKeys` (`ensureEnemyAttackArt`), sliding 3-wave boot + 4-wave prefetch window (`waveWindowEnemyTypes`, `prefetchEnemyArt`), and strip-upload `enqueue()` on `textureWarmup.ts`.
- **`d514fcbb`:** World map cached pan-arrow obstacle geometry + `seaLife.ts` one-time strip background setup, reused `calmCanvas`, single `scrollLeft` read & zero-alloc `frame()`.
- **`ad8a1674`, `996eff47`, `a2b3b163`, `3e76d68c`:** Warmup priority (walk+death ahead of melee attack) & combat-safe lazy strip-upload pacing (`textureWarmup.ts`).

### Round 2 (`2a7e59df` .. `1829ead0`)
- **Deep CDP CPU & Heap-Allocation profiling on `8827c848`** with all 8 tower types (incl. `beacon` & `barracks`) surfaced `FxLayer` `Graphics` stroke triangulation, Beacon/Plot additive batch breaks, `MeleeDirector`/`towerHasTarget` O(N) scans, eager boot blur/FX canvases, and `abilityBar2d.css` animated `filter: drop-shadow(...)`.
- **`2a7e59df`:** Added 22nd tile `beam` (`32×16`) inside existing `1024×384` atlas; replaced `PIXI.Graphics` in `FxLayer.bolt()`/`beam()` with pooled sprite-batched `SpriteLine` segments; split `groundFx` into `groundNormal` + `groundAdd`; added `layers.shadowsAdd` for Beacon auras and routed T3 stars to `airAdd`.
- **`787c138d`:** Eliminated `MeleeDirector` per-frame `enemyByUid` Map rebuild (zero-soldier fast path + `poolIndex`); gated `TowerLayer.syncRing` preroll before `hasTarget(t)` + O(1) `(poolIndex, uid)` cache in `Game2D.towerHasTarget`; scratch `out` for `deathBlendAlphas`, parallel `carriedP`/`carriedGen` arrays on `DeathView`, one-time HP bar sizing in `EnemyView`; separated `PlotLayer` additive `highlights` container.
- **`6ec5d103`:** Deferred `MapView` backdrop blur/vignette/shadow canvases until letterbox bands open; deferred `AbilityFx` & `ItemFx` fallback canvases; moved `.pu-ab` ready pulse to compositor-only `opacity` on `.pu-ab::before`; eliminated per-frame DOM HUD allocations across `battle2d.ts` and HUD controllers.
- **`97b1f2ee`:** Quantized `Hud` horn countdown ring (240 → 60 steps) and `HeroLayer` respawn ring (60 steps) `Graphics` redraws.

### Round 3 (`bef3cbfd` .. `84a22215`)
- **CDP CPU, Heap-Allocation & Boottrace profiling on `1829ead0`** surfaced remaining wins: eager T1–T3 tower statics/sheets (~90 MB VRAM & 32 fetches at boot), unused hero `standing.webp` fetch, eager `SoldierLayer` flag/slash canvases + end-of-`layers.fx` additive batch break, two back-to-back `Game2D.prewarm()` GPU flushes, O(160)/O(64) `hideStale` loops, `HeroLayer.drawBars` `Graphics` triangulation on HP ticks, and per-frame `difficulty2d`/`specHint2d`/`coach2d` allocations.
- **`bef3cbfd`:** Added `onDone` callback to `TextureWarmupHandle.enqueue(extra, onDone)` so lazy tower/enemy attack sheets swap in only after strip-upload completes (zero mid-wave upload spikes); deferred T2/T3 static tower sprites + all T1–T3 attack/idle/turret sheets at boot (`ensureTowerTierStatic` prefetches next tier icon on build); skipped unused hero `standing.webp` when `idle.json` loads; made `SoldierLayer` flag/slash/fallen pools lazy and mounted slashes inside `FxLayer.additiveLayer`; consolidated `Game2D.prewarm()` to a single flushed shader+stage pass.
- **`64d92181`:** Replaced O(160)/O(64) stale sweeps in `EnemyLayer`/`ProjectileLayer` with compact `activeViews` swap-pop lists; replaced `HeroLayer` living HP-bar `Graphics` redraws with pooled `Sprite(Texture.WHITE)` sprites + once-drawn `hpBarGem`; eliminated per-frame template-string / `debug()` / `transform` allocations in `difficulty2d.ts`, `specHint2d.ts`, `coach2d.ts`, and `battle2d.ts`.
- **`d5cf27c3`:** Added 3 Pass 3 unit tests in `tests/render/perfAtlas.test.ts` (11 total).
- **`2736de3b`:** Added `videoEnabled` gate in `mapAnimLayer.ts`/`battle2d.ts` to skip software-WebGL `HTMLVideoElement` `texSubImage2D` (116–337 ms/f on SwiftShader) in unlocked Auto mode while preserving hardware GPUs and all explicit quality locks.
- **`84a22215`:** Coalesced rapid build→upgrade tower art loads via `Game2D.flushPendingTowerArt()` + `stillWanted` checks in `ensureTowerTierArt()` so superseded T1/T2 sheets are never fetched or uploaded to GPU VRAM (~120–160 MB VRAM saved on late-game T3 builds).
- **Final Verification & Full Gate (all PASS at `84a22215`):**
  - `i44` `?boottrace=1` warm median: `readyMs` `3,409 → 925 ms (-72.9%)`, `load-textures-and-sheets` `487 → 323 ms`, `calibrate-resolution` `37 → 19 ms`, boot sources `240 (224 uploaded) → 74 (61 uploaded)`, post-warmup VRAM `748.1 → 231.6 MB (-69.0%)`.
  - `qa/levelBoot.mjs` (`i07`, port `4641`): **PASS** (`framesWith50msOfUploads: 0`, `framesWith50msOfVideo: 0`, `gpuConfirmed: true`, `worstSliceMs: 2.6 ms`, warm `readyMs: 906 ms`, `load-textures-and-sheets: 220 ms`, `afterInteractive: 4,867 ms`).
  - `i44_high` (10 T3 towers all 8 types): draw calls `46/67/86 → 13/15/16`, VRAM `752.7 → 367.6 MB (-51.2%)`, script `6.62 ms/f`, alloc `1.44 KB/f`, frame p50/p95 `33.5 / 100.0 ms` (`20.8 fps`).
  - `i44_low`: `46.4 fps`, frame p50/p95 `16.7 / 33.4 ms (-66.6% p95)`, script `10.40 → 2.08 ms/f (-80.0%)`, alloc `6.1 → 0.77 KB/f (-87.4%)`.
  - `i45_boss`: draw calls `26/41/53 → 12/14/16`, VRAM `764.4 → 287.8 MB (-62.3%)`, script `14.05 → 5.79 ms/f (-58.8%)`, alloc `4.8 → 0.97 KB/f (-79.8%)`.
  - `endless_w32` (110 foes + 10 T3 towers): draw calls `64/106/125 → 14/14/14 (-78% / -87% / -89%)`, alloc `29.4 → 0.36 KB/f (-98.8%)`.
  - `world_map`: `52.7 fps`, frame p99 `233.3 → 50.0 ms`, script `0.56 → 0.18 ms/f (-67.9%)`.
  - 10 restarts on `i44`: `23.1 → 51.4 MB` (`25 → 34 tex`), 0 DOM node/listener leaks, 0 console/page errors.
  - Full gate green at `84a22215` and re-verified at `00dda9c4`: `tsc`, `lint`, `vitest` (`187 passed | 13 skipped (200)`, `2416 passed`), `sim:balance`, `sim:difficulty`, `sim:items --workers=2`, `sim:heroes`, `build` (`4.09s`).

### Round 5 (`00dda9c4`)
- **Audit of lazy asset loading & Tier-IV specialization paths** caught mid-wave synchronous GPU uploads for Tier-IV branch strips/portraits, a Tier-IV coalescing edge case in `Game2D.flushPendingTowerArt()`, a legacy non-ring tower static-swap edge case, and a per-tower per-frame `checkHasTarget` closure in `TowerLayer.syncRing()`.
- **`00dda9c4`:** Routed Tier-IV specialization branch strips (`TowerLayer.loadBranch`) and portraits (`specArt.ts` `loadSpecPortrait`/`prefetchSpecPortraits`) through `enqueueForWarmup` (`onDone`-gated); clamped `flushPendingTowerArt()` to `Math.min(3, tw.tier)` so rapid T2→T3→T4 upgrades never abort T3 fallback art; kept legacy non-ring `TowerLayer` sprites synced after lazy T2/T3 swaps; inlined `checkHasTarget` in `syncRing()`; added 2 unit tests in `tests/render/perfAtlas.test.ts` (13 total); full gate re-verified green.

## Decisions & Assumptions
- Kept all `src/render2d/fx/` untouched (`sky6-feel` ownership), `src/sim/**` untouched (`sky6-simperf`/`codex/waves`), `src/data/**` untouched (`codex/ch6-isles`/`sky6-foes`/`sky6-tower`).
- Gated lazy tower/enemy attack sheet activation behind strip-upload completion (`onDone`) so `qa/levelBoot.mjs` has zero mid-wave upload spikes even when building towers on frame 1 at 4× speed.
- Debug/QA scenes (`?ab`, `?bench`, `?zoo`, `?melee`, `?towers`, `?artcheck`) keep eager loading untouched.
- Software-WebGL ambient `<video>` skip applies only in unlocked Auto mode; hardware GPUs and explicit `?quality=` / user preset locks keep ambient video untouched.

## Next / Open
- Backlog complete on `hermes/sky6-perf`. Remaining GPU VRAM reduction (KTX2/Basis Universal texture compression) is an asset-pipeline change outside this branch's render-code scope.
