# Overnight Progress — `sky6-perf`

Branch: `hermes/sky6-perf` (base `7154008b` on `art-2d`)  
Status: **COMPLETE — All optimizations implemented, measured before/after, full gate green, report & screenshots delivered.**

## Completed
- **Baseline measured on `7154008b`** (port `4641`, SwiftShader WebGL2, `1280×720@1`, `cpu=2`) across all 4 heavy cases (`i44` w15 `high` & `low`, `i45` boss w16, `i42` endless w32, `world_map`), `i44` `?boottrace=1` warm median, and 10-restart memory leak check + CDP heap-snapshot diff.
- **Commit `93788b49`:** Packed all 21 procedural textures into one `1024×384` atlas (`procTextures.ts`); built painted Fredoka `512×64` digit atlas (`digitAtlas.ts`) for `DamageNumbers2D` and `GoldPops2D` (eliminated 90–99% of combat `texSubImage2D` uploads); lazy `SoldierLayer` fallback placeholders; added `tests/render/perfAtlas.test.ts`.
- **Commit `e4e5ab57`:** Always-separated normal/add FX containers on `high` tier (`fxLayer.ts`), dedicated `layers.airAdd` for additive enemy glows (`layers.ts`, `enemySpecials.ts`), stage/layer pointer hit-test bypass (`eventMode = 'none'`), allocation-free `MapView.visibleMapBounds` + off-screen culling in `EnemyLayer`/`ProjectileLayer`, O(1) `viewsByUid` death lookup, zero-alloc hot loops across `TowerLayer`/`Turret`/`HeroLayer`/`battle2d`/`abilityBar2d`/`itemBelt2d`, and `TowerLayer.reset()` on `Game2D.newRun()`.
- **Commit `55e74156`:** Lazy asset loading — skipped unused front/back textures & `getImageData` probes on sheet enemies (`codex2d.ts` updated for portrait URLs), deferred tower T2/T3 sheets (`ensureTowerTierArt`), skipped flying-only melee attacks & deferred ground melee attacks until barracks built (`ensureEnemyAttackArt`), sliding 3-wave boot + 4-wave prefetch window for both story and endless runs (`waveWindowEnemyTypes`, `prefetchEnemyArt`), and strip-upload `enqueue()` on `textureWarmup.ts`.
- **Commit `d514fcbb`:** World map cached pan-arrow obstacle geometry (zero per-scroll `getBoundingClientRect`/`querySelector`, batched relayout reads, rAF page-turn animation) + `seaLife.ts` one-time strip background setup, reused `calmCanvas`, single `scrollLeft` read & zero-alloc `frame()`.
- **Commits `ad8a1674`, `996eff47`, `a2b3b163`, `3e76d68c`:** Prioritized enemy walk+death ahead of melee attacks in `collectArtTextureSources` (making `qa/levelBoot.mjs` pass with `framesWith50msOfUploads: 0`) and added combat-safe lazy strip-upload pacing in `textureWarmup.ts`.
- **After-measurements & verification:**
  - Draw calls down **54–78% p50 / 66–85% p95** (`endless_w32`: 64/106 → 14/16; `i45_boss`: 26/41 → 8/12; `i44_high`: 46/67 → 21/23).
  - GPU VRAM down **40–57%** (`endless_w32`: 944 → 433 MB; `i45_boss`: 764 → 377 MB; `i44` boot/restarts: 748 → 320 MB).
  - `i44` boot `readyMs` **3,409 → 2,252 ms (-33.9%)**, `all-textures-resident` **32,980 → 16,623 ms (-49.6%)**, HTTP requests **156 → 91 (-41.7%)**.
  - `world_map` FPS **44.2 → 50.3 (+13.8%)**, frame p99 **233.3 → 83.3 ms (-64.3%)**, max **383.4 → 133.4 ms (-65.2%)**.
  - 10 restarts on `i44`: **0.0 MB GL texture delta**, **0 DOM node/listener leaks**, **0 errors**.
  - **Full gate green:** `tsc`, `lint`, `vitest` (187 passed / 2408 tests), `sim:balance` (62 levels), `sim:difficulty` (13/13), `sim:items` (7/7), `sim:heroes`, `build`, and `qa/levelBoot.mjs`.
- **Report & screenshots written:** `docs/sky6/sky6-perf.md` and `docs/sky6/shots/sky6-perf/{before,after}/*.jpg` (~1.3 MB total).

## Decisions & Assumptions
- Kept all `src/render2d/fx/` untouched (`sky6-feel` ownership), `src/sim/**` untouched (`sky6-simperf`/`codex/waves`), `src/data/**` untouched (`codex/ch6-isles`/`sky6-foes`/`sky6-tower`).
- Kept T1 tower sheets + wave-0 ground enemy attacks eager so wave-1 gameplay, `qa/levelBoot.mjs`, and `qa/perfMemory.mjs --fight=1` have zero mid-wave upload spikes and zero run-to-run texture delta.
- Debug/QA scenes (`?ab`, `?bench`, `?zoo`, `?melee`, `?towers`, `?artcheck`) keep eager loading untouched.

## Next / Open
- None for this branch; backlog complete unless further render regressions are surfaced after cross-branch merge.
