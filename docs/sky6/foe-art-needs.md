# Chapter 6 foe art needs (sky6-foes)

Three new foes and two "part" forms for Sunspire Dunes (`ch6`, i46–i54). **No final art exists.** Today
each one draws a tinted existing sheet through the manifest `fallback` (see the table at the end). The
real art takes over with **no code change** as soon as the files below exist (`resolveEnemyArt` only
follows a fallback when the type's own files are missing; tested in `tests/sim/chapterSixEnemies.test.ts`).

Style: the painted Skyhold look of the chapter 4/5 foes (ink outline, warm painted light, readable at
~50 px tall on a 1280×800 phone frame). Palette for the chapter: warm sand, sandstone, sun-gold, with
teal / glass accents; strong value contrast against pale sand roads (dark ink outlines, a darker
underside so the figure does not melt into the dune).

## File naming (keep exactly; keys are already in `public/art2d/manifest.json`)
For each `<id>` in `mirage`, `mirage_double`, `glasswing`, `dune_wyrm`, `wyrm_coil`:
- `public/art2d/enemy-<id>.webp` (front still) and `enemy-<id>-back.webp` (back still)
- `public/art2d/anim/<id>-walk-down.json` / `-walk-up.json` (sprite-sheet atlases; side = mirrored down,
  like every Omni foe — **no** `-walk-side` sheet)
- `public/art2d/anim/<id>-attack.json` (melee strike vs soldiers; flyers: a swoop / wing beat)
- `public/art2d/anim/<id>-death.json`
- Codex portrait: the bestiary uses the front still (same as ch4/ch5).
If heights / anchors / strides differ from the placeholders, edit only those numbers in the five
manifest entries (`height`, `anchor`, `sheet.stride`, `shadow`); the `fallback` field can stay or go.
Animation: procedural or sprite-sheet from Codex ImageGen only (no Flow/Veo/Omni, owner rule).

## Mirage Dancer — `mirage` (ground, introduced on i47)
- Role: support caster. Every 6 s it dances a shimmering **double** onto the road ahead of itself.
- Silhouette: slim, tall dancer in layered sand-gold robes and long trailing scarves; a veil over the
  face, bangles; holds two small brass mirror-fans (the "mirage" reads as light bouncing off them).
  Vertical, flowing; must not read like the Veilcaster (violet, hooded, staff).
- Palette: sand gold `#c98a2e`, cream scarves `#f3d79a`, brass `#d9a441`, a little teal at the fans.
- Size: sim height 1.3, radius 0.44 → about the Veilcaster's size (manifest `height` ≈ 1.5).
- Clips: walk down/up (a gliding dance step, scarves trailing), **cast** = the attack clip (a spin with
  both fans raised; the sim's cast has no channel, so the clip is also used for soldier hits), death
  (scarves collapse into sand and sparkles).

## Mirage — `mirage_double` (part of the dancer, never in a wave)
- What it is: the dancer's double. It is real for targeting but pays nothing, costs no lives and
  fades after 4 s. In game it is already drawn **pale and see-through, wavering** (alpha ≈ 0.5, cream
  tint) on top of whatever sheet it uses.
- Art: ideally the **same sheet as the dancer** in heat-haze colours (pale cream/peach, softer outline,
  the lower robe dissolving into wavy horizontal streaks). If no separate sheet is made, delete nothing:
  the fallback chain `mirage_double → mirage` already draws the dancer's art, pale.
- Clips: walk down/up (can be the dancer's), death = a quick dissolve (2–4 frames is enough).

## Glasswing — `glasswing` (flyer, introduced on i50)
- Role: air foe that shrugs off heavy hits (no hit takes more than 10 % of its health).
- Silhouette: a desert sky-kite rider: a small hooded pilot hanging under a **diamond kite with
  glass-pane wings** (leaded frame, panes catching the sun), a long gold tail streamer. Distinct from the
  Sky Skimmer kite (fabric, violet) by the faceted glass and the teal-white glints.
- Palette: glass teal `#9fd6d2` / `#bffff4` highlights, teal frame `#3f8f8a`, gold streamer `#d9a441`.
- Size: sim height 0.95, radius 0.5 (hover height for the HP bar); manifest `height` ≈ 1.35.
- Clips: fly down/up (wing panes flex, streamer waves), attack (not used vs soldiers — flyers are never
  held — so any short flourish), death (panes shatter into glittering shards, pilot tumbles).
- FX already in game: a teal-white spark fan + white flash when a hit is capped (`glassGlance`).

## Dune Wyrm — `dune_wyrm` (final boss, i54 only)
- Role: boss whose three trailing coils armour the head (each living coil: −25 % damage on the head);
  molts at half health.
- Silhouette: the **head and front of a giant sand serpent** rearing out of the dune: horned, frilled,
  armoured scales, a sun-gem on the brow, sand pouring off it. Low and wide, bigger than the Eclipse
  Sovereign in footprint, not taller. The body behind it is the coils (separate units).
- Palette: sandstone `#b9853f`, dark scale `#8a5a22`, belly plates `#e8c17a`, gold horns/gem `#ffcf4d`.
- Size: sim height 1.7, radius 1.0; manifest `height` ≈ 2.6 (placeholder), shadow ≈ 0.95.
- Clips: walk down/up (slithering surge, sand spray), attack (head strike with a sweep — it hits every
  soldier in contact), death (sinks into the sand with a burst of gold light).
- In game: sand trail puffs while it moves, a sand-gold sheen that fades as coils break, a gold ground
  ring after the molt, a molt burst (sand shards + rings).

## Wyrm Coil — `wyrm_coil` (part of the wyrm, never in a wave)
- Silhouette: one armoured **body segment** of the wyrm arching out of the sand (a hump of ridged
  scales with three spines), so a head + three coils reads as one serpent. Must be clearly a separate
  target (soldiers can hold a coil).
- Palette: darker sand `#7a5226`, ridge `#b9853f`, gold-tipped spines `#e8c17a`.
- Size: sim height 1.15, radius 0.78; manifest `height` ≈ 1.6.
- Clips: walk down/up (an undulating hump; the coil follows the head 1.3 units behind its leader), attack
  (a tail lash at soldiers), death (cracks open and pours out as sand; also played when it crumbles
  because the head is gone).

## Placeholders in use today (clearly temporary)
| id | placeholder art | tint | scale |
|---|---|---|---|
| `mirage` | Veilcaster sheet | `#ffd27a` sand gold | 1.0 |
| `mirage_double` | → `mirage` (→ Veilcaster) | `#fff2c8` + in-game pale shimmer | 0.96 |
| `glasswing` | Sky Skimmer kite | `#a8f0e6` glass teal | 1.12 |
| `dune_wyrm` | Kilnback tortoise | `#f0c068` sand | 1.85 |
| `wyrm_coil` | Rime Beetle | `#c08a48` dark sand | 1.3 |

`?artcheck=1`, the loader notes and the zoo labels (`mirage → veilcaster` …) show them as pending.
Zoo: `2d.html?zoo=1&types=mirage,glasswing,dune_wyrm` (QA: `qa/ch6zoo.mjs`, shots in
`docs/sky6/shots/sky6-foes/`).
