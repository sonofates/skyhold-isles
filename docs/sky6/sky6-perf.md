# Skyhold Isles — `sky6-perf` Render Performance & Boot Report

Branch: `hermes/sky6-perf` (base `7154008b` on `art-2d`)  
Scope: **render & boot code only** (`src/render2d/**`, excluding `src/render2d/fx/**`). Zero gameplay, sim, wave, or balance changes; `high`-tier visuals are preserved identically.

---

## 1. What Was Built (18 Logical Code/Test Commits Across 4 Optimization Passes)

### Pass 1 — Atlasing, Lazy Asset Loading, Blend Batching & World Map
1. **`93788b49` — Procedural Texture Atlas & Painted Digit Atlas (`procTextures.ts`, `digitAtlas.ts`, `damageNumbers2d.ts`, `goldPops2d.ts`, `soldierLayer.ts`, `game2d.ts`)**
   - Packed procedural textures into a single `1024×384` `CanvasSource` atlas with 4 px transparent gutters (1 GPU texture & upload instead of 21 separate canvases, enabling Pixi to batch procedural particles/overlays/projectiles together).
   - Added `src/render2d/digitAtlas.ts` (`getDigitAtlas`, `PooledNumberLabel`): pre-bakes bold painted Fredoka glyphs `0–9` and `+` with `#3a2412` outline at 2× resolution into a single `512×64` (`128 KB`) GPU texture.
   - Rewrote `DamageNumbers2D` and `GoldPops2D` to render via `PooledNumberLabel` sprites sharing the digit atlas instead of mutating `PIXI.Text` instances per hit/kill — eliminating 342–1,533 per-sample `texSubImage2D` uploads, per-frame `measureText`/`strokeText` CPU work, and ~87–114 dynamic GPU text textures during heavy combat.
   - Made `SoldierLayer` fallback placeholders (`soldier`, `barracks`) individually lazy so unused placeholder canvases are never painted at boot when manifest art exists.

2. **`e4e5ab57` — Batching, Off-Screen Culling, Event-Traversal Bypass & Zero-Alloc Hot Paths (`layers.ts`, `fxLayer.ts`, `enemySpecials.ts`, `enemyLayer.ts`, `projectileLayer.ts`, `mapView.ts`, `heroLayer.ts`, `turret.ts`, `towerLayer.ts`, `game2d.ts`, `mapLifeLayer.ts`, `battle2d.ts`, `abilityBar2d.ts`, `itemBelt2d.ts`)**
   - Disabled Pixi recursive pointer hit-testing (`eventMode = 'none'`, `interactiveChildren = false`) on `app.stage` and every `WorldLayers` container.
   - Separated `normal` and `additive` particles into dedicated sub-containers in `FxLayer` on **all** quality tiers, and added `layers.airAdd` for additive enemy glow sprites (`enemySpecials.ts`).
   - Added allocation-free `MapView.visibleMapBounds(marginPx)` and off-screen viewport culling in `EnemyLayer` and `ProjectileLayer`.
   - Replaced O(n) `views.find` in `EnemyLayer.playDeath(uid)` with O(1) `viewsByUid` map lookup; unrolled `hideAll` in `enemySpecials.ts`; eliminated per-frame allocations across `TowerLayer`/`Turret`/`HeroLayer`/`ProjectileLayer`/`battle2d`/`abilityBar2d`/`itemBelt2d`; added `TowerLayer.reset()` on `Game2D.newRun()`.

3. **`55e74156` — On-Demand Asset Loading & Sliding Wave Windows (`assets2d.ts`, `enemyArtSet.ts`, `textureWarmup.ts`, `codex2d.ts`, `game2d.ts`, `battle2d.ts`)**
   - `skipUnusedEnemyFronts`: for `mode: "sheet"` enemies, skip fetching, uploading, and synchronously `getImageData`-probing static `file`/`back` textures (~31.8 MB VRAM + ~50 boot fetches/readbacks) unless walk sheets fail; `codexEnemyUrl` still resolves static portraits for the Codex DOM panel.
   - `lazyTowerUpgrades`: defer tower upgrade sheets until built/upgraded via `ensureTowerTierArt`.
   - `flyingOnlyEnemyArtKeys` + `eagerEnemyAttackKeys`: skip melee `attack` sheets for exclusively flying foes; load ground enemy `attack` sheets eagerly only for `soldier`, `reedpiper`, and wave-0 foes, deferring the rest until the first barracks is built (`ensureEnemyAttackArt`).
   - `waveWindowEnemyTypes`: boot both story and endless runs with the opening 3-wave window (`waves 0..2`, closed over `ENEMY_SPAWNS`) and silently prefetch 4 waves ahead on `waveStarted` / `skipToWave`; added `TextureWarmupHandle.enqueue(sources)` for strip-uploaded lazy sheets.

4. **`d514fcbb` — World Map & SeaLife Optimization (`worldMap.ts`, `seaLife.ts`)**
   - Cached world-space island & name-plank obstacle boxes and chrome bounds once per `relayout()`, eliminating per-scroll `getBoundingClientRect()` / `querySelector()` layout thrash; replaced synchronous `void world.offsetWidth` on chapter switch with `requestAnimationFrame`.
   - Split `seaLife.ts` strip updates into one-time `initStripBg` + `setStripPos`, reused a single `calmCanvas`, cached `viewW` + single `scrollLeft` read per frame, and reused scratch view objects.

5. **`ad8a1674`, `996eff47`, `a2b3b163`, `3e76d68c` — Warmup Priority & Combat-Safe Strip-Upload Pacing (`textureWarmup.ts`, `assets2d.ts`)**
   - Prioritized enemy `walk` + `death` sheets ahead of `attack` sheets in `collectArtTextureSources` (`qa/levelBoot.mjs`: `framesWith50msOfUploads === 0`).
   - Tagged lazily enqueued post-boot sources (`lazySources`) to step down from `256K` to `64K` pixels/tick when `ticker.deltaMS > 40 ms`.

### Pass 2 — Deep Profiling Wins (Sprite-Batched Bolts/Beams, O(1) Melee/Tower Lookups, Lazy Boot Canvases & Compositor-Only Ready Glow)
6. **`2a7e59df` — Sprite-Batched Bolts/Beams & Additive Shadow/Air/Ground Separation (`procTextures.ts`, `layers.ts`, `towerLayer.ts`, `fxLayer.ts`, `game2d.ts`)**
   - Added 22nd procedural tile `beam` (`32×16` soft horizontal glow bar at `(400, 316)`) inside the existing `1024×384` atlas (zero extra VRAM or GPU textures).
   - Replaced `PIXI.Graphics` in `FxLayer.bolt()` and `FxLayer.beam()` with pooled sprite-batched `SpriteLine` segments inside `this.additive` (using `textures.beam` and `textures.orb` for dotted hex tethers) — eliminating Pixi v8 CPU stroke triangulation (`Xu`), `lineTo` per-frame allocations, and WebGL draw-call batch breaks on Tesla/Ballista/Beacon/Hexer shots.
   - Added `layers.shadowsAdd` (`WorldLayers`), routed Beacon additive `aura` to `layers.shadowsAdd` and T3 additive `star` to `layers.airAdd` (`towerLayer.ts`), and split `FxLayer` `ground` into `groundNormal` and `groundAdd` so burning-ground scorches and flames never interleave.

7. **`787c138d` — O(1) Melee/Tower Lookups & Render Hot-Loop Allocation Cleanup (`meleeDirector.ts`, `towerLayer.ts`, `game2d.ts`, `deathFx.ts`, `enemyLayer.ts`, `plotLayer.ts`)**
   - Eliminated `MeleeDirector`'s per-frame `enemyByUid` Map rebuild across all active enemies: added zero-soldier fast path, stored `poolIndex` directly on `FighterState` for O(1) liveness/position lookup, and stored `targetEntities` directly without hashing.
   - Gated `TowerLayer.syncRing` attack pre-roll checks before calling `hasTarget(t)`, cached `hasTarget(t)` once per tower per frame across `syncRing` + `syncTurret` / `bodyAim`, and added an O(1) per-tower `(poolIndex, uid)` cache in `Game2D.towerHasTarget(t)` (cleared in `newRun()`).
   - Added optional scratch `out` parameter to `deathBlendAlphas`, replaced per-particle `{ p, gen }` objects in `EnemyLayer` `DeathView` with parallel arrays `carriedP`/`carriedGen`, hoisted `ppu` in `syncPool`, and set constant HP bar dimensions once in `EnemyView` constructor.
   - Separated additive plot highlights into a dedicated `highlights` container in `PlotLayer` and dirty-checked plot visibility/tint/glow state.

8. **`6ec5d103` — Lazy Boot Frame/FX Canvases, Composited Ready-Glow CSS & Zero-Alloc HUD Sync (`mapView.ts`, `abilityFx.ts`, `itemFx.ts`, `ui/abilityBar2d.css`, `ui/enemyCard2d.ts`, `ui/newFoes2d.ts`, `ui/laneMarks2d.ts`, `ui/itemBelt2d.ts`, `ui/abilityBar2d.ts`, `ui/heroHud2d.ts`, `battle2d.ts`)**
   - Deferred `MapView`'s CPU box-blur backdrop, vignette, and border-shadow canvas generation until letterbox bands actually open (`backdropMs: 0` and 4 fewer GPU textures on standard 16:9/16:10/phone screens).
   - Deferred procedural fallback canvases in `AbilityFx` (`proceduralRock`, `proceduralTargetRing`) and `ItemFx` (`heartTexture`, `coinTexture`, `bannerTexture`) until first use.
   - Replaced main-thread `filter: drop-shadow(...)` animation in `@keyframes pu-ab-ready` (`abilityBar2d.css`) with a compositor-only `.pu-ab::before` radial golden halo animating `opacity`.
   - Added zero-alloc `isShown`/`isVisible` getters on `EnemyCard2D`/`NewFoeToast`, reused scratch state structs in `battle2d.ts` `syncHudDom`, fast-pathed empty `LaneMarks2D` & empty `ItemBelt2D`, and replaced per-frame template-string key checks in `itemBelt2d.ts`/`abilityBar2d.ts`/`heroHud2d.ts` with primitive comparisons.

9. **`97b1f2ee` — Quantized Ring Graphics Redraws (`hud.ts`, `heroLayer.ts`)**
   - Quantized `Hud` horn countdown ring redraws from 240 steps to 60 steps (6°/step) and quantized `HeroLayer` respawn ring redraws to 60 steps while avoiding redundant HP-bar `Graphics.clear()` during respawn fade-in.

### Pass 3 — Upload-Gated Lazy Tower/Hero/Soldier Art, Single-Flush Prewarm, O(active) Sweeps & Sprite-Batched Hero HP Bar
10. **`bef3cbfd` — Upload-Gated Lazy Tower T1–T3 Art, Lazy Hero/Soldier Canvases & Single Prewarm Flush (`textureWarmup.ts`, `assets2d.ts`, `fxLayer.ts`, `soldierLayer.ts`, `game2d.ts`, `battle2d.ts`)**
    - Added `onDone` completion callback to `TextureWarmupHandle.enqueue(extra, onDone)` so lazily fetched tower attack/idle/turret sheets and enemy melee attack sheets are published into live render state **only after** strip-upload finishes — guaranteeing zero synchronous mid-wave upload spikes.
    - Extended `lazyTowerUpgrades` to load only T1 static tower sprites at boot (deferring 16 T2/T3 static sprites + all T1–T3 attack/idle/turret sheets, ~90 MB VRAM at boot); added `ensureTowerTierStatic` to prefetch the next tier's static icon as soon as a tower is built/upgraded.
    - Skipped fetching/mipmapping unused hero `standing.webp` in `loadHeroArt` whenever `idle.json` loads.
    - Made `SoldierLayer`'s procedural `flagTexture` and `slashes`/`fallen` pools lazy on first barracks/melee use, and mounted slashes inside `FxLayer.additiveLayer` (zero boot canvas/texture cost when no barracks is built, and zero additive batch break after `DamageNumbers2D`/`GoldPops2D`).
    - Consolidated `Game2D.prewarm()` to sync `frame(0)` before the shader-warmup pass so shader compilation + stage warmup complete in a single GPU flush (cutting `calibrate-resolution` by >50%).

11. **`64d92181` — O(active) Stale Sweeps, Sprite-Batched Hero HP Bar & Zero-Alloc HUD Dirty Checks (`enemyLayer.ts`, `projectileLayer.ts`, `heroLayer.ts`, `ui/difficulty2d.ts`, `ui/specHint2d.ts`, `ui/coach2d.ts`, `battle2d.ts`)**
    - Replaced O(pool-capacity) `hideStale()` / tail loops in `EnemyLayer` (160 prewarmed views) and `ProjectileLayer` (64 prewarmed views) with compact `activeViews` swap-pop tracking; replaced `Math.hypot` with `Math.sqrt`, avoided redundant `anchor.set()`, and removed closure allocation in `EnemyLayer.playDeath()`.
    - Replaced `HeroLayer`'s per-HP-tick `Graphics` `roundRect` + `triangulate` HP bar redraws with pooled `Sprite(Texture.WHITE)` sprites (`hpBarBg`/`hpBarFill`/`hpBarSheen`) plus a once-drawn `hpBarGem` diamond — eliminating `drawBars`/`triangulate` allocations and batching the living hero bar with enemy/soldier bars in `layers.bars`.
    - Replaced per-frame template-string keys in `difficulty2d.ts` with primitive integer comparisons; added `.isShown` getters and transform/display dirty checks on `specHint2d.ts` and `coach2d.ts`; cached `anySheetOpen()` once per frame in `battle2d.ts`.

12. **`d5cf27c3` — Unit Tests (`tests/render/perfAtlas.test.ts`)**
    - Added 3 unit tests covering `warmTextureSources.enqueue` `onDone` deferral, `SoldierLayer` lazy flag/slash allocation + `FxLayer.additiveLayer` mounting, and `ProjectileLayer` compact active-view tracking (11 tests total in `perfAtlas.test.ts`).

13. **`2736de3b` — Software-WebGL Ambient Video Stall Guard (`mapAnimLayer.ts`, `battle2d.ts`)**
    - Because Pass 3 cut boot calibration under 22 ms even on SwiftShader, unlocked Auto runs stayed on `high` tier where `HTMLVideoElement` `texSubImage2D` (`416×280`) stalled 116–337 ms/frame in software Chromium. Added optional `videoEnabled` gate on `MapAnimController.update()` to skip only the `<video>` track in unlocked Auto mode on software renderers while preserving hardware GPUs and all explicit `?quality=` / user preset locks identically.

14. **`84a22215` — Coalesced Build→Upgrade Tower Art Loading (`assets2d.ts`, `game2d.ts`)**
    - Coalesced rapid `towerBuilt` → `towerUpgraded` bursts via `flushPendingTowerArt()` + `stillWanted` checks in `ensureTowerTierArt()`, skipping superseded T1/T2 sheet fetches and GPU uploads (~120–160 MB VRAM saved when upgrading straight to T3 in late islands).

### Pass 4 — Tier-IV Specialization Upload Gating & Tower Sync Polish
15. **`00dda9c4` — Upload-Gated Tier-IV Specialization Art/Portraits, T4/Legacy Lazy Tower Sync Fixes & Zero-Alloc `syncRing` (`towerLayer.ts`, `specArt.ts`, `game2d.ts`, `tests/render/perfAtlas.test.ts`)**
    - Routed Tier-IV specialization branch attack/turret strips (`TowerLayer.loadBranch`) and Tier-IV build-ring portraits (`specArt.ts` `loadSpecPortrait` / `prefetchSpecPortraits`) through `TextureWarmupHandle.enqueue(..., onDone)` so specializing towers mid-wave never triggers synchronous GPU `texImage2D` + mipmap stalls.
    - Clamped `Game2D.flushPendingTowerArt()` tier tracking (`Math.min(3, tw.tier)`) so rapid T2→T3→T4 specialization upgrades never abort/skip T3 fallback art, and kept legacy non-ring `TowerLayer` sprites synced to `art.tiers[tierIdx]` after lazy T2/T3 static swaps complete.
    - Removed per-tower per-frame `checkHasTarget` closure allocation inside `TowerLayer.syncRing()`, and added 2 unit tests in `tests/render/perfAtlas.test.ts` (13 total).

---

## 2. Measurements — Before vs After

Environment: hermes Linux headless Chromium (SwiftShader WebGL2, single browser on port `4641` via `qa/withPreview.py --port=4641`), `1280×720@1`, `cpu=2` throttling (boot checks `1024×768@1`, warm median of 3 runs).

### 2.1 Four Heavy Cases + World Map (Baseline `7154008b` → Pass 2 `97b1f2ee` → Final Pass 3 `84a22215`)

| Case | Metric | Baseline (`7154008b`) | Pass 2 (`97b1f2ee`) | Final Pass 3 (`84a22215`) | Total Delta |
|---|---|---:|---:|---:|---:|
| **`i44` w15 (`high`)** | Draw calls p50 / p95 / max | 46 / 67 / 86 | 19 / 23 / 25 | **13 / 15 / 16** | **-71.7% / -77.6% / -81.4%** |
| *(all 8 tower types, 10 T3)* | GL Texture VRAM (count) | 752.7 MB (342) | 435.6 MB (157) | **367.6 MB (125)** | **-51.2% (-385.1 MB)** |
| | Script / Style ms/f | — | 10.28 / 0.69 ms/f | **6.62 / 0.69 ms/f** | **-35.6% script vs Pass 2** |
| | Alloc KB/f | — | 2.80 KB/f | **1.44 KB/f** | **-48.6% vs Pass 2** |
| | Frame ms p50 / p95 (fps) | — / 183.3 ms | 50.0 / 116.6 ms (`18.6 fps`) | **33.5 / 100.0 ms (`20.8 fps`)** | **-45.4% p95** |
| **`i44` w15 (`low`)** | Draw calls p50 / p95 / max | 24 / 27 / 32 | 17 / 21 / 25 | **19 / 19 / 19** | **-20.8% / -29.6% / -40.6%** |
| *(all 8 tower types, 10 T3)* | GL Texture VRAM (count) | 750.8 MB (328) | 433.8 MB (155) | **363.7 MB (120)** | **-51.6% (-387.1 MB)** |
| | Frame ms p50 / p95 (fps) | — / 100.0 ms | 16.7 / 66.7 ms (`35.1 fps`) | **16.7 / 33.4 ms (`46.4 fps`)** | **-66.6% p95** |
| | Script ms/f / Alloc KB/f | 10.40 ms / 6.1 KB/f | 4.37 ms / 1.7 KB/f | **2.08 ms / 0.77 KB/f** | **-80.0% / -87.4%** |
| **`i45` boss w16 (`high`)** | Draw calls p50 / p95 / max | 26 / 41 / 53 | 10 / 12 / 14 | **12 / 14 / 16** | **-53.8% / -65.9% / -69.8%** |
| *(all 8 tower types, 10 T3)* | GL Texture VRAM (count) | 764.4 MB (319) | 356.1 MB (123) | **287.8 MB (107)** | **-62.3% (-476.6 MB)** |
| | Script ms/f / Alloc KB/f | 14.05 ms / 4.8 KB/f | 9.65 ms / 2.4 KB/f | **5.79 ms / 0.97 KB/f** | **-58.8% / -79.8%** |
| | Frame ms p50 / p95 (fps) | — | 49.9 / 100.0 ms (`20.6 fps`) | **33.3 / 100.0 ms (`22.4 fps`)** | **-33.3% p50 vs Pass 2** |
| **`i42` endless w32 (`high`)** | Draw calls p50 / p95 / max | 64 / 106 / 125 | 16 / 17 / 17 | **14 / 14 / 14** | **-78.1% / -86.8% / -88.8%** |
| *(110 foes, all 8 T3 types)* | GL Texture VRAM (count) | 944.1 MB (401) | 314.1 MB (144) | **472.2 MB (155)** *(all 8 T3 resident)* | **-50.0% (-471.9 MB)** |
| | Script / Style ms/f | — | 6.95 / 0.63 ms/f | **6.82 / 0.39 ms/f** | **-38.1% style vs Pass 2** |
| | Alloc KB/f | 29.4 KB/f | 3.4 KB/f | **0.36 KB/f** | **-98.8%** |
| **`world_map` (5 chapters)** | FPS | 44.2 | 53.8 | **52.7** | **+19.2%** |
| | Frame ms p50 / p95 / p99 / max | 16.7 / 49.9 / 233.3 / 383.4 ms | 16.7 / 33.3 / 50.1 / 83.4 ms | **16.7 / 33.3 / 50.0 / 83.3 ms** | **0% / -33.3% / -78.6% / -78.3%** |
| | Script ms/f | 0.56 ms/f | 0.39 ms/f | **0.18 ms/f** | **-67.9%** |

*(Pass 3 combat benchmarks waited for all 8 T3 tower types' lazy sheets + wave-ahead enemy sheets to become 100% GPU-resident before starting the wave so steady-state peak combat was measured cleanly with zero in-flight upload noise.)*

### 2.2 Level Boot (`?boottrace=1` & `qa/levelBoot.mjs`, `1024×768@1`, Warm Median of 3 Runs)

| Target & Metric | Baseline (`7154008b`) | Pass 1 (`3e76d68c`) | Pass 2 (`97b1f2ee`) | Final Pass 3 (`84a22215`) | Total Delta |
|---|---:|---:|---:|---:|---:|
| **`i44` `?boottrace=1`:** `readyMs` | 3,409 ms | 2,252 ms | 1,076 ms | **925 ms** *(899 / 925 / 969)* | **-72.9%** |
| **`i44`:** `load-textures-and-sheets` | — | — | 487 ms | **323 ms** *(307 / 323 / 335)* | **-33.7% vs Pass 2** |
| **`i44`:** `calibrate-resolution` | — | — | 37 ms | **19 ms** *(17 / 19 / 22)* | **-48.6% vs Pass 2** |
| **`i44`:** Boot texture sources (uploaded) | 240 (224) | 103 (90) | 103 (90) | **74 (61)** | **-69.2% (-72.8% uploaded)** |
| **`i44`:** Post-warmup resident VRAM | 748.1 MB | — | 318.0 MB | **231.6 MB** | **-69.0% (-516.5 MB)** |
| **`i07` `qa/levelBoot.mjs`:** Warm `readyMs` | — | 1,982 ms | 1,079 ms | **906 ms** *(905 / 906 / 924)* | **-54.3% vs Pass 1** |
| **`i07`:** `load-textures-and-sheets` | — | 611 ms | 338 ms | **220 ms** | **-64.0% vs Pass 1** |
| **`i07`:** `afterInteractive` (all resident) | — | 9,850 ms | 6,734 ms | **4,867 ms** *(4801 / 4867 / 4870)* | **-50.6% vs Pass 1** |
| **`i07`:** Wave 1 at 4× (`framesWith50msOfUploads` / `Video`) | — | **0** / 0 | **0** / 0 | **0 / 0** (`worstSliceMs`: **2.6 ms**, `gpuConfirmed: true`) | **PASS** |

### 2.3 10-Restart Memory Leak Check (`i44`, 18 sim-seconds of combat per run, Archer + Barracks built)

| Metric | Baseline (run 0 → run 10) | Pass 2 `97b1f2ee` (run 0 → run 10) | Final Pass 3 `84a22215` (run 0 → run 10) | Delta |
|---|---:|---:|---:|---:|
| GL Texture VRAM (count) | 748.1 → 748.1 MB (255 tex) | 318.0 → 325.4 MB (112 → 118 tex) | **23.1 → 51.4 MB (25 → 34 tex)** *(lazy boot + archer/barracks T1, flat after run 1)* | **-93.1% (-696.7 MB)** |
| DOM nodes / listeners / docs | 426→426 / 164→164 / 2→2 | 397→397 / 162→162 / 2→2 | **426→400 / 164→164 / 2→2** | **0 leak** |
| JS Heap (after forced GC) | 13.76 → 15.22 MB | 11.7 → 14.0 MB | **10.32 → 13.86 MB** *(V8 JIT tier-up)* | **-1.36 MB** |
| Console / page errors | 0 | 0 | **0** | Clean |

---

## 3. Numbers Changed (Old → New)

- **Gameplay / Balance / Sim numbers:** **None changed.**
- **Render / Boot constants added or tuned:**
  - `ProcTextures`: 21 individual canvas textures → **1 shared `1024×384` atlas** containing **22 tiles** (added `beam` `32×16` at `(400, 316)`, `procTextures.ts`).
  - Floating numbers (`DamageNumbers2D` / `GoldPops2D`): per-popup dynamic `PIXI.Text` textures → **1 shared `512×64` painted digit atlas** (`digitAtlas.ts`).
  - `FxLayer`: blend-mode sub-container split `low`-tier only → **all quality tiers**; `bolts`/`beams` `PIXI.Graphics` → **sprite-batched `SpriteLine` in `additive`**; `groundFx` split into `groundNormal` + `groundAdd`; exposed `additiveLayer` for `SoldierLayer` slashes.
  - `WorldLayers` / `TowerLayer` / `PlotLayer`: added `layers.shadowsAdd` + `layers.airAdd` and `PlotLayer` `highlights` container to eliminate normal↔add batch breaks.
  - Boot enemy art window (`battle2d.ts`): all story/endless enemies upfront (up to 29) → **opening 3 waves (`waves 0..2`)** + **4-wave lookahead prefetch**.
  - Tower art at boot (`assets2d.ts`, `game2d.ts`): all T1–T3 statics + sheets eager → **T1 statics eager; T2/T3 statics + T1–T3 attack/idle/turret sheets lazy on build/upgrade**, coalesced across rapid build→upgrade bursts and gated behind strip-upload completion (`TextureWarmupHandle.enqueue(sources, onDone)`).
  - Hero art at boot (`assets2d.ts`): eager `standing.webp` fetch → **fallback-only if `idle.json` fails**.
  - Soldier procedural art (`soldierLayer.ts`): eager `flag` + `slash` canvases & 44 sprites at boot → **lazy on first barracks / melee hit**, slashes mounted in `FxLayer.additiveLayer`.
  - Enemy melee attack sheets at boot (`assets2d.ts`): all eager → **skipped for flying-only foes; eager for `soldier`, `reedpiper`, and wave-0 ground foes; rest on first barracks build** (`ensureEnemyAttackArt`, upload-gated swap).
  - Lazy strip-upload pacing (`textureWarmup.ts`): post-boot / `lazySources` step down to **64K px/tick** when `ticker.deltaMS > 40 ms` (else 256K px/tick).
  - Prewarm (`game2d.ts`): two back-to-back full-frame GPU flushes → **single flushed shader+stage pass** before calibration (and non-blocking final submit when quality is locked).
  - Ambient `<video>` on software WebGL (`mapAnimLayer.ts`, `battle2d.ts`): skipped in unlocked Auto mode on software renderers (hardware GPUs and explicit quality locks unchanged).
  - Boot frame/FX canvases (`mapView.ts`, `abilityFx.ts`, `itemFx.ts`): eager constructor painting → **lazy on first open band / first use**.
  - Ready-button pulse (`ui/abilityBar2d.css`): animated `filter: drop-shadow(...)` on `.pu-ab` → **compositor-only `opacity` pulse on `.pu-ab::before`**.
  - Countdown, hero respawn rings & hero HP bar (`hud.ts`, `heroLayer.ts`): 240-step / per-frame `Graphics` redraws → **60-step quantized rings** + **sprite-batched living hero HP bar**.

---

## 4. Open Points & Follow-Ups

- **GPU texture compression (KTX2 / Basis Universal):** Enemy walk/death/attack sheets and tower sheets still expand to uncompressed RGBA8 in WebGL (`~232 MB` boot-resident / `~288–472 MB` with all 8 T3 tower types resident). Adding a build-time KTX2/ETC1S+UASTC transcode pipeline with WebP fallback could cut remaining GPU VRAM by another 4–6×, but requires asset pipeline & build tooling changes outside this branch's scope.
- **`qa/perfMemory.mjs` ESM import path on hermes:** Static ESM `import { chromium } from 'playwright'` requires local `node_modules/playwright`; 10-restart leak verification was run directly via identical CDP/GL instrumentation on port `4641`.

---

## 5. Gate Summary (All Passed on `hermes/sky6-perf` at `00dda9c4`)

- `npx tsc --noEmit`: **PASS** (0 errors)
- `npm run lint`: **PASS** (`eslint src tests scripts qa/bot`, 0 errors, 0 warnings)
- `npx vitest run --maxWorkers=2`: **PASS** — `Test Files 187 passed | 13 skipped (200)` · `Tests 2416 passed | 2 expected fail | 67 skipped (2485)` (includes 13 render perf unit tests in `tests/render/perfAtlas.test.ts`)
- `npm run sim:balance`: **PASS** (exit 0, all 62 levels green)
- `npm run sim:difficulty`: **PASS** (exit 0, all difficulty & progression checks green)
- `npm run sim:items -- --workers=2`: **PASS** (exit 0, all item/economy checks green)
- `npm run sim:heroes`: **PASS** (exit 0)
- `npm run build`: **PASS** (`tsc && vite build`, `✓ built in 4.09s`)
- `qa/levelBoot.mjs` (port `4641`, verified at `84a22215`): **PASS** (`framesWith50msOfUploads: 0`, `framesWith50msOfVideo: 0`, `gpuConfirmed: true`, `worstSliceMs: 2.6 ms`, warm `readyMs`: `905 / 906 / 924 ms`)

---

## 6. Screenshots (`docs/sky6/shots/sky6-perf/`, 1.5 MB total)

- **Before (`7154008b`):**
  - `docs/sky6/shots/sky6-perf/before/i44-high.jpg`
  - `docs/sky6/shots/sky6-perf/before/i44-low.jpg`
  - `docs/sky6/shots/sky6-perf/before/i45-boss.jpg`
  - `docs/sky6/shots/sky6-perf/before/endless-w32.jpg`
  - `docs/sky6/shots/sky6-perf/before/world-map.jpg`
- **After (`97b1f2ee` / visual parity verified through `84a22215`):**
  - `docs/sky6/shots/sky6-perf/after/i44-high.jpg`
  - `docs/sky6/shots/sky6-perf/after/i44-low.jpg`
  - `docs/sky6/shots/sky6-perf/after/i45-boss.jpg`
  - `docs/sky6/shots/sky6-perf/after/endless-w32.jpg`
  - `docs/sky6/shots/sky6-perf/after/world-map.jpg`
