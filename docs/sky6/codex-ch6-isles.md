# Skyhold Isles — Sun Lens and Sunspire Dunes

Branch `codex/ch6-isles`, base `7154008b`. Work in progress; latest state is also in `docs/overnight/PROGRESS-codex-ch6-isles.md`.

## Sun Lens art delivery

Generated with built-in Codex ImageGen. Static sprites; beams remain procedural and belong to the tower agent. No paid video or animation service used.

| Look | File under `public/art2d/` | Manifest key |
| --- | --- | --- |
| T1 | `tower-sunlens-t1.webp` | `towers.sunlens.tiers[0]` |
| T2 | `tower-sunlens-t2.webp` | `towers.sunlens.tiers[1]` |
| T3 | `tower-sunlens-t3.webp` | `towers.sunlens.tiers[2]` |
| Prism Split | `specializations/prism-split.webp` | `towerSpecializations.prism-split.portrait` |
| Solar Flare | `specializations/solar-flare.webp` | `towerSpecializations.solar-flare.portrait` |
| Encyclopedia portrait | `tower-sunlens-portrait.webp` | `towers.sunlens.portrait` (raw manifest metadata for the tower agent) |

All map sprites are 512 px tall with measured rings and the real shared plot base. T1/T2/T3 widths are 360/330/300; branches 300/310. Ring lower-half intersection-over-union with the shipped plot is 0.994–0.998. The cleaned alpha removes generator halo. The tier-IV raw entries include `ring` measurements so the tower renderer can use the static branch image directly. Existing runtime reads specialization `portrait` for UI; map binding for these new static branches belongs to `sky6-tower`.

Sources: `design/ch6/sunlens/`. Repack: `./.hrun 'python3 tools/map-compose/sunlens_art.py'`.

Prompt direction: isolated storybook sandstone/brass towers on a beige oval stone ring, teal sun pennant, high three-quarter camera, no beam. T1 one simple convex lens; T2 a larger gimbal with side reflector; T3 sun crown and paired mirror fins; Prism Split three cyan lenses and a triangular prism; Solar Flare a broad amber lens with sun rays and copper fins. Encyclopedia: the same tower among southern sandstone spires and a distant oasis. Each asset was generated separately; no paid API fallback.

![Sun Lens five appearances](shots/codex-ch6-isles/sunlens-contact.jpg)

## Islands and integration

Pending three batches: i46–i48, i49–i51, i52–i54. Ch6 uses 18–22 temporary waves of existing foes; Sun Lens mechanics and final ch6 enemy/balance integration belong to other agents.

## Numbers and gates

No ch1–ch5 balance numbers changed. No tower stats, product identity, store scope, prices or achievement IDs changed.

- Hermes dependency installation: passed.
- Tower packing: passed; all five ring checks and image decoding passed; contact sheet inspected.
- Full TypeScript/lint/tests/sims/build and rendered island QA: pending island integration.

## Open

- Merge with `sky6-tower` for Sun Lens runtime and encyclopedia bindings.
- Merge with `sky6-foes` for new enemies and final ch6 story flow. Adding ch6 changes the derived campaign finale; preserve the i45 ending milestone separately.
