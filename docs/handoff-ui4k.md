# Handoff — 4K UI: boards, HUD and menus keep growing above 1080p

Branch `hermes/sky-ui4k` (base `art-2d`). Follows `docs/handoff-pc-readiness.md` §7.

## 1. What was wrong

The painted-UI unit `--s` (paintedUi.css) stopped at 17 px, its JS mirrors (`hudDock.uiUnit`,
`laneMarks2d.kitUnit`, the HUD keep-out in `uiLayout.ts`) did the same, the Pixi HUD scale
`uiScale` stopped at 1.4, and many boards, fonts and map pieces had literal 1080p px caps. The PC
build made up for it with a 1440p+ default interface size of 130 %, so 2560x1440 **and** 3840x2160
both got `--s` = 22.1 px — a 4K screen showed the UI at 1440p proportions.

## 2. What changed

**One growth factor, one formula.**

- `src/render2d/uiGrowth.ts` (new, no imports, so the map entry may use it): `screenGrowth(w, h)` =
  `max(1, min(w / 1920, h / 1080))` with the factors rounded *down* — exactly 1 at or below 1080p,
  4/3 at 2560x1440 and 3440x1440, ~2 at 3840x2160. `windowGrowth()` for DOM code.
- CSS mirror: `:root { --ux: max(1px, min(0.052083vw, 0.092592vh)) }` (paintedUi.css) = "one 1080p
  pixel": exactly 1px up to 1080p.
- `--s` cap: `17px × ui-scale` → `17 × var(--ux) × ui-scale`.
- `uiLayout.ts`: `kitUnitAt(w, h, k)` is the single JS formula for `--s` (hudDock `uiUnit`,
  laneMarks2d `kitUnit` and `hudButtonsKeepOut` call it; the copies are gone); `uiScale` cap
  `1.4 × k` → `1.4 × k × screenGrowth`.
- `tests/render/ui4kScale.test.ts` parses paintedUi.css and fails if `--ux` / `--s` and the JS
  constants drift apart.

**1080p caps that now grow** (all exactly as before at or below 1080p):

- CSS: 55 upper caps in `src/render2d/ui/*.css` — `clamp(…, …, Npx)` and px arguments of `min()`
  (board widths 580–850 px, wave banner / title fonts, chip faces, tooltip corners …) became
  `calc(N * var(--ux))`. Floors stay px (they only act on small screens), except the coach "Skip
  tips" `min-height: 28px`, which is active at 1080p and now grows too.
- Pixi / DOM layout literals: end-board title / body font caps (`endLayout`), build-ring tooltip cap
  (`RingTooltip.set`), HUD info-slot desktop floors (`hudDock`), item fly-icon cap (`itemFx`), world
  map medallion 204 px (`mapLayout`), route dashes / anchors (`worldMap`), compass rose
  (`seaPainter`), clouds / gulls / whale (`seaLife`), difficulty badge font (`difficulty2d`).

**Default interface size.** `autoUiScale` / the shell's 1440p+ default are removed:
`DEFAULT_UI_SCALE = 1` for fresh settings on every platform and screen (graphicsSettings.ts). A
saved value is still loaded unchanged (`parseGraphics`, no migration). Note: a PC player of the old
build who saved *any* graphics option on a 1440p+ screen has the old auto value 1.3 stored with it;
we cannot tell that from a deliberate 130 %, so it is honoured — their UI is now 1.3 × the new
size (the slider brings it back to 100 %).

## 3. Verification

- Unit: `tests/render/ui4kScale.test.ts` (14 tests) — growth = 1 for 17 phone / tablet / desktop
  sizes up to 1920x1200 and 2560x1080; `--s`, `uiScale` and the map medallion equal the old formulas
  there for every interface size 0.9–1.3; 2560x1440 = 4/3, 3840x2160 = 2x, ultrawide 3440x1440 =
  4/3 (by height); dock, buttons, plaque and end board at 4K = 1080p × 2 (within rounding); CSS ↔ JS
  sync; default 100 % even in the PC shell at 4K; saved 0.9–1.3 load unchanged.
  `tests/render/pcControls.test.ts`: the old 1440p→130 % test now checks the 100 % default.
- `npx tsc --noEmit` ✓, `npm run lint` ✓, `npx vitest run --maxWorkers=3` ✓ (160 files, 2208 tests), `npm run build` ✓.
- Browser QA (`qa/ui4kshots.mjs` + `qa/ui4kcompare.py`, ONE Chromium, production `vite build`,
  `vite preview`): title menu, world map, briefing, battle HUD, pause, Settings, won end board at
  1366x768, 1920x1080, 2560x1440, 3840x2160 (deviceScaleFactor 1, fake PC shell so the PC default
  applies) and 932x430 (touch phone). Before = base build, after = this branch. Side-by-side shots
  (before | after) and the full table: `docs/ui4k-shots/` (`report.md`).

**Unchanged sizes — 1366x768, 1920x1080, 932x430 phone: all 7 screens are layout-identical to
before.** Every visible DOM box (position, size, font size; 1–299 boxes per screen, CSS animations
frozen), `--s`, and the Pixi HUD pieces + dock slots (`__p0.hudCheck`) match exactly. DOM-layer
screenshots (canvas hidden):

| screen | 1366x768 | 1920x1080 | 932x430 |
|---|---|---|---|
| battle HUD, pause, end board | pixel-identical | pixel-identical | pixel-identical |
| world map | pixel-identical | 5 777 px differ | pixel-identical |
| Settings (over the map) | pixel-identical | 2 766 px differ | pixel-identical |
| briefing | 3 829 px differ | 3 528 px differ | 277 px differ |
| title | key art differs | key art differs | key art differs |

The differing pixels are all JS-animated art, not UI: the glow rings around the map islands, the
ship bobbing on the briefing medallion, the title key-art drift (checked with diff crops; the title
lettering and planks are identical). The canvas (Pixi) animates, so full screenshots never match
exactly (mean difference 0.0–1.4 / 255 at these sizes).

**Bigger screens** (default interface size, fake PC shell):

| size | `--s` before | `--s` after | HUD `uiScale` |
|---|---|---|---|
| 2560x1440 | 22.09 (17 × 130 % default) | 22.66 (= 1080p × 4/3) | 1080p × 4/3 |
| 3840x2160 | 22.09 (same as 1440p) | 33.98 (= 1080p × 2) | 1080p × 2 |

Proportionality (after; every DOM box at 1440p / 4K against the 1080p box × 4/3 / × 2, tolerance
max(3 px, 4 %)): title, world map, briefing, Settings and end board 0 boxes off at both sizes
(title tagline 4 % at 4K); battle / pause: only the wave card (see §4) and 4–5 % font rounding on
the difficulty badge and wave chips. Extra menus at 4K (after only): Workshop 0 off, Daily 0 off,
Logbook 1 text span 5 % off. hudCheck overlaps at 4K are now 4, the same as at 1080p (the pan's
default view, pre-existing; before: 2, because the HUD was smaller than at 1080p in proportion).

## 4. Open / notes

- **Wave card at 1080p** is 289 px wide (slot width, scale 0.998) while its natural size is 197×120:
  `dockCard` measured it while the web font was still loading and the measurement is cached
  (`placeKey`). At 4K it docks at its natural size, so it is narrower than 2× the 1080p card. Same
  before and after this branch; fixing it (re-dock on `document.fonts.ready`) would change the
  1080p look, so it was left.
- The boot loader (2d.html inline style, 72 px ring) and the old 3D UI (`src/style.css`,
  `src/ui/styles`) are not part of the painted UI and were not scaled.
- Fixed-px rules under `html.pu-phone` and `@media (max-height / max-width …)` are phone-only and
  untouched. Px *floors* (`max(14px, …)`, `min-width: 44px` touch sizes) stay px; the proportionality
  check found only the coach Skip floor active at 1080p on the checked screens.
- Not run here: a real 4K monitor / Windows display scaling. On a 4K screen with OS scaling 200 %
  the browser already reports 1920x1080 CSS px, so nothing changes there; this work is for device
  scale 1 (Electron on a 100 %-scaled 4K display, or a browser at 100 %).
- `src/sim`, art, balance, brand / bundle id and Steam IDs untouched.
