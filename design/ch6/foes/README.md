# Chapter 6 painting sources

These ten lossless WebP stills and one six-pose cast plate are the cleaned source masters for
`tools/sprites/ch6_foes.py`. Each front/back was painted with the built-in ImageGen;
no video or animation service was used. Raw PNG outputs are ignored in `raw/`.
The script deterministically rebuilds all 50 runtime files from these masters.

Prompt set summary (all requests attached existing game paintings):

| Painting | Identity / prompt direction | Attached game references |
| --- | --- | --- |
| Mirage front | Veiled gold dancer, brown hair bun and circlet, two brass mirror fans, cream scarves, dark underskirt; down-right three-quarter view | Veilcaster, Dusk Hound, Glacier Warden |
| Mirage back | Exact front identity, turn up-right; back of hair and costume, same fans and scarf tails | Veilcaster back, Dusk Hound; new front |
| Glasswing front | Broad diamond glass kite, teal leadwork and seafoam facets, amber corner panes, gold streamer, small ochre hooded pilot | Sky Skimmer front, Veilcaster, Glacier Warden |
| Glasswing back | Same glass/pilot identity facing up-right; back of hood and boots | Sky Skimmer back, Veilcaster; new front |
| Dune Wyrm front | Broad low horned serpent head and short neck; scalloped frill, sun gem, sandstone plates, cream belly; no legs/wings/full body | Eclipse Sovereign, Dusk Hound, Glacier Warden |
| Dune Wyrm cleanup | Preserve character; remove outer haze, increase transparent margin | Dusk Hound, Eclipse Sovereign; new front |
| Dune Wyrm back | Same frill/horns/plates, dorsal view, up-right | Veilcaster back, Glacier Warden; new front |
| Coil front | One short armored body arch, exactly three gold-tipped spines; darker sandstone; no face, limbs or tail | Dusk Hound, Glacier Warden; new wyrm |
| Coil back | Same three-spined segment, dorsal up-right view | Veilcaster back, Dusk Hound; new coil |
| Double front | Exact dancer in pale cream/peach, softer ochre contour, lower robe in horizontal heat-haze streaks; opaque upper body (runtime supplies alpha) | Veilcaster, Dusk Hound; new dancer |
| Double back | Exact back dancer structure with double's pale palette and streaks | Veilcaster back; new dancer back and double front |
| Dancer cast plate | Six poses in a 3×2 grid: rest, fan windup, back-facing spin, both fans raised, recovery, rest; one size and ground line | Veilcaster, Dusk Hound; new dancer front/back |

All prompts requested genuine transparency, full contained silhouettes, warm
painted top-left light, dark ink contours, no labels/scenery/ground shadows and
readability at roughly 60 px. Output identity, facing, silhouette and transparency
were visually reviewed. The boss's generated low-alpha halo was removed in the
offline import; small disconnected speckles were removed and normal edge
antialiasing retained. Still sources are at most 768×768; the cast plate is a cleaned
1536×1024 WebP. Its six poses share one scale derived from the neutral pose and
are anchored at the boots. Attack entry and recovery are locked to the shipped
still. The double reuses this painted action with a baked cream/peach treatment.

Rebuild on Hermes, one `.hrun` call at a time:

```sh
./.hrun '/tmp/skyhold-ch6-foes-venv/bin/python tools/sprites/ch6_foes.py'
./.hrun 'python3 tools/sprites/ch6_review.py'
```

The first command needs Python 3 + Pillow + NumPy + OpenCV. In this session the
advertised `/root/ci/cv-venv` did not exist, so OpenCV 4.10.0.84 was installed into
an isolated `/tmp/skyhold-ch6-foes-venv` with system site packages. No game or Mac
dependency changed. On a fresh Hermes temporary directory, recreate that venv
with `python3 -m venv --system-site-packages` and install
`opencv-python-headless==4.10.0.84 --no-deps` through `.hrun` first.

See `docs/sky6/foe-art.md` for atlas geometry, manifest changes and acceptance.
