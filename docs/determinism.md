# Deterministic battle contract

Every one of the 120 battles must produce byte-identical terminal simulation state on Node, Chromium, WebKit and Firefox. The client and server use the same content revision, setup and fixed 1/60 second step. A frame can schedule several ticks or none. Frame duration cannot change the duration of a tick.

## Running the Hermes gate

Install from the root lockfile in a disposable QA checkout. Playwright is pinned to the browser image `mcr.microsoft.com/playwright:v1.65.2-noble`. Outside that image provision the matching browsers with `npx playwright install --with-deps chromium webkit firefox`. The DOM and art tests in the wider suite use happy-dom, Pillow and NumPy.

```sh
npm ci
npm run ci
```

`npm run ci` runs lint, TypeScript and Vitest. With `CI=true`, Vitest global setup runs `npm run test:determinism` once, including for a direct CI invocation of Vitest. The standalone command also works for targeted runs. Missing engines, missing cases, changed inputs, rejected commands, different checkpoints, terminal state differences and failed server verification exit nonzero. Machine-readable results go to `qa-out/determinism.json`. Check the exit status of the current run even if an older file exists.

The corpus contains normal and high-resource runs for all 55 levels and 10 additional scenarios. The SHA-256 in `scripts/determinism/run.mjs` pins the setup and UI inputs from the original `dfced9cb` audit. Review changes to bot inputs before revising this checksum.

## What the gate compares

- Node records UI inputs and accepted simulation commands. The headless run applies the latter in tick and sequence order. Browsers replay the UI with varying frame spacing, pauses and speed multipliers. Accepted inputs must agree.
- Checkpoints every 300 steps use the lightweight replay digest. A terminal hash covers the complete canonical battle state. The gate also compares the terminal serialization directly and records its SHA-256. A digest collision cannot make different final strings pass.
- Two supplementary checks require an i54 win with one life left and correct target selection at a radius of one, including the adjacent representable values on both sides.
- The second run in each engine starts from the Node snapshot at tick 777 and receives only the command suffix. This tick is a fixture. Challenge rules choose the production handoff point. A mismatch fails the gate even if outcome, gold and remaining lives agree.
- After all four engines pass, the headless verifier receives each revision, input log and terminal hash. The gate uses stars as a test scoring policy. For every loss the server-generated handoff must also equal the original.
- The math module operates on map distances and headings, integer wave exponents and nonnegative decay intervals. ESLint permits only direct native square roots in the simulation. Unit tests use error bounds solely to measure approximation accuracy. State and hash comparisons always require exact equality.

## State and handoff

`battleState` preserves ordered arrays and sets, typed arrays, shared references, signed zero and non-finite sentinels. It includes RNG state, allocators and live pool objects, wave queues, occupancy, effects, cooldowns, economy, hero, soldiers and towers. Fresh constructors supply the level, compiled paths, event wiring and content-bound tier records. Rendering and UI caches, input history, reusable query buffers and unused pool slots are excluded. Active order and free lists are preserved.

Register new subsystems in `components` and account for dependencies and transient buffers. Changes to simulation behavior, snapshot schema or content require a new pinned challenge revision. Keep the previous engine for existing challenges or expire them explicitly.

`captureRescue` runs between ticks, before commands stamped with the handoff tick. `restoreRescue` opens an isolated world at that tick with a fresh input sequence beginning at zero. It never replays the prefix or debits local inventory. Store the complete snapshot behind an opaque challenge ID. Only a trusted snapshot from the matching server record may initialize verification.

## Server boundary

`src/server/verifyBattle.ts` accepts trusted challenge rules separately from the submission. The caller resolves the level, seed, modifiers, inventory, revision, tick and input limits and score policy. The verifier checks shape, order, bounds and command acceptance, runs to the engine's outcome, compares the exact terminal hash and computes the score from that run. Spending is gross of refunds. For rescues it accrues from the handoff. A requested snapshot is returned only for a verified defeat.

The 64-bit FNV-1a digest checks equality. Authentication and authorization belong to the challenge store. The HTTP layer must bound body size and resource use, associate attempts with pinned challenges, enforce idempotency and persist only verified results. This module does not publish a service, expose links, update a leaderboard or package the web demo.
