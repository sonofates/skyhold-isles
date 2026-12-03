# sky6 / codex-ch6-isles

Base: `7154008b`, branch `codex/ch6-isles`. All heavy work uses `.hrun`, one call at a time.

## Done
- Read chapter 4/5 plans, island/art handoffs and map-compose pipeline.
- Clean baseline verified. Repo has no CLAUDE.md or AGENTS.md; user instructions apply.
- Hermes `npm ci` passed (existing dependency audit: 12 moderate, 1 high, 1 critical).
- Generated Sun Lens T1/T2/T3, Prism Split, Solar Flare and encyclopedia portrait via built-in ImageGen. Sources in `design/ch6/sunlens/`.

## Next
- Package tower sprites onto the shared plot base, register art and commit tower delivery first.
- Author distinct i46–i48 layouts and painted biome kit, then i49–i51, then i52–i54.
- Add temporary existing-foe waves, mapLife masks, registration and compatibility tests.
- Hermes desktop/phone QA per batch on port 4661, then all required gates.

## Blockers / integration boundaries
- No codebase-memory MCP tools are exposed; code discovery falls back to source reads.
- Sun Lens logic and ch6 story/ending flow are owned by other agents. This branch supplies art and playable island data using existing foes/towers until merge.
- No ch1–ch5 balance numbers may change. No push or edits outside this worktree.
