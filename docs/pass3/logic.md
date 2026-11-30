# Pass 3 — logic, save and platform

2026-11-30 · branch `codex/logic` · base `ed4a6724`.

Resumed from the paused pass, reviewed every commit since the base and the final WIP. The WIP contained only these notes, not unfinished source changes; it was folded into a descriptive documentation commit. Final source commit: `2fb45fb4`.

Read `docs/audit-logic.md` and `docs/audit-ui-ux.md` before this pass. This is a headless logic audit: no browser was launched and no screenshots were taken. `docs/pass3/shots/logic/` therefore contains no images (0 MB). Evidence is regression tests and command logs.

## Findings

| ID | Severity | Where | Reproduction | Status |
|---|---|---|---|---|
| L3-01 | major | `src/platform/saveCode.ts`, `src/platform/storage.ts`, `src/data/daily.ts` | Merge device A's three Daily wins ending on day 100 with device B's three wins ending on day 103. The old merge reports a six-day streak but only three total wins/Workshop stars. An already saved inconsistent record also stays undercredited on load. | Fixed: retain at least the distinct wins proved by the joined streak; repair older records using their recorded best streak. Covers normal merge, damaged-save recovery, plain 2D/3D loading and duplicate-day payout. |
| L3-02 | minor | `src/render2d/ui/progress2d.ts` | Refuse localStorage writes (quota/restricted storage), then import a valid save code. The API previously returned `ok: true`, but reloading lost the imported progress. | Fixed: return a storage error instead of success, so the caller can keep the code and retry. Existing data survives; retry succeeds after storage becomes available. |
| L3-03 | minor | `src/platform/iap.ts` | Hold the boot CustomerInfo response; complete a newer store refresh/Restore, then release the stale response. It could revoke the newer unlock or restore a refunded one. | Fixed: order entitlement snapshots by request start and ignore responses older than an already applied snapshot. Existing protection for purchases remains. Native store is still disabled by the existing release configuration; no product or price changes. |
| L3-04 | minor | `src/platform/platform.ts` | Make the first Steam achievement IPC call throw synchronously, then let the bridge recover. All later unlock attempts previously reused the failed promise. | Fixed: remove the in-flight promise after registration on every outcome. The next call retries; successful unlocks still deduplicate. |
| L3-05 | minor | `qa/bot/invariants.ts` | Run all strategy families on `l1c,i09,i16,i24,i36,i45`. The i45 Daily and Endless cases falsely report a leaked blocked enemy after the Sovereign transforms. | Fixed: retire `sovereignSplit.parentUid` from the monitor's block tracking. This was an audit bookkeeping defect, not a live simulation leak. Regression tests exercise actual hero/soldier holds, replacement halves and win/loss cleanup, and retain detection of unrelated missing releases. |
| L3-06 | minor | `src/render2d/ui/modes2d.ts` | Open Daily Squall on two future dates, correct the device clock, then clear more islands. Sorting the two retained pins by date discarded today's pin, so today's island could change after each clear. | Fixed: always retain the requested date and prefer its adjacent day for the second pin. Tests cover clock rollback, yesterday's midnight link grace and the following day's rollover. |
| L3-07 | minor | `src/sim/waveSystem.ts` | Fill the 360-enemy pool, early-call another wave, then free a slot. The old queue consumed the pending enemies even though the pool could not spawn them; they never appeared. | Fixed: retain due queue entries while the pool is full. Story and Endless regressions verify ordered resumption, no premature clear rewards and correct victory/continuation. Cursor/event ordering and reentrant reset/defeat protection stay intact. |
| L3-08 | minor | `src/platform/storage.ts`, `src/platform/gameSession.ts` | In the still-shipped legacy 3D entry, block storage writes and import a richer save. The session claimed success and updated live progress although reload lost the import. A failed Steam write also promoted the rejected state into its hydration snapshot. | Fixed: verify persistence before applying the imported state, publishing cloud writes or promoting the snapshot. EN/TR failure, unavailable storage, retry and stale-snapshot regressions pass. |
| L3-09 | major | `progress2d.ts`, `storage.ts`, both reset callers and `GameSession` | Reject a reset backup or receipt replacement write, block reads/removal, or reset a corrupt primary recovered from its cloud mirror. The old paths could announce success while retaining the save, rotate the market writer after failure, or discard recovered progress/receipt history. | Fixed: resets report failure and keep live state/writer/cloud generation until persistence succeeds. Secure recovered state before deleting its mirror; retain zero-value receipt tombstones and the original backup. Both 2D entry points and the legacy reset row show localized failure and allow retry. |

No tower stats, campaign balance constants, prices, product definitions, achievement IDs, branding or credits changed. Quantized reloads and the stated stun/pulse behavior are preserved. The Daily example changes a derived saved total from **3 → 6** because six distinct wins are already proved; the reward remains one Workshop star per Daily win. Shared dictionary changes are limited to save-import and reset-failure messages in EN and TR. The small title/Settings edits only propagate reset failure; no CSS files changed.

## Verification scope

- Added 46 regression cases across ten test files over the complete pass; 26 of them were added on resume. New defects were reproduced red before their source fixes. EN/TR DOM tests ran with happy-dom, not skipped; these check behavior/text, not rendered layout.
- Strategy bot: full families on `l1c,i09,i16,i24,i36,i45`, spanning the prologue and every chapter finale: greedy, weak, difficulty, abilities, hero, challenge, Daily and Endless. The original run exposed L3-05 (169/171 scenarios); the resumed baseline passed 171/171 with 4,063,130 simulation ticks, 23 determinism checks and its save sweep. The final-source rerun is recorded below.
- Save properties: 256 seeded Daily merge pairs check commutativity, idempotence, absorption and the relationship between stars and recorded streaks. Regression cases also cover overlapping dates, damaged primary/cloud mirror recovery, old saves, duplicate Daily completion, storage failure and retry.
- Platform: out-of-order native store responses in both entitlement directions, Restore/refund ordering, persisted cache on relaunch, and recovery after a synchronous Steam bridge error. Real Steam/RevenueCat transactions require the corresponding runtime/accounts; this pass uses injected bridges.
- Storage failures: quota, unavailable storage, denied reads/removal, corrupt primary plus cloud mirror, receipt-preserving reset, retry, and no rejected-write publication or success callbacks. Successful reset still cancels an in-flight cloud pull; failed reset does not cancel or replace valid progress.
- Pool-capacity regressions use synthetic waves on L1c geometry. They prove queued-foe preservation at capacity, not that the shipped campaign naturally reaches that capacity, and do not change mid-wave summon limits.
- Existing fixes are exercised by the full suite: title/cloud hydration, reset seen flags and writer rotation, mid-wave bounty scaling, Easy-capped hero victory XP, between-wave Endless records, Daily pin stability, item persistence, stun defer/pulses and effective fire rates. No UI visual verification is claimed here.

## Selected existing open items

These were already documented in the earlier audit and remain open: newer-build save fields are not preserved on rollback (U3); 2D and legacy 3D codes share a prefix (U4); controller/rebound Steam overlay pause needs a Steam runtime (U5); consumable receipt history is local after app-data wipe (U7); multi-PC reset can be undone by best-of cloud merge (U14). No new save format or cross-device reset policy was introduced in this pass.

## Final gate

Commands use Node 22.23.4 on Hermes through `.hrun`, run sequentially, and are wrapped in `timeout 1500`; Vitest, item sims and the bot use at most two concurrent workers. No local Node/build/test/QA command ran. Full command exits and durations are recorded in [gate-summary.txt](gate-summary.txt); complete final outputs are in `logic-*.txt`, and before/after regression evidence is in `logic-*.log`.

| Gate | Final result |
|---|---|
| `npx tsc --noEmit` | Exit 0 |
| `npm run lint` | Exit 0 |
| `npx vitest run --maxWorkers=2` | **189 files passed; 2,412 tests passed + 2 expected failures (2,414 total)**. The two expected failures are the intentionally retained fire-rate audit cases. |
| `npm run sim:balance` | **Balance check PASSED: Greedy & Weak targets met across 62 level(s)!** |
| `npm run sim:difficulty` | Exit 0; **13 PASS verdicts**. Campaign wins: Easy 46/46, Normal 46/46, Hard 20/46. |
| `npm run sim:items -- --workers=2` | Exit 0; **7 PASS verdicts**. Selected Normal belt retains 362/493 net lives lost; weak Normal wins 5/46 → 15/46; Hard campaign wins 20/46 → 31/46; first clears afford 2.95 items/island and the typical profile 3.59. |
| `npm run sim:heroes` | Exit 0; completed the informational hero power/level/skill benchmark. This script reports results rather than enforcing balance thresholds. |
| `npm run build` | Exit 0; both `2d.html` and legacy `index.html` built. Vite emits a >500 kB chunk-size advisory (Pixi, Three and main); this is not a runtime performance measurement. |
| `npm run qa:bot -- --islands=l1c,i09,i16,i24,i36,i45 --jobs=2 --verbose` | **171/171 scenarios; 4,063,130 ticks; 23 determinism replays; save sweep OK; 0 invariant violations.** Every strategy family passed. |

All eight required commands and the final bot rerun exited 0. The final gate includes all resumed source fixes. No browser, rendered layout/performance, real-device or provider acceptance is claimed; the existing design/provider items above remain open.
