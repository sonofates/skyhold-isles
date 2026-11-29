# Skyhold Isles (2D) — UI/UX audit by playing

Date: 2026-11-29 · Branch `hermes/sky-audit-ui` (base `art-2d`, commit `2c54f57d`) · Build: `npm run build` → `vite preview`
Report only: no game code, art, manifest or tests were changed.

## How this was tested

- **Played by hand** (step by step, a screenshot after every action) with `qa/auditDriver.mjs` — one Chromium driven over a
  local port; each step is a small JS file sent by `qa/auditSend.py` (all steps kept in `qa/auditSteps/`, `s*` = fresh
  save at 1280×800 in TR, `t*` = phone / late game / modes). `navigator.webdriver` was masked so the real title screen
  appears (the game skips it for automated browsers).
- **Swept** every screen × viewport × language with `qa/auditSweep.mjs` (screenshot + `qa/uiAuditLib.mjs` text audit +
  `__p0.textAudit()` + tap targets < 44 px + buttons covered / outside the viewport + raw i18n keys + console errors,
  warnings, failed requests, HTTP ≥ 400):
  - EN: 40 screens × 1280×800, 1920×1080, 2560×1440, iPad 1024×768 (touch), phone portrait 390×844 (touch), phone
    landscape 844×390 (touch) = 240 runs.
  - TR (the longer language): 40 screens × 1280×800, 1024×768, 390×844, 844×390 = 160 runs.
  - Reduced motion (`prefers-reduced-motion: reduce`) 16 runs, `&quality=high` 8 runs, interface size 130 % on
    844×390 and 667×375 (14 shots), 667×375 at 100 %, emulated landscape notch (59 px sides / 21 px bottom).
- Saves: true fresh (empty localStorage), early (3 isles), chapter 4 mid (`i31` next), chapter 4 finale next (`i36`),
  chapter 5 late (`i44`/`i45` next), campaign done.
- Console: **0 errors, 0 warnings (except SwiftShader GL driver notices), 0 failed requests, 0 HTTP 4xx/5xx in all 400+
  sweep runs and the hand-played sessions.**
- Limits: headless SwiftShader (software WebGL) — frame rates are not meaningful (see "Not verified"). No real
  device, no real notch (`env(safe-area-inset-*)` cannot be emulated for the canvas HUD), no audio output check.

Severity: **blocker** = can't release · **major** = a player loses progress / can't reach something / sees placeholder
content · **minor** = wrong/confusing but workable · **polish** = cosmetic. "Unconfirmed" = seen but intent or
real-device behaviour not verified.

## Findings (most severe first)

No blockers found: every flow (boot → title → settings → map → briefing → battle → win/lose → retry → chapter cards →
ending → credits → map; endless; daily screen; reset; new game) completed without a soft lock or console error.

| # | Sev | Screen | Viewport · lang | Steps to reproduce | Expected | Actual | Shot | Likely source |
|---|-----|--------|-----------------|--------------------|----------|--------|------|---------------|
| 1 | **major** | Battle | any (web, PWA; Android hardware Back = unconfirmed on device) | Map → island → Play, build a tower, start a wave → press the browser Back button (or swipe-back / Android Back) | The same "Leave the battle? Progress on this island is lost" confirm as the in-game Map button, or Back ignored | Instantly returns to the map; the run is gone with no confirm. Forward reloads the island from wave 0. There is no `popstate`, `beforeunload` or Capacitor `backButton` handler anywhere in `src/`. | `b01-after-browser-back-1280.jpg`, `b02-after-browser-forward-1280.jpg` | `src/render2d/main2d.ts` / `battle2d.ts` (navigation is `?level=` URL loads), `src/platform/` |
| 2 | **major** | Ending → credits roll | all · EN/TR | Win the last island (i45) → Onward through the 3 epilogue beats → credits roll | Real names | Every role (Game design, Programming, Art direction, Music and sound, Story and writing, Localization, Playtesting, Production) reads **"Names to come"** at the very end of the game | `e06-credits-roll-names-to-come-1280.jpg` | `src/render2d/ui/creditsRoll2d.ts:9-47` (`who: null`), `src/i18n/en.ts:667` `ending.rollTbd` |
| 3 | **major** (web/PWA only — native iOS/Android lock landscape) | World map, Hero skills, Workshop, Market | 390×844 portrait · EN/TR | Open the web build on a phone held upright (`public/manifest.webmanifest` has `"orientation": "any"`) | Usable layout or a "rotate your phone" card | Map top bar overflows: **Workshop, Logbook, Daily and Settings are off-screen and unreachable**; Hero skills tree columns and names overlap ("Heavy Pommel" over "Sturdy Guard", hero name squeezed into 12 px); Workshop intro text squeezed into a narrow column over "Refund all"; Market item names cut by the slot badges; belt picker names spill. Battle is playable (zoomed camera). | `sweep-en-p390-map-mid.jpg`, `sweep-en-p390-heroes.jpg`, `sweep-en-p390-workshop.jpg`, `sweep-en-p390-market.jpg`, `sweep-en-p390-beltpick.jpg`, `sweep-tr-p390-heroes.jpg` | `src/render2d/ui/worldMap.ts` (top bar ~l.316), `heroScreens.css`, `market.css`, `public/manifest.webmanifest:10` |
| 4 | **major** | World map + battle HUD | 667×375 (iPhone SE/8 landscape) · EN, Interface size 130 % | Settings → General → Interface size 130 % → back to the map / start i02 | All top-bar buttons on screen; HUD pieces apart | Map: **Settings button pushed off the right edge** (only "Se" visible) — the control that undoes the setting is unreachable from the map (still reachable from the title or in battle); "New" ribbon hides the Market crystal count. Battle: the **"Normal" difficulty badge covers the "Wave 1/10" text**. | `crop-130pct-p667-map-topbar.jpg`, `s130-p667-map.jpg`, `crop-130pct-p667-wave-badge.jpg`, `s130-p667-hud.jpg` | `worldMap.ts` top bar, `src/render2d/ui/difficulty2d.ts/.css` + `hud.ts` banner slot |
| 5 | minor | Win panel after "Watch" | 1280×800 · TR (any) | Win an island → Watch → press Esc to leave the replay | HUD behind the panel shows the real result | Win panel says 18/20 lives, 115 gold; the HUD behind it now shows **20 lives, 200 gold, "Wave 1/10", "Start!" horn** and an empty battlefield (the replay's tick-0 state) | `c35-after-replay-esc-tr-1280.jpg`, `crop-c35-stale-hud-after-replay.jpg` (before: `c33-endpanel-won-tr-1280.jpg`) | `src/render2d/ui/replay2d.ts` / `runControls2d.ts` exit path, `endPanel.ts` |
| 6 | minor | Pause → Restart / Map confirm | all · EN/TR | Pause → Restart (or World Map) | Safe choice is the highlighted one | The destructive **"Restart" / "Leave" is the green primary button**, "Keep playing" is the plain brown one. Same for "Start over" on the title. | `c48-restart-confirm-tr-1280.jpg`, `c50-quit-confirm-tr-1280.jpg` | `src/render2d/battle2d.ts:744-751` → `confirmBoard` (`runControls2d.ts:24`) |
| 7 | minor | Briefing | 667×375 · EN (100 %) | Map → any island | Loadout and modes visible | The briefing body becomes a **111 px-tall scroll box** (content 360 px): the hero/belt row is cut through the icons and Challenges / Endless are below the fold with no scroll cue | `sa-p667-brief.jpg`, `crop-p667-brief-cut-row.jpg` | `src/render2d/ui/briefing.ts` (`.pu-brief-body`) |
| 8 | minor | World map chapter bar | 844×390, 390×844 · EN/TR | Map → chapter dots 1-5 at the bottom | ≥ 44 px tap targets | Chapter tabs are **28×28 px** (current one 33×33) | `sweep-en-p844-map-mid.jpg` | `worldMap.ts:623` |
| 9 | minor | Battle HUD | iPad 1024×768 touch | Any battle | ≥ 44 px | Hero skill and Meteor/Overcharge buttons are **40×40 px** on the tablet (44 on phones) | `sweep-en-t1024-hud-wave.jpg` | `src/render2d/ui/abilityBar2d.css`, `heroHud2d.css` |
| 10 | minor | Battle wave card | phones, tablet | Next-wave card → foe chips ("10 × Raider Grunt") | ≥ 44 px if tappable | Foe chips are buttons of **26–32 px height** | `sweep-en-p844-hud-pause.jpg` | `src/render2d/ui/waveBanner2d.*` / `newFoes2d.ts` |
| 11 | minor | Tutorial coach step 1 | 1280×800 · TR (any) | Fresh save → first island → tap the highlighted ring | Coach says "Archer is a good start" → the Archer is identifiable | The build ring shows **8 icon-only tokens with prices**, nothing marks the Archer; I tapped the 60-gold token and built a Barracks (the coach then advanced anyway). | `c15-ring-open-tr-1280.jpg`, `c16-ring-token-1click-tr-1280.jpg` | `src/render2d/ui/coach2d.ts`, `buildRing.ts` |
| 12 | minor | Tutorial coach step 5 + Meteor aim | 1280×800 · TR | Coach "Meteor Strike ready" → press Q | Aim hint readable | The coach's yellow arrow sits **on top of the aim hint text** ("Meteoru düşür⬇ek…", "Esc ya ⬇ ğ tık") | `crop-c25-coach-arrow-over-aim-hint.jpg` | `coach2d.ts` arrow vs `.pu-ab-hint` |
| 13 | minor | Win panel caption | all | Win with 3 ★ but lose 1-2 lives (e.g. 18/20) | Caption matches | Caption says **"Flawless defense!"** (TR "Kusursuz savunma!") for any 3 ★ result, next to "18/20" | `c33-endpanel-won-tr-1280.jpg` | `src/render2d/endPanel.ts:320` |
| 14 | minor (known trade-off) | Battle, first island | 1280×800 | Tutorial island before/while wave 1 | Spawns and road visible | The "Next: wave 1" card covers the second spawn cave in the top-left; the coach card sits over the top road, raiders walk under both and under the top-right buttons. On i02 phone landscape the bottom bar covers the castle. Panning reveals them (documented design choice), but a new player is never told the map pans. | `c14-battle-start-tr-1280.jpg`, `c19-wave1-tr-1280.jpg`, `sweep-en-p844-hud-pause.jpg` | `hudDock.ts`, `fullBleed.ts`, `hudCheck.ts` |
| 15 | minor (unconfirmed) | Settings → Reset progress | 1280×800 · EN | Reset progress (press twice) | Like a new install | Progress is wiped, but `skyhold2d_chapter_cards_v1`, `skyhold2d_feats_seen_v1`, `skyhold2d_map_unlock_seen_v1`, `skyhold2d_map_stars_seen_v1` stay, so the Chapter 1 card / unlock animations probably won't replay after a reset (not played through to confirm) | `k05-after-reset-confirmed-1280.jpg` | `src/render2d/ui/progress2d.ts:1540-1570` |
| 16 | minor (unconfirmed intent) | Retry / Restart | any | Use a belt item (Ember Pot), lose or Restart | Clear what happens to items | The used item stays consumed (belt shows 0) after Retry; the Restart confirm text ("towers, gold and waves reset") doesn't mention it | `c47-retry-start-tr-1280.jpg`, `c48-restart-confirm-tr-1280.jpg` | `battle2d.ts:744-751`, `itemBelt2d.ts` |
| 17 | polish | Language switch (title) | 1280×800 | Title → Settings → Türkçe | Instant switch | Full page reload with the loading bar and a half-faded settings sheet ghosted over it (~3 s); the URL keeps `?title=1&titleopen=settings` through Set sail into the map, so a refresh on the map re-opens title + settings | `c05-settings-lang-tr-1280.jpg`, `c09-after-setsail-tr-1280-b.jpg` | `src/render2d/main2d.ts:61` (`reloadTo`) |
| 18 | polish | World map | 1280×800, 844×390 | Map | Arrow beside the planks | The pan arrow (▶ / ◀) sits on top of the right-most / left-most island's name plank | `crop-c09-pan-arrow-over-plank.jpg`, `sweep-en-p844-map-mid.jpg` | `worldMap.ts` (`map2d-pan-*`) |
| 19 | polish | Tutorial end | 1280×800 | Win the prologue island | Same buttons as other wins | Only Retry / Watch / Map (no "Next Isle"); then the map header shows 3/138 ★ while the chapter bar says 0/27 (prologue stars counted globally only) | `c33-endpanel-won-tr-1280.jpg`, `c40-map-unlock-b-tr-1280.jpg` | `endPanel.ts`, `worldMap.ts` |
| 20 | polish | Market | all | Market → any item | Price on both buy buttons | "Buy ×5" shows **no price** (only the single "Buy 12" does); it greys out when unaffordable without saying why | `crop-market-x5-no-price.jpg`, `c41-market-tr-1280.jpg` | `src/render2d/ui/marketScreen.ts:192` |
| 21 | polish | Map top bar | all | Earn stars | Badge = something to spend | Workshop badge shows **7** with only 3 ★ to spend (it counts affordable upgrades) — reads like 7 stars | `c40-map-unlock-b-tr-1280.jpg`, `c41-workshop-tr-1280.jpg` | `worldMap.ts:541-545` |
| 22 | polish | Belt picker | all | Briefing → tap a belt slot | One sheet | Picker opens on top of the briefing: **two blue ribbons and two × buttons** stacked | `sweep-en-d1280-beltpick.jpg` | `briefing.ts` / `marketBelt.ts` |
| 23 | polish | Briefing (Endless picked) | 1280×800 · TR | Briefing → Endless | Chips readable | TR "Kapalı" (Off) label is wider than the chip and overlaps the next belt icons (EN "Off" fits) | `sweep-tr-d1280-brief-endless.jpg` | `briefing.ts` `.pu-beltchip-off` |
| 24 | polish (unconfirmed intent) | Retry | any | Set 3× speed, lose, Retry | Fresh run at 1× (common in TD) | Speed stays 3× | `c47-retry-start-tr-1280.jpg` | `battle2d.ts` |
| 25 | polish | Sheet titles on phones | 844×390, 390×844, 1024×768 | Any sheet (Settings, Market, Logbook, story book, chapter cards) | Title inside the ribbon | Title text touches the ribbon / book edge (≈ 1.6 px, uiAuditLib "frame"), most visible on "Chapter complete!" | `p08-after-finale-map-a-p844.jpg` | `paintedUi.css` `.pu-sheet-title` |
| 26 | polish (unconfirmed intent) | Frostveil Citadel (i36, ch4 finale) | all | Play i36 | Road matches the art | Road is a near-black band with a lighter cobble stub at the castle gate; other ch4/ch5 isles use lighter tinted bands | `p04-i36-d1280-high.jpg`, `p03-battle-i36-p844.jpg` | map art `map-i36-layered` |
| 27 | polish (unconfirmed) | Credits roll | all | End of game | 2D-only credits | Lists "three.js · postprocessing · N8AO — The classic 3D mode" | `e06-credits-roll-names-to-come-1280.jpg` | `creditsRoll2d.ts` |

## Checked and fine

- **Boot / title (fresh, real-player path):** boots in ~2.7 s locally, title tap screen → menu (Set sail / Settings /
  Credits; with a save: Continue + "31 isles cleared · 61 stars" / New game). **New game with a save asks first**
  ("Start over? … A backup of the old save is kept") — `m01-title-newgame-with-save-1280.jpg`.
- **Settings** (title, map, in battle): 4 tabs render fully in EN and TR at every size; language switch works (in battle
  it warns that it restarts the island); Interface size applies; the other toggles/rows render (not each toggled); Esc closes and returns to the
  pause menu; Reset progress is a two-step "Press again to erase" (`k03`), then wipes progress.
- **Fresh campaign start:** map shows only the prologue isle, locked isles as "? ? ?", unlock animation after the win, the
  Chapter 1 "new chapter" card, badges (Heroes skill points, Market "New", Logbook/Daily dots) that clear on visit.
- **Briefing:** waves / gold / 3★ goal / unlock note / hero + belt / difficulty; Easy/Normal/Hard, Endless and
  challenge picks (desktop, tablet, 844×390).
- **Battle (mouse and touch):** build ring (8 tokens, tooltip on first tap, build on second; touch tokens 50 px), tower
  ring (upgrade / rally / sell with refund), gold and lives update correctly on build/upgrade/sell/kill, hero select +
  move (click/tap road, right-click), hero skills, Meteor aim + cast + cooldown ("28 s"), Overcharge, belt items (aim,
  use, used-up state), horn / early-call bonus (+30), speed 1×/2×/3× cycle, pause by Space / Esc / button, pause menu
  (Resume / Restart with confirm / Settings / World Map with confirm), codex in battle, low-lives vignette, all 5 coach
  steps and "Skip tips".
- **Win / lose / retry:** stars, lives, gold, crystals (+46 → map count matches), hero XP + level-up line, Retry resets
  gold/lives/wave/towers, Watch (replay with pause/1×/2×/4×/exit, plot clicks ignored), Next Isle, World Map.
- **Chapter transitions:** ch4 finale win → "Chapter complete! 20/27, 9/9" → "On to Chapter 5" → Chapter 5 card → ch5
  page (phone landscape). Locked chapter page ("Win the Chapter 4 finale to open this chapter").
- **Ending:** final isle outro → 3 epilogue beats → credits roll (Esc/Skip) → "Campaign complete!" card → map.
- **Endless:** HUD "Endless · Wave 12", end panel "Wave 12 · New best: wave 12!".
- **Meta screens:** Heroes / skill tree / hero select, Market (buy, ×5, belt), Workshop, Logbook (Islands, Feats),
  Daily Squall, Credits — open, read and close (× and Esc) at 1280/1920/2560/1024/844 in EN and TR.
- **Keyboard:** arrows walk map islands (map pans to follow, visible focus ring), Enter opens the focused button,
  Esc closes sheets; in battle Q (Meteor aim), Z (item aim), Space and Esc (pause) were tested — the other bound keys
  were not pressed.
- **Translations:** no raw i18n keys, `{param}`, `undefined` or `NaN` text found in any sweep; TR dictionary has every EN
  key (the 17 identical strings are names/format strings like "Normal", "Esc", "{n} FPS"); Turkish glyphs (ş ğ İ ı)
  render in Fredoka TR everywhere checked.
- **Large screens:** 1920×1080 and 2560×1440 scale up cleanly (UI grows with `--ux`), no clipping.
- **Reduced motion** (OS setting is picked up as the default) and **quality high**: no layout differences, no errors.
- **Network / console:** no 404s or failed requests (lazy chunks, enemy art, maps, fonts), no page errors.

## Not verified / unconfirmed

- **Frame rate:** SwiftShader on a shared, loaded host (load avg 12-16) gives 33 fps at 1280 low and 12 fps at 1920 high
  in a late-island wave — not meaningful for real GPUs; FPS drops were not judged.
- **Real notch / safe area:** DOM sheets honour the injected `--safe-*` insets (pan arrow moved to x = 59), but the
  canvas HUD reads `env(safe-area-inset-*)`, which headless Chromium can't fake (`insets` stayed 0) — check on a device.
- **Android hardware Back** (finding 1): inferred from the missing handler; Capacitor's default is history-back/exit.
- **Sound feedback:** audio was not listened to.
- Feat toast "The Skies Charted" was in the DOM when the final outro book opened but not visible in the screenshot;
  it may have been animating in — not confirmed as hidden.
- Daily Squall and challenge runs were opened from the briefing/daily sheet but not played to the end.

## Reproduce

```
npm ci && npm run build
node qa/auditDriver.mjs --port=4475 --ctl=4476            # background; one Chromium + vite preview
python3 qa/auditSend.py qa/auditSteps/t1.js --ctl=4476     # t1/t20 define S.mk(saveUpTo); others reuse state
python3 qa/auditSend.py --quit --ctl=4476
python3 qa/withPreview.py --port=4477 node qa/auditSweep.mjs --lang=en --jobs=2 --out=/tmp/sweep-en
python3 qa/withPreview.py --port=4477 node qa/auditSweep.mjs --lang=tr --size=d1280,t1024,p390,p844 --out=/tmp/sweep-tr
```

Both scripts fall back to another cached `chromium_headless_shell-*` when Playwright's own build is missing from
`~/.cache/ms-playwright` (it disappeared mid-session here).
