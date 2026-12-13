# Gameplay drift on 14 December 2026

Compared `dfced9cb` with `879a48ad` on Hermes using Node 26.14.0. [All 120 before/after rows](gameplay.csv) include the island, scenario, seed, outcome, stars, remaining lives, gold, duration in ticks and cumulative damage credited by the engine to each tower family. Sold towers are retained. Hero damage is separate. Each scenario is compared independently, so a stress run cannot mask a campaign difference.

No outcome or star changes. No change exceeded 1% of the old value. Zero becoming nonzero is always flagged. All gold, lives and tick totals matched. 119 rows matched exactly. On i16 normal stress Tesla changed from 38,972 to 38,966 (−0.01540%) and mortar from 153,534 to 153,540 (+0.00391%). Their shot counts stayed at 415 and 224. Total damage and the win were unchanged.

The instrumented new engine compared every trig invocation to native math on the exact same arguments. For sine and cosine the angular column measures the direction change of the unit vector with that component replaced. These maxima describe sampled calls, not worst-case bounds over all real numbers.

| Function | Calls | Observed input range | Max absolute output error | Max direction error in radians |
|---|---:|---|---:|---:|
| sin | 754,707 | −3.136021 to 472.181575 rad | 1.110223e−16 | 9.551115e−17 |
| cos | 754,718 | −3.136021 to 472.181575 rad | 1.110223e−16 | 9.611073e−17 |
| atan2 | 8,893,165 | y −16.680072 to 15.194087, x −12.430329 to 12.231456 | 8.881784e−16 | 8.881784e−16 |

For a repeat run, unpack `git archive dfced9cb src tsconfig.json` into an empty baseline folder. Run `node --import tsx scripts/determinism/drift.mjs <baseline-folder> [recordings.json]`. Without an explicit file the original pinned generator supplies the corpus. Results go to `qa-out`.

Manual checks in the signed-in [feature preview](https://skyhold-isles-dc8ne5x6k-sonofates-projects.vercel.app/2d.html) should include i08 mortar arcs against moving targets, i12 Tesla jumps in dense waves and i16 changes of direction near corners under simultaneous Tesla and mortar fire. The automated audit does not measure perceived animation quality.
