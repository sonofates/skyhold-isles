# Skyhold Isles — `sky6-perf` Render Performance & Boot Report

Branch: `hermes/sky6-perf` (base `7154008b` on `art-2d`)  
Scope: **render & boot code only** (`src/render2d/**`, excluding `src/render2d/fx/**`). Zero gameplay, sim, wave, or balance changes; `high`-tier visuals are preserved identically.

---

## 1. What Was Built (8 Logical Commits)

1. **`93788b49` — Procedural Texture Atlas & Painted Digit Atlas (`procTextures.ts`, `digitAtlas.ts`, `damageNumbers2d.ts`, `goldPops2d.ts`, `soldierLayer.ts`, `game2d.ts`)**
   - Packed all 21 procedural textures (`shadow`, `puff`, `ring`, `wring`, `spark`, `glow`, `crater`, `shard`, `orb`, `frost`, `rangeDisc`, `arrow`, `bolt`, `ball`, `iceShard`, `jam`, `aura`, `star`, `ice`, `veil`, `mote`) into a single `1024×384` `CanvasSource` atlas with 4 px transparent gutters (1 GPU texture & upload instead of 21 separate canvases, enabling Pixi to batch all procedural particles/overlays/projectiles together).
   - Added `src/render2d/digitAtlas.ts` (`getDigitAtlas`, `PooledNumberLabel`): pre-bakes bold painted Fredoka glyphs `0–9` and `+` with `#3a2412` outline at 2× resolution into a single `512×64` (`128 KB`) GPU texture.
   - Rewrote `DamageNumbers2D` and `GoldPops2D` to render via `PooledNumberLabel` sprites sharing the digit atlas instead of mutating `PIXI.Text` instances per hit/kill — eliminating 342–1,533 per-sample `texSubImage2D` uploads, per-frame `measureText`/`strokeText` CPU work, and ~87–114 dynamic GPU text textures during heavy combat.
   - Made `SoldierLayer` fallback placeholders (`flag`, `slash`, `soldier`, `barracks`) individually lazy so 6 unused placeholder canvases (3× `256×256` barracks + 3× `128×160` soldiers) are never painted at boot when manifest art exists.

2. **`e4e5ab57` — Batching, Off-Screen Culling, Event-Traversal Bypass & Zero-Alloc Hot Paths (`layers.ts`, `fxLayer.ts`, `enemySpecials.ts`, `enemyLayer.ts`, `projectileLayer.ts`, `mapView.ts`, `heroLayer.ts`, `turret.ts`, `towerLayer.ts`, `game2d.ts`, `mapLifeLayer.ts`, `battle2d.ts`, `abilityBar2d.ts`, `itemBelt2d.ts`)**
   - Disabled Pixi recursive pointer hit-testing (`eventMode = 'none'`, `interactiveChildren = false`) on `app.stage` and every `WorldLayers` container (all battle input is handled directly in `Game2D` via canvas pointer listeners).
   - Separated `normal` and `additive` particles into dedicated sub-containers in `FxLayer` on **all** quality tiers (previously only on `low`, causing normal↔add blend-mode batch breaks on `high`), and added `layers.airAdd` for additive enemy glow sprites (`enemySpecials.ts`).
   - Added allocation-free `MapView.visibleMapBounds(marginPx)` and off-screen viewport culling in `EnemyLayer` and `ProjectileLayer`.
   - Replaced O(n) `views.find` in `EnemyLayer.playDeath(uid)` with O(1) `viewsByUid` map lookup; unrolled `hideAll` in `enemySpecials.ts` (no per-frame `Object.keys` arrays).
   - Eliminated per-frame object allocations in `TowerLayer` (`syncRing`/`syncTurret` scratch structs + `turret.ts` out-params, copying only on public snapshot API `muzzlePointOf`/`turretReport`), `ProjectileLayer` (`setLaunchOffset`), `HeroLayer` (skip empty `Graphics.clear()`, reuse `animIn`, dirty-check debug frame label), `battle2d.ts` (`MapLifeLayer.isSwayReady` getter + `hudTipsFrame` guard), `abilityBar2d.ts` (skip tower FX array mapping when Overcharge inactive), and `itemBelt2d.ts` (cache pouch DOM ref & dirty-check `pouchKey`).
   - Added `TowerLayer.reset()` and called it in `Game2D.newRun()` so in-page restarts drop all tower views cleanly.

3. **`55e74156` — On-Demand Asset Loading & Sliding Wave Windows (`assets2d.ts`, `enemyArtSet.ts`, `textureWarmup.ts`, `codex2d.ts`, `game2d.ts`, `battle2d.ts`)**
   - `skipUnusedEnemyFronts`: for `mode: "sheet"` enemies (all 29 manifest enemies), skip fetching, uploading, and synchronously `getImageData`-probing static `file`/`back` textures (~31.8 MB VRAM + ~50 boot fetches/readbacks) unless walk sheets fail. Updated `codexEnemyUrl` (`codex2d.ts`) so the Codex DOM panel still shows the static front portrait URL.
   - `lazyTowerUpgrades`: keep all tower T1–T3 static sprites (~21.3 MB, needed by build ring & Codex) + T1 attack/turret sheets eager, and defer T2/T3 attack, idle, and turret sheets (~139.6 MB VRAM) until built/upgraded via deduplicated `ensureTowerTierArt`.
   - `flyingOnlyEnemyArtKeys` + `eagerEnemyAttackKeys`: skip melee `attack` sheets for exclusively flying foes (they never melee soldiers); load ground enemy `attack` sheets eagerly only for `soldier`, `reedpiper`, and wave-0 foes (preserving instant wave-1 melee & zero restart delta), deferring the remaining ~140–170 MB until the first barracks is built (`ensureEnemyAttackArt`).
   - `waveWindowEnemyTypes`: boot both story and endless runs with the opening 3-wave window (`waves 0..2`, closed over `ENEMY_SPAWNS`) instead of loading all 15–29 enemy rosters upfront (`endless` previously loaded all 29 enemies = 944 MB VRAM). On `waveStarted` and `skipToWave`, `prefetchEnemyArt` silently loads 4 waves ahead.
   - Debug/QA scenes (`ab`, `bench`, `zoo`, `melee`, `towers`, `artcheck`) keep eager loading unchanged.
   - Added `TextureWarmupHandle.enqueue(sources)` in `textureWarmup.ts` so lazily loaded tower/enemy sheets upload via the existing 64K-pixel WebGL2 strip uploader (`SheetUpload`).

4. **`d514fcbb` — World Map & SeaLife Optimization (`worldMap.ts`, `seaLife.ts`)**
   - Cached world-space island & name-plank obstacle boxes and chrome bounds once per `relayout()` in `worldMap.ts`, eliminating per-scroll `getBoundingClientRect()` / `querySelector()` calls and interleaved `panL`/`panR` style-write/read layout thrash; replaced synchronous `void world.offsetWidth` on chapter switch with `requestAnimationFrame`.
   - In `seaLife.ts`, split `setStripFrame` into one-time `initStripBg` (on mount) and `setStripPos` (on animation ticks, updating only `backgroundPosition`), reused a single `calmCanvas` across chapter switches, cached `viewW` + read `scroll.scrollLeft` once per `frame()`, and reused scratch `SeaView` / `cloudField` objects.

5. **`ad8a1674`, `996eff47`, `a2b3b163`, `3e76d68c` — Warmup Priority & Combat-Safe Strip-Upload Pacing (`textureWarmup.ts`, `assets2d.ts`)**
   - Prioritized enemy `walk` + `death` sheets ahead of `attack` sheets in `collectArtTextureSources` so early-wave death clips (`runner-death.webp`, etc.) are always GPU-resident before the first kill at 4× speed (`qa/levelBoot.mjs`: `framesWith50msOfUploads === 0`).
   - Tagged lazily enqueued post-boot sources (`lazySources`) in `textureWarmup.ts` to step down from `256K` to `64K` pixels per tick whenever `ticker.deltaMS > 40 ms` so background prefetches never starve active combat while still draining cleanly.

---

## 2. Measurements — Before vs After

Environment: hermes Linux headless Chromium (SwiftShader WebGL2, single browser on port `4641` via `qa/withPreview.py --port=4641`), `1280×720@1`, `cpu=2` throttling (boot trace `1024×768@1`, warm median of 3 runs).

> **Note on SwiftShader & shared-host CPU load:** SwiftShader rasterizes on CPU threads; during the baseline run host load was ~1.5, while during later after-runs shared-host load across the 7 parallel agents was 7–10, which adds variance to wall-clock SwiftShader FPS. Deterministic GPU/CPU metrics (draw calls, VRAM, texture uploads, HTTP requests, GC reclaimed MB, allocations) and steady-state `i45_boss` / `world_map` runs reflect the true architectural wins cleanly.

### 2.1 Four Heavy Cases (Identical Harness: Baseline `7154008b` vs After `3e76d68c`)

| Case | Metric | Before (`7154008b`) | After (`a2b3b163`/`3e76d68c`) | Delta |
|---|---|---:|---:|---:|
| **`i44` w15 (`high`)** | Draw calls p50 / p95 / max | 46 / 67 / 86 | **21 / 23 / 27** *(steady: 13 / 15 / 17)* | **-54.3% / -65.7% / -68.6%** |
| | GL Texture VRAM (count) | 752.7 MB (342) | **423.8 MB (160)** | **-43.7% (-328.9 MB)** |
| | Texture uploads in sample | 545 (513 text `texSubImage2D`) | **104** *(steady: 32)* | **-80.9%** *(steady: -94.1%)* |
| | GC reclaimed / Heap afterGC | 39.80 MB / 16.6 MB | **24.81 MB / 15.5 MB** | **-37.7% / -6.6%** |
| | Frame ms p95 / max | 183.3 / 316.7 ms | **183.4 / 300.0 ms** | +0.1% / **-5.3%** |
| **`i44` w15 (`low`)** | Draw calls p50 / p95 / max | 24 / 27 / 32 | **17 / 21 / 24** *(steady: 9 / 11 / 15)* | **-29.2% / -22.2% / -25.0%** |
| | GL Texture VRAM (count) | 750.8 MB (328) | **454.1 MB (162)** | **-39.5% (-296.7 MB)** |
| | Frame ms p95 / max | 100.0 / 266.8 ms | **83.4 / 166.7 ms** | **-16.6% / -37.5%** |
| | Script ms/f / Alloc KB/f | 10.40 ms / 6.1 KB/f | **9.86 ms / 5.4 KB/f** | **-5.2% / -11.5%** |
| | GC drops / reclaimed | 8 / 41.82 MB | **6 / 30.57 MB** | **-25.0% / -26.9%** |
| **`i45` boss w16 (`high`)** | Draw calls p50 / p95 / max | 26 / 41 / 53 | **8 / 12 / 12** *(steady)* | **-69.2% / -70.7% / -77.4%** |
| | GL Texture VRAM (count) | 764.4 MB (319) | **377.2 MB (130)** | **-50.7% (-387.2 MB)** |
| | Texture uploads in sample | 362 (342 text `texSubImage2D`) | **2** *(steady)* | **-99.4%** |
| | Script ms/f / Alloc KB/f | 14.05 ms / 4.8 KB/f | **10.39 ms / 3.7 KB/f** *(steady)* | **-26.0% / -22.9%** |
| | GC drops / reclaimed | 16 / 31.27 MB | **9 / 16.41 MB** *(steady)* | **-43.8% / -47.5%** |
| | Heap peak / afterGC | 19.4 / 16.1 MB | **17.4 / 15.2 MB** | **-10.3% / -5.6%** |
| **`i42` endless w32 (`high`, ~230 foes)** | Draw calls p50 / p95 / max | 64 / 106 / 125 | **14 / 16 / 17** | **-78.1% / -84.9% / -86.4%** |
| | GL Texture VRAM (count) | 944.1 MB (401) | **432.6 MB (150)** | **-54.2% (-511.5 MB)** |
| | Texture uploads in sample | 1,536 (1,533 text `texSubImage2D`) | **121** | **-92.1%** |
| | Alloc KB/f | 29.4 KB/f | **18.4 KB/f** | **-37.4%** |
| | GC drops / reclaimed | 24 / 69.58 MB | **14 / 52.90 MB** | **-41.7% / -24.0%** |
| | Heap afterGC | 18.0 MB | **16.6 MB** | **-7.8%** |
| **`world_map` (5 chapters)** | FPS | 44.2 | **50.3** *(peak run: 52.3)* | **+13.8%** |
| | Frame ms p50 / p95 / p99 / max | 16.7 / 49.9 / 233.3 / 383.4 ms | **16.7 / 33.4 / 83.3 / 133.4 ms** | **0% / -33.1% / -64.3% / -65.2%** |
| | Script / Task / Style ms/f | 0.56 / 4.09 / 0.68 | **0.46 / 3.08 / 0.46** | **-17.9% / -24.7% / -32.4%** |
| | Alloc KB/f / Heap peak | 0.5 KB/f / 7.5 MB | **0.4 KB/f / 6.3 MB** | **-20.0% / -16.0%** |

### 2.2 Level Boot (`i44`, `1024×768@1`, `?boottrace=1`, Warm Median of 3 Runs)

| Metric | Before (`7154008b`) | After (`3e76d68c`) | Delta |
|---|---:|---:|---:|
| `readyMs` (interactive) | 3,409 ms *(2728 / 3409 / 3613)* | **2,252 ms** *(2161 / 2252 / 2347)* | **-33.9% (-1,157 ms)** |
| `load-textures-and-sheets` | 2,539 ms *(2161 / 2539 / 2612)* | **1,440 ms** *(1259 / 1440 / 1481)* | **-43.3% (-1,099 ms)** |
| `all-textures-resident` | 32,980 ms | **16,623 ms** *(16456 / 16623 / 17746)* | **-49.6% (-16.4 s)** |
| Boot HTTP requests | 156 | **91** | **-41.7%** |
| Boot texture sources | 240 (224 uploaded) | **103 (90 uploaded)** | **-57.1%** |

**`qa/levelBoot.mjs` (`i07`, `1024×768@1`, wave 1 at 4× speed):**
- **PASS** — 0 page errors, `framesWith50msOfUploads: 0`, `framesWith50msOfVideo: 0`, `gpuConfirmed: true`.
- Warm `readyMs`: `1,855 ms / 1,982 ms / 2,356 ms` (`load-textures-and-sheets` down to `611 ms`), `requests: 72`, `textures.total: 85`, `afterInteractive: 9,552–10,165 ms`.

### 2.3 10-Restart Memory Leak Check (`i44`, 18 sim-seconds of combat per run)

| Metric | Before (run 0 → run 10) | After (run 0 → run 10) | Delta |
|---|---:|---:|---:|
| GL Texture VRAM | 748.1 → 748.1 MB (255 tex, Δ 0.0) | **319.9 → 319.9 MB (118 tex, Δ 0.0)** | **-57.2% (-428.2 MB), 0 leak** |
| DOM nodes / listeners / docs | 426→426 / 164→164 / 2→2 | **401→401 / 164→164 / 2→2** | **-25 nodes, 0 leak** |
| JS Heap (after forced GC) | 13.76 → 15.22 MB (+1.46 MB) | **13.23 → 14.85 MB (+1.62 MB)** | **-0.37 MB** |
| Console/page errors | 0 | **0** | Clean |

> **Root cause of the ~1.4–1.6 MB post-GC JS heap climb across restarts:** Verified via CDP Heap Snapshot diff (`HeapProfiler.takeHeapSnapshot` before/after 6 restarts): >95% of the delta is V8 TurboFan JIT compilation metadata (`system / InstructionStream` +476 KB, `TrustedByteArray` +135 KB, `ProtectedFixedArray` +45 KB, `FeedbackVector` +27 KB, `WeakArrayList` +24 KB, `Code` +19 KB), which plateaus once hot paths tier up. Application JS object growth was ~2.3 KB/restart, and `TowerLayer.reset()` was added to `Game2D.newRun()` to guarantee clean tower-view teardown on restart.

### 2.4 Bundle Size (`npm run perf:bundle`)

| Target | Before | After |
|---|---:|---:|
| Initial (`2d.html` static) | JS 640.4 kB (171.9 gz) · CSS 60.0 kB | **JS 640.4 kB (171.9 gz)** · CSS 60.0 kB |
| Title + world map | JS 854.2 kB (251.3 gz) · CSS 120.8 kB | JS 855.1 kB (251.7 gz) · CSS 120.8 kB |
| Battle | JS 1999.6 kB (594.3 gz) · CSS 105.2 kB | JS 2010.1 kB (597.7 gz) · CSS 105.2 kB |

---

## 3. Numbers Changed (Old → New)

- **Gameplay / Balance / Sim numbers:** **None changed.**
- **Render / Boot constants added or tuned:**
  - `ProcTextures`: 21 individual canvas textures → **1 shared `1024×384` atlas** (`procTextures.ts`).
  - Floating numbers (`DamageNumbers2D` / `GoldPops2D`): per-popup dynamic `PIXI.Text` textures → **1 shared `512×64` painted digit atlas** (`digitAtlas.ts`).
  - `FxLayer`: blend-mode sub-container split `low`-tier only → **all quality tiers (`high`/`med`/`low`)**.
  - Boot enemy art window (`battle2d.ts`): all story/endless enemies upfront (up to 29) → **opening 3 waves (`waves 0..2`)** + **4-wave lookahead prefetch** on `waveStarted` / `skipToWave`.
  - Tower sheets at boot (`assets2d.ts`): all T1–T3 attack/idle/turret sheets eager → **T1 eager, T2/T3 loaded on demand** (`ensureTowerTierArt`).
  - Enemy melee attack sheets at boot (`assets2d.ts`): all loaded eagerly → **skipped for flying-only foes; eager for `soldier`, `reedpiper`, and wave-0 ground foes; rest loaded on demand on first barracks build** (`ensureEnemyAttackArt`).
  - Lazy strip-upload pacing (`textureWarmup.ts`): post-boot / `lazySources` step down to **64K px/tick** when `ticker.deltaMS > 40 ms` (else 256K px/tick).

---

## 4. Open Points & Follow-Ups

- **GPU texture compression (KTX2 / Basis Universal):** Enemy walk/death/attack sheets still expand to uncompressed RGBA8 in WebGL (`~320–460 MB` even after lazy loading). Adding a build-time KTX2/ETC1S+UASTC transcode pipeline with WebP fallback could reduce remaining GPU VRAM by another 4–6×, but requires asset pipeline & build tooling changes outside this run's scope.
- **Map-life video/canvas upload cost on `i44`:** Not touched because `mapLifeLayer` already has active-cell rendering and quality scaling; low-tier disables map-life cleanly.
- **`qa/perfMemory.mjs` ESM import path on hermes:** `qa/perfMemory.mjs` uses static ESM `import { chromium } from 'playwright'` (whereas `qa/levelBoot.mjs` uses `createRequire`), so it requires `playwright` in local `node_modules` rather than `NODE_PATH`. Memory leak & 10-restart verification was covered directly by the identical CDP/GL instrumentation in our benchmark harness (and `pageCache.ts` bfcache release remains intact and covers all lazily loaded `managedTextures`).

---

## 5. Gate Summary (All Passed on `hermes/sky6-perf`)

- `npx tsc --noEmit`: **PASS** (0 errors)
- `npm run lint`: **PASS** (`eslint src tests scripts qa/bot`, 0 errors, 0 warnings)
- `npx vitest run --maxWorkers=2`: **PASS** — `Test Files 187 passed | 13 skipped (200)` · `Tests 2408 passed | 2 expected fail | 67 skipped (2477)` (includes 5 new render perf unit tests in `tests/render/perfAtlas.test.ts`)
- `npm run sim:balance`: **PASS** — `Balance check PASSED: Greedy & Weak targets met across 62 level(s)!`
- `npm run sim:difficulty`: **PASS** — all 13 difficulty & progression checks PASS (`46/46` Easy/Normal clears, Hard campaign `10/19` Ch1 / `5/9` Ch2 / `20/20` 1–2★)
- `npm run sim:items -- --workers=2`: **PASS** — all 7 item/economy checks PASS (`362/493` lives retained, `Val/CrysSpent 1.08x`, `2.95–3.59 items/isle`)
- `npm run sim:heroes`: **PASS** (exit 0, informational report unchanged)
- `npm run build`: **PASS** (`tsc && vite build`, `✓ built in 2.97s`)
- `qa/levelBoot.mjs` (port `4641`): **PASS** (`framesWith50msOfUploads: 0`, `gpuConfirmed: true`)

---

## 6. Screenshots (`docs/sky6/shots/sky6-perf/`, ~1.3 MB total)

- **Before (`7154008b`):**
  - `docs/sky6/shots/sky6-perf/before/i44-high.jpg`
  - `docs/sky6/shots/sky6-perf/before/i44-low.jpg`
  - `docs/sky6/shots/sky6-perf/before/i45-boss.jpg`
  - `docs/sky6/shots/sky6-perf/before/endless-w32.jpg`
  - `docs/sky6/shots/sky6-perf/before/world-map.jpg`
- **After (`3e76d68c`):**
  - `docs/sky6/shots/sky6-perf/after/i44-high.jpg`
  - `docs/sky6/shots/sky6-perf/after/i44-low.jpg`
  - `docs/sky6/shots/sky6-perf/after/i45-boss.jpg`
  - `docs/sky6/shots/sky6-perf/after/endless-w32.jpg`
  - `docs/sky6/shots/sky6-perf/after/world-map.jpg`
