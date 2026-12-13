# Challenge service

The full game still builds with `npm run build`. The demo uses `npm run build:demo` and produces `dist-demo`. The preview for `feat/deterministic-sim` alone publishes that variant in `dist`. The Vercel build runs `npm run build:api` before packaging the Node function. Its generated ESM lives outside the static directory.

## Storage

The server requires a dedicated PostgreSQL login with membership in `skyhold_service`, a TLS-verified connection in `SKYHOLD_DATABASE_URL` and a random private `SKYHOLD_SECRET` of at least 32 bytes. Keep both variables server-only. The migration in `supabase/migrations` creates a private schema with RLS and a no-login role. No hosted database has been configured. Without configuration the API returns 503.

Test only inside a disposable network namespace with a fresh PostgreSQL 16 database named `skyhold_test` on loopback, accessible to the local postgres bootstrap role. Run `npm run test:postgres`. The fixture installs the migration once and switches to the restricted role. Destroy the disposable database after the run. Never expose the local test instance on a public port.

## Browser acceptance

Run `npm run test:rescue` inside the same isolated environment with Playwright Chromium. This builds a connected test demo, opens the regular game UI, copies a verified link to a second browser context, plays from the handoff and waits for the original page to refresh its counts. The test exposes no debug commands to the game.

`/play/<code>` serves HTML with live verified counts. `/og/<code>.jpg` renders a 1200 × 630 JPEG from the server snapshot, including the actual wave, remaining lives, gold, towers and active enemies. The view follows the gate and closest attackers. It stays empty between waves. The sharer's chosen nickname and game locale determine the card and invite copy. Desktop and mobile can share a prefilled WhatsApp link or copy the URL. Native sharing is available when supported.

`npm run test:og` checks all ten islands in both languages. The renderer targets less than 250,000 bytes. CI checks that each image fits the 300,000 byte ceiling, has the correct dimensions and decodes as JPEG. The live page shows totals starting at ten verified completions. Under ten, a challenge with no wins asks the visitor to be the first. After a win the prompt changes to a repeat challenge. The demo uses a local seed and disables sharing when built without service credentials. A rescue never falls back to a fresh game.

## Contract

Use `/api/challenge?op=start` with a JSON POST containing exactly one demo island ID under `island` or one rescue `code`. The optional `displayName` (20 public characters) and `locale` (`tr` or `en`) describe the player starting this attempt. The menu stores an optional public nickname on this device. A blank nickname uses Captain or Kaptan. The server returns the attempt ID, revision, island, seed and optional full snapshot. Keep the signed HttpOnly player cookie for the entire battle.

Send a JSON POST to `/api/challenge?op=score&attempt=<uuid>` with only `revision`, `inputs` and `stateHash`. The server replays canonical actions under the stored setup, with a limit of 2,000 commands, 256 KiB and 40 minutes of simulated play. A win earns 100,000 per star, 1,000 per life and up to 999 remaining gold. A loss earns zero. Exact retries return the original receipt. Conflicting retries return 409. Bump the revision whenever simulation rules change.

On a confirmed defeat the server captures states 15, 20, 25 and 30 seconds before defeat in a single replay. It never rewinds past the start of this player's attempt. For each candidate, starting with 15 seconds, the solver tries two deterministic strategies, each bounded by 36,000 fixed steps and the normal submission limits. The normal verifier replays a winning continuation and checks its final hash. The server keeps the first proven starting point, recording the selected tick in `skyhold.scores.rescue_tick` and offset in `skyhold.invites.seconds`. A failed search yields a valid score with no code. It does not prove that every possible strategy loses. A further defeat on a shared island can earn its own code and keeps the original attempt in the parent counts. GET `/api/challenge?op=invite&code=<code>` counts only verified completed rescues, excluding page views and abandoned attempts. No raw IP addresses or player cookies are stored.

Fixed one-minute windows use atomic PostgreSQL counters keyed by HMAC of the Vercel ingress IP and signed anonymous player ID. Limits include invalid attempts. Clearing the cookie starts a new anonymous identity and leaves the IP limit in force.

| Operation | IP | Player |
| --- | ---: | ---: |
| Start | 30 | 12 |
| Score | 20 | 6 |
| Invite lookup | 120 | 60 |
| Landing | 120 | 60 |
| OG image | 60 | 20 |
| Unknown route | 20 | 10 |

Before a public rollout, choose retention periods for abandoned sessions, logs and shared links. The service automatically expires old quota buckets.
