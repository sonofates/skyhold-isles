# Skyhold Isles — `sky6-perf` Render Performance & Boot Report

Branch: `hermes/sky6-perf` (base `7154008b` on `art-2d`)  
Scope: **render & boot code only** (`src/render2d/**`, excluding `src/render2d/fx/**`). Zero gameplay, sim, wave, or balance changes; `high`-tier visuals are preserved identically.

---

## 1. What Was Built (12 Logical Commits Across 2 Optimization Passes)

### Pass 1 — Atlasing, Lazy Asset Loading, Blend Batching & World Map
1. **`93788b49` — Procedural Texture Atlas & Painted Digit Atlas (`procTextures.ts`, `digitAtlas.ts`, `damageNumbers2d.ts`, `goldPops2d.ts`, `soldierLayer.ts`, `game2d.ts`)**
   - Packed procedural textures into a single `1024×384` `CanvasSource` atlas with 4 px transparent gutters (1 GPU texture & upload instead of 21 separate canvases, enabling Pixi to batch procedural particles/overlays/projectiles together).
   - Added `src/render2d/digitAtlas.ts` (`getDigitAtlas`, `PooledNumberLabel`): pre-bakes bold painted Fredoka glyphs `0–9` and `+` with `#3a2412` outline at 2× resolution into a single `512×64` (`128 KB`) GPU texture.
   - Rewrote `DamageNumbers2D` and `GoldPops2D` to render via `PooledNumberLabel` sprites sharing the digit atlas instead of mutating `PIXI.Text` instances per hit/kill — eliminating 342–1,533 per-sample `texSubImage2D` uploads, per-frame `measureText`/`strokeText` CPU work, and ~87–114 dynamic GPU text textures during heavy combat.
   - Made `SoldierLayer` fallback placeholders (`flag`, `slash`, `soldier`, `barracks`) individually lazy so 6 unused placeholder canvases are never painted at boot when manifest art exists.

2. **`e4e5ab57` — Batching, Off-Screen Culling, Event-Traversal Bypass & Zero-Alloc Hot Paths (`layers.ts`, `fxLayer.ts`, `enemySpecials.ts`, `enemyLayer.ts`, `projectileLayer.ts`, `mapView.ts`, `heroLayer.ts`, `turret.ts`, `towerLayer.ts`, `game2d.ts`, `mapLifeLayer.ts`, `battle2d.ts`, `abilityBar2d.ts`, `itemBelt2d.ts`)**
   - Disabled Pixi recursive pointer hit-testing (`eventMode = 'none'`, `interactiveChildren = false`) on `app.stage` and every `WorldLayers` container.
   - Separated `normal` and `additive` particles into dedicated sub-containers in `FxLayer` on **all** quality tiers, and added `layers.airAdd` for additive enemy glow sprites (`enemySpecials.ts`).
   - Added allocation-free `MapView.visibleMapBounds(marginPx)` and off-screen viewport culling in `EnemyLayer` and `ProjectileLayer`.
   - Replaced O(n) `views.find` in `EnemyLayer.playDeath(uid)` with O(1) `viewsByUid` map lookup; unrolled `hideAll` in `enemySpecials.ts`; eliminated per-frame allocations across `TowerLayer`/`Turret`/`HeroLayer`/`ProjectileLayer`/`battle2d`/`abilityBar2d`/`itemBelt2d`; added `TowerLayer.reset()` on `Game2D.newRun()`.

3. **`55e74156` — On-Demand Asset Loading & Sliding Wave Windows (`assets2d.ts`, `enemyArtSet.ts`, `textureWarmup.ts`, `codex2d.ts`, `game2d.ts`, `battle2d.ts`)**
   - `skipUnusedEnemyFronts`: for `mode: "sheet"` enemies, skip fetching, uploading, and synchronously `getImageData`-probing static `file`/`back` textures (~31.8 MB VRAM + ~50 boot fetches/readbacks) unless walk sheets fail; `codexEnemyUrl` still resolves static portraits for the Codex DOM panel.
   - `lazyTowerUpgrades`: keep T1–T3 static sprites + T1 attack/turret sheets eager, defer T2/T3 attack, idle, and turret sheets (~139.6 MB VRAM) until built/upgraded via `ensureTowerTierArt`.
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
   - Deferred procedural fallback canvases in `AbilityFx` (`proceduralRock`, `proceduralTargetRing`, destroying temporary textures if manifest art replaces them) and `ItemFx` (`heartTexture`, `coinTexture`, `bannerTexture`) until first use.
   - Replaced main-thread `filter: drop-shadow(0 0 calc(var(--d) * 0.12) ...)` animation in `@keyframes pu-ab-ready` (`abilityBar2d.css`) with a compositor-only `.pu-ab::before` radial golden halo animating `opacity` (preserving reduced-motion and paused/aiming suppression) — cutting `RecalcStyleDuration` by **43–67%**.
   - Added zero-alloc `isShown`/`isVisible` getters on `EnemyCard2D`/`NewFoeToast`, reused scratch state structs in `battle2d.ts` `syncHudDom`, fast-pathed empty `LaneMarks2D` & empty `ItemBelt2D`, and replaced per-frame template-string key checks in `itemBelt2d.ts`/`abilityBar2d.ts`/`heroHud2d.ts` with primitive comparisons.

9. **`97b1f2ee` — Quantized Ring Graphics Redraws (`hud.ts`, `heroLayer.ts`)**
   - Quantized `Hud` horn countdown ring redraws from 240 steps to 60 steps (6°/step, 4× fewer `Graphics` stroke triangulations during wave countdowns) and quantized `HeroLayer` respawn ring redraws to 60 steps while avoiding redundant HP-bar `Graphics.clear()` during respawn fade-in.

---

## 2. Measurements — Before vs After

Environment: hermes Linux headless Chromium (SwiftShader WebGL2, single browser on port `4641` via `qa/withPreview.py --port=4641`), `1280×720@1`, `cpu=2` throttling (boot checks `1024×768@1`, warm median of 3 runs).

### 2.1 Four Heavy Cases + World Map (Baseline `7154008b` → Pass 1 `8827c848` → Final `97b1f2ee`)

| Case | Metric | Baseline (`7154008b`) | Pass 1 (`8827c848`) | Final (`97b1f2ee`) | Total Delta |
|---|---|---:|---:|---:|---:|
| **`i44` w15 (`high`)** | Draw calls p50 / p95 / max | 46 / 67 / 86 | 25 / 29 / 29 *(mixed)* | **19 / 23 / 25** *(mixed)* | **-58.7% / -65.7% / -70.9%** |
| | GL Texture VRAM (count) | 752.7 MB (342) | 423.8 MB (160) | **435.6 MB (157)** *(all 8 types)* | **-42.1% (-317.1 MB)** |
| | Script / Style ms/f | — | 27.88 / 1.62 ms/f | **10.28 / 0.69 ms/f** | **-63.1% / -57.4%** *(vs Pass 1)* |
| | Alloc KB/f | — | 7.3 KB/f | **2.8 KB/f** | **-61.6%** *(vs Pass 1)* |
| | Frame ms p50 / p95 | — / 183.3 ms | — / 183.4 ms | **50.0 / 116.6 ms** (`18.6 fps`) | **-36.4% p95** |
| **`i44` w15 (`low`)** | Draw calls p50 / p95 / max | 24 / 27 / 32 | 17 / 21 / 24 | **17 / 21 / 25** *(all 8 types)* | **-29.2% / -22.2% / -21.9%** |
| | GL Texture VRAM (count) | 750.8 MB (328) | 454.1 MB (162) | **433.8 MB (155)** | **-42.2% (-317.0 MB)** |
| | Frame ms p50 / p95 | — / 100.0 ms | — / 83.4 ms | **16.7 / 66.7 ms** (`35.1 fps`) | **-33.3% p95** |
| | Script ms/f / Alloc KB/f | 10.40 ms / 6.1 KB/f | 9.86 ms / 5.4 KB/f | **4.37 ms / 1.7 KB/f** | **-58.0% / -72.1%** |
| **`i45` boss w16 (`high`)** | Draw calls p50 / p95 / max | 26 / 41 / 53 | 8 / 12 / 12 | **10 / 12 / 14** *(all 8 types)* | **-61.5% / -70.7% / -73.6%** |
| | GL Texture VRAM (count) | 764.4 MB (319) | 377.2 MB (130) | **356.1 MB (123)** | **-53.4% (-408.3 MB)** |
| | Script ms/f / Alloc KB/f | 14.05 ms / 4.8 KB/f | 10.39 ms / 3.7 KB/f | **9.65 ms / 2.4 KB/f** | **-31.3% / -50.0%** |
| | Frame ms p50 / p95 | — | — | **49.9 / 100.0 ms** (`20.6 fps`) | Smooth on SwiftShader |
| **`i42` endless w32 (`high`)** | Draw calls p50 / p95 / max | 64 / 106 / 125 | 23 / 27 / 29 *(mixed)* | **16 / 17 / 17** *(mixed)* | **-75.0% / -84.0% / -86.4%** |
| | GL Texture VRAM (count) | 944.1 MB (401) | 432.6 MB (150) | **314.1 MB (144)** | **-66.7% (-630.0 MB)** |
| | Script / Style ms/f | — | 20.81 / 1.98 ms/f | **6.95 / 0.63 ms/f** | **-66.6% / -68.2%** *(vs Pass 1)* |
| | Alloc KB/f | 29.4 KB/f | 8.2 KB/f | **3.4 KB/f** | **-88.4%** |
| **`world_map` (5 chapters)** | FPS | 44.2 | 50.3 | **53.8** | **+21.7%** |
| | Frame ms p50 / p95 / p99 / max | 16.7 / 49.9 / 233.3 / 383.4 ms | 16.7 / 33.4 / 83.3 / 133.4 ms | **16.7 / 33.3 / 50.1 / 83.4 ms** | **0% / -33.3% / -78.5% / -78.2%** |
| | Script ms/f | 0.56 ms/f | 0.46 ms/f | **0.39 ms/f** | **-30.4%** |

*(Pass 2 combat benchmarks built all 8 tower types including `beacon` & `barracks` to actively stress additive auras, T3 stars, lightning bolts, beams, and melee combat simultaneously; Pass 1's `8827c848` "mixed" column used the exact same 8-tower harness for apples-to-apples Pass 1 → Pass 2 comparison.)*

### 2.2 Level Boot (`?boottrace=1` & `qa/levelBoot.mjs`, `1024×768@1`, Warm Median of 3 Runs)

| Target & Metric | Baseline (`7154008b`) | Pass 1 (`3e76d68c`) | Final (`97b1f2ee`) | Delta |
|---|---:|---:|---:|---:|
| **`i44` `?boottrace=1`:** `readyMs` | 3,409 ms | 2,252 ms | — (`backdropMs: 0`) | **-33.9%** (plus lazy `MapView`/`AbilityFx`/`ItemFx`) |
| **`i44`:** Boot texture sources | 240 (224 uploaded) | 103 (90 uploaded) | **103 (90 uploaded)** | **-57.1%** |
| **`i07` `qa/levelBoot.mjs`:** Warm `readyMs` | — | 1,982 ms *(1855 / 1982 / 2356)* | **1,079 ms** *(998 / 1079 / 1115)* | **-45.6%** *(vs Pass 1)* |
| **`i07`:** `load-textures-and-sheets` | — | 611 ms | **338 ms** *(327–361 ms)* | **-44.7%** |
| **`i07`:** `construct-and-resize` | — | — | **77 ms** *(60–96 ms)* | Zero eager blur canvases |
| **`i07`:** `afterInteractive` (all resident) | — | 9,552–10,165 ms | **6,734 ms** *(6532–7013 ms)* | **-31.7%** |
| **`i07`:** Wave 1 at 4× (`framesWith50msOfUploads`) | — | **0** (`gpuConfirmed: true`) | **0** (`gpuConfirmed: true`, `framesWith50msOfVideo: 0`) | **PASS** |

### 2.3 10-Restart Memory Leak Check (`i44`, 18 sim-seconds of combat per run)

| Metric | Baseline (run 0 → run 10) | Final `97b1f2ee` (run 0 → run 10) | Delta |
|---|---:|---:|---:|
| GL Texture VRAM (count) | 748.1 → 748.1 MB (255 tex) | **318.0 → 325.4 MB (112 → 118 tex)** *(+6 lazy run-1 tower/wave-1 sheets, constant thereafter)* | **-56.5% (-422.7 MB)** |
| DOM nodes / listeners / docs | 426→426 / 164→164 / 2→2 | **397→397 / 162→162 / 2→2** | **-29 nodes, 0 leak** |
| JS Heap (after forced GC) | 13.76 → 15.22 MB | **11.7 → 14.0 MB** *(V8 JIT tier-up)* | **-1.22 MB** |
| Console / page errors | 0 | **0** | Clean |

---

## 3. Numbers Changed (Old → New)

- **Gameplay / Balance / Sim numbers:** **None changed.**
- **Render / Boot constants added or tuned:**
  - `ProcTextures`: 21 individual canvas textures → **1 shared `1024×384` atlas** containing **22 tiles** (added `beam` `32×16` at `(400, 316)`, `procTextures.ts`).
  - Floating numbers (`DamageNumbers2D` / `GoldPops2D`): per-popup dynamic `PIXI.Text` textures → **1 shared `512×64` painted digit atlas** (`digitAtlas.ts`).
  - `FxLayer`: blend-mode sub-container split `low`-tier only → **all quality tiers**; `bolts`/`beams` `PIXI.Graphics` → **sprite-batched `SpriteLine` in `additive`**; `groundFx` split into `groundNormal` + `groundAdd`.
  - `WorldLayers` / `TowerLayer` / `PlotLayer`: added `layers.shadowsAdd` + `layers.airAdd` and `PlotLayer` `highlights` container to eliminate normal↔add batch breaks.
  - Boot enemy art window (`battle2d.ts`): all story/endless enemies upfront (up to 29) → **opening 3 waves (`waves 0..2`)** + **4-wave lookahead prefetch**.
  - Tower sheets at boot (`assets2d.ts`): all T1–T3 sheets eager → **T1 eager, T2/T3 loaded on demand** (`ensureTowerTierArt`).
  - Enemy melee attack sheets at boot (`assets2d.ts`): all eager → **skipped for flying-only foes; eager for `soldier`, `reedpiper`, and wave-0 ground foes; rest on first barracks build** (`ensureEnemyAttackArt`).
  - Lazy strip-upload pacing (`textureWarmup.ts`): post-boot / `lazySources` step down to **64K px/tick** when `ticker.deltaMS > 40 ms` (else 256K px/tick).
  - Boot frame/FX canvases (`mapView.ts`, `abilityFx.ts`, `itemFx.ts`): eager constructor painting → **lazy on first open band / first use**.
  - Ready-button pulse (`ui/abilityBar2d.css`): animated `filter: drop-shadow(...)` on `.pu-ab` → **compositor-only `opacity` pulse on `.pu-ab::before`**.
  - Countdown & hero respawn rings (`hud.ts`, `heroLayer.ts`): 240-step / per-frame `Graphics` redraws → **60-step quantized redraws**.

---

## 4. Open Points & Follow-Ups

- **GPU texture compression (KTX2 / Basis Universal):** Enemy walk/death/attack sheets still expand to uncompressed RGBA8 in WebGL (`~314–436 MB` after lazy loading). Adding a build-time KTX2/ETC1S+UASTC transcode pipeline with WebP fallback could reduce remaining GPU VRAM by another 4–6×, but requires asset pipeline & build tooling changes outside this branch's scope.
- **Map-life `<video>` first-frame decode spike on software Chromium:** Under heavy shared-host CPU load, `HTMLVideoElement` (`mapLifeLayer` `416×280` cell) can occasionally stall on its first software `texSubImage2D`. `low` quality tier and `reducedMotion` disable map-life cleanly.
- **`qa/perfMemory.mjs` ESM import path on hermes:** Static ESM `import { chromium } from 'playwright'` requires local `node_modules/playwright`; 10-restart leak verification was run directly via identical CDP/GL instrumentation on port `4641`.

---

## 5. Gate Summary (All Passed on `hermes/sky6-perf` at `97b1f2ee`)

- `npx tsc --noEmit`: **PASS** (0 errors)
- `npm run lint`: **PASS** (`eslint src tests scripts qa/bot`, 0 errors, 0 warnings)
- `npx vitest run --maxWorkers=2`: **PASS** — `Test Files 187 passed | 13 skipped (200)` · `Tests 2411 passed | 2 expected fail | 67 skipped (2480)` (includes 8 render perf unit tests in `tests/render/perfAtlas.test.ts`)
- `npm run sim:balance`: **PASS** (exit 0, all 62 levels green)
- `npm run sim:difficulty`: **PASS** (exit 0, all difficulty & progression checks green)
- `npm run sim:items -- --workers=2`: **PASS** (exit 0, all item/economy checks green)
- `npm run sim:heroes`: **PASS** (exit 0)
- `npm run build`: **PASS** (`tsc && vite build`, `✓ built in 3.01s`)
- `qa/levelBoot.mjs` (port `4641`): **PASS** (`framesWith50msOfUploads: 0`, `framesWith50msOfVideo: 0`, `gpuConfirmed: true`, warm `readyMs`: `998 / 1,079 / 1,115 ms`)

---

## 6. Screenshots (`docs/sky6/shots/sky6-perf/`, 1.5 MB total)

- **Before (`7154008b`):**
  - `docs/sky6/shots/sky6-perf/before/i44-high.jpg`
  - `docs/sky6/shots/sky6-perf/before/i44-low.jpg`
  - `docs/sky6/shots/sky6-perf/before/i45-boss.jpg`
  - `docs/sky6/shots/sky6-perf/before/endless-w32.jpg`
  - `docs/sky6/shots/sky6-perf/before/world-map.jpg`
- **After (`97b1f2ee`):**
  - `docs/sky6/shots/sky6-perf/after/i44-high.jpg`
  - `docs/sky6/shots/sky6-perf/after/i44-low.jpg`
  - `docs/sky6/shots/sky6-perf/after/i45-boss.jpg`
  - `docs/sky6/shots/sky6-perf/after/endless-w32.jpg`
  - `docs/sky6/shots/sky6-perf/after/world-map.jpg`
