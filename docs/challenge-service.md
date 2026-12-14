# Challenge service

The full game still builds with `npm run build`. The demo uses `npm run build:demo` and produces `dist-demo`. The preview for `feat/deterministic-sim` alone publishes that variant in `dist`. The Vercel build runs `npm run build:api` before packaging the Node function. Its generated ESM lives outside the static directory.

## Storage

The server requires a dedicated PostgreSQL login with membership in `skyhold_service`, a TLS-verified connection in `SKYHOLD_DATABASE_URL` and a random private `SKYHOLD_SECRET` of at least 32 bytes. Keep both variables server-only. Apply both migrations in `supabase/migrations` in timestamp order. The first creates a private schema with RLS and a no-login role. The second adds immutable nicknames for shared links. Missing credentials leave the API at 503. Build the demo again after adding preview variables.

Test only inside a disposable network namespace with a fresh PostgreSQL 16 database named `skyhold_test` on loopback, accessible to the local postgres bootstrap role. Run `npm run test:postgres`. The fixture installs the migrations once and switches to the restricted role. Destroy the disposable database after the run. Never expose the local test instance on a public port.

## Browser acceptance

Run `npm run test:rescue` inside the same isolated environment with Playwright Chromium. This builds a connected test demo, opens the regular game UI, copies a verified link to a second browser context, plays from the handoff and waits for the original page to refresh its counts. The test exposes no debug commands to the game.

`/play/<code>` serves HTML with live verified counts. `/og/<code>.jpg` renders a 1200 × 630 JPEG from the server snapshot, including the actual wave, remaining lives, gold, towers and active enemies. The camera keeps the gate in view and maximizes the number of fully visible attackers, favoring closer enemies on ties. The incoming badge counts only active, living enemies outside the main frame at handoff. It disappears when all attackers fit. A second view shows the full island if a tower or every enemy is outside the close-up. Towers use the type, tier and location of the snapshot. Empty defenses and quiet waves stay empty. Lives turn red at five or fewer. The sharer's chosen nickname and game locale determine the card and invite copy. Desktop and mobile can share a prefilled WhatsApp link or copy the URL. Native sharing is available when supported.

The raw invitation and staging HTML use the sharer’s language. The Open Graph description uses the first-person challenge with an optional signature. `og:image` and `twitter:image` use the same absolute URL. `build:api` derives the `v` parameter from the renderer and artwork, so existing links point at the new image when a crawler fetches the page again.

`npm run test:og` checks all ten islands in both languages. The renderer targets less than 250,000 bytes. CI checks that each image fits the 300,000 byte ceiling, has the correct dimensions and decodes as JPEG. The live page shows totals starting at ten verified completions. Under ten, a challenge with no wins asks the visitor to be the first. After a win the prompt changes to a repeat challenge. The demo uses a local seed and disables sharing when built without service credentials. A rescue never falls back to a fresh game.

## Staging

The project keeps its normal deployment protection. Only `skyhold-isles-rescue-stage.vercel.app` has an alias protection override. Point this alias at the selected feature preview after a new build. The preview-only paths `/sample/tr/` and `/sample/en/` serve public metadata and JPEGs from a deterministic, verified two-tower defeat. Their buttons open the demo. They have no player data, live scores or database dependency. Use the public staging host for real invitations too, because the client shares its current origin.

## Contract

Use `/api/challenge?op=start` with a JSON POST containing exactly one demo island ID under `island` or one rescue `code`. The optional `displayName` (20 public characters) and `locale` (`tr` or `en`) describe the player starting this attempt. The confirmed loss screen offers an optional public name, remembered on this device. A blank nickname uses Kaptan in both languages. The server returns the attempt ID, revision, island, seed and optional full snapshot. Keep the signed HttpOnly player cookie for the entire battle.

For a changed name, POST `code` (the original score receipt's rescue code) and `displayName` to `/api/challenge?op=share` with the creator's cookie. The response contains a stable code, locale and display name. Sharing the unchanged name reuses the original code. Each distinct name gets an immutable link so crawlers cannot reuse an older name. All variants share one snapshot and one set of verified counts. The UI saves only after confirmation, and prepares the final link before native share, copy or WhatsApp is enabled.

Send a JSON POST to `/api/challenge?op=score&attempt=<uuid>` with only `revision`, `inputs` and `stateHash`. The server replays canonical actions under the stored setup, with a limit of 2,000 commands, 256 KiB and 40 minutes of simulated play. A win earns 100,000 per star, 1,000 per life and up to 999 remaining gold. A loss earns zero. Exact retries return the original receipt. Conflicting retries return 409. Bump the revision whenever simulation rules change.

On a confirmed defeat the server captures states 15, 20, 25 and 30 seconds before defeat in a single replay. It never rewinds past the start of this player's attempt. For each candidate, starting with 15 seconds, the solver tries two deterministic strategies, each bounded by 36,000 fixed steps and the normal submission limits. The normal verifier replays a winning continuation and checks its final hash. The server keeps the first proven starting point, recording the selected tick in `skyhold.scores.rescue_tick` and offset in `skyhold.invites.seconds`. A failed search yields a valid score with no code. It does not prove that every possible strategy loses. A further defeat on a shared island can earn its own code and keeps the original attempt in the parent counts. GET `/api/challenge?op=invite&code=<code>` counts only verified completed rescues, excluding page views and abandoned attempts. No raw IP addresses or player cookies are stored.

Fixed one-minute windows use atomic PostgreSQL counters keyed by HMAC of the Vercel ingress IP and signed anonymous player ID. Limits include invalid attempts. Clearing the cookie starts a new anonymous identity and leaves the IP limit in force.

| Operation | IP | Player |
| --- | ---: | ---: |
| Start | 30 | 12 |
| Score | 20 | 6 |
| Named link | 40 | 15 |
| Invite lookup | 120 | 60 |
| Landing | 120 | 60 |
| OG image | 60 | 20 |
| Unknown route | 20 | 10 |

Before a public rollout, choose retention periods for abandoned sessions, logs and shared links. The service automatically expires old quota buckets.
