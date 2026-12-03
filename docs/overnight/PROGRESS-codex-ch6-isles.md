# sky6 / codex-ch6-isles

Base: `7154008b`, branch `codex/ch6-isles`. All heavy work uses `.hrun`, one call at a time.

## Done
- Read chapter 4/5 plans, island/art handoffs and map-compose pipeline.
- Clean baseline verified. Repo has no CLAUDE.md or AGENTS.md; user instructions apply.
- Hermes `npm ci` passed. Re-run before final full gates to restore locked dependencies after the temporary Playwright installation.
- Generated Sun Lens T1/T2/T3, Prism Split, Solar Flare and encyclopedia portrait via built-in ImageGen. Sources in `design/ch6/sunlens/`.
- Tower delivery committed as `61edfdfc`; five shared-ring matches >99.4%, contact sheet inspected.
- All nine terrain source paintings, directional sun gate sheet, road texture and nine-icon atlas generated under `design/ch6/`.
- i46/i47/i48 geometry passes compositor checks (17 plots each; 1/2/3 entries). Temporary waves 18/18/19 and chapter entry/registry/i18n added. Initial `tsc --noEmit` passed.
- Minimal i45-ending compatibility bridge and chapter/save tests prepared with a read-only-then-scoped helper agent; no new persistent state.
- Batch1 balance PASSES, including hero/HP/seed robustness. HP bases5.3/3.0/3.9; greedy losses9/12/9, all weak plans lose. No old-island balance edits.
- i49–i51 are registered, fully baked and masked. Data/phone tests19/19 pass. HP5.6/3.3/3.7 and authored scripts clear with all heroes in probes; weak plans lose. i52–i54 draft layout/TS files are saved but not registered yet.
- First-three map bakes complete at 1x/1.5x/2x/3x; surface masks and decoded fixtures generated. Data/phone tests 10/10 pass. Production build passes.
- Phone fix stays in new data: smaller gates (1.2 road widths), goal keeps (1.5), i47/i48 routes/plots/flight shifted up40px together, measured camera frames. No global camera or old layout changes.

## Next
- Batch1 committed `b1c52f69`; six captures visually inspected, zero covered plots/errors, low/reduced motion disabled.
- Batch2 filtered balance and six captures pass. i50 plot15 moved to[550,230] away from a jar; rebake, balance and both-size re-capture all pass and are inspected. Commit batch2, then restore locked dependencies and bake/tune/QA/commit batch3. No Hermes job active.
- Finish all full gates, record exact results and open integration items in handoff.
- Canonical rebake now accepts recipe `assetsDir`; ch6 sources are self-contained under `design/ch6/`.

## Blockers / integration boundaries
- No codebase-memory MCP tools are exposed; code discovery falls back to source reads.
- Sun Lens logic and ch6 story/ending flow are owned by other agents. This branch supplies art and playable island data using existing foes/towers until merge.
- No ch1–ch5 balance numbers may change. No push or edits outside this worktree.
