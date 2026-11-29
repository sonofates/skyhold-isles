# PROGRESS — hermes/sky-fix-ui2 (UI/UX audit fixes)

Task: finish every finding in docs/audit-ui-ux.md. Base wip commit 6b7b7558 (rescued, never compiled).
Turns 1-4 left nothing committed (no PROGRESS existed at turn 5 start) — turn 5 starts from 6b7b7558.

## Done
- (turn 5) PROGRESS file created.

## Next
- npm ci, tsc/lint/vitest on wip commit, review backGuard/credits/difficulty/confirms.
- Then work through findings 1..27 (see task list in the audit doc Status column).

## Known issues / decisions
- Stay out of audit-logic parts (sim, progress2d reset (#15), titleScreen hydration, briefing gold number, foe card reward, codex numbers, i18n key cleanup).
