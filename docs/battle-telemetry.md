# Anonymous battle results for the web builds

The demo and full web game send one event for each completed live battle. Retries
are separate battles. Replays and abandoned attempts do not count. The desktop
shell and native mobile wrappers do not start the sender. These self-reported
events are for balance analysis only. The invite and score service still verifies
its own inputs and never reads telemetry.

## Setup

1. Apply `supabase/migrations/20261215000100_battle_events.sql` after the two
   Skyhold migrations as the migration owner. The Vercel function uses the
   existing `SKYHOLD_DATABASE_URL` for the dedicated server login with
   `skyhold_service` membership. This role can only insert on the new table.
2. Grant `skyhold_analyst` to a separate reporting login. It can read just the
   columns needed for the four reports. It cannot read battle or session IDs,
   the tower list or invitation data. Set `SKYHOLD_ANALYTICS_URL` only in the
   local admin environment. Both clients require a trusted TLS connection.
3. Run `npm run telemetry:report` for all revisions or
   `npm run telemetry:report -- skyhold-demo-4` to select the current rules.
   No public reporting endpoint is exposed.

Results are grouped by edition, revision and mode. Loss rate uses all completed
battles in each island group. Loss wave percentages use only losses. Leak leaders
sum individual enemies in all completed battles and include ties and a first-leak
count. The device comparison reports sample sizes and loss rates for each device
class. Small samples, retries, offline losses and fabricated events can skew rates.

## Data collected

`POST /api/telemetry` accepts a JSON object with an `events` array of 1–8 records.
The server checks a fixed field set, the current rules, island, plot bounds, tower
types, tiers, enemy names and numeric limits. No free-form user text is accepted.

- `id` deduplicates retries. `session` is a random tab session UUID stored in
  sessionStorage with in-memory fallback. No persistent player ID is generated.
- `island`, `edition` (demo or full), `mode` (normal, easy, hard, daily,
  challenge, endless, voyage or rescue), `revision`, `outcome`, `wave` (one-based)
  and `lives` at battle end.
- `towers` contains up to 128 builds in placement order. Each records type, highest
  tier reached (4 for a specialization) and zero-based plot. A sale preserves the
  original build. Rebuilding starts a new entry. Inherited rescue towers are excluded.
- `firstLeak` is null on a clean run. `leaks` gives anonymous counts by enemy type
  so a common leak can be distinguished from the first one.
- `seconds` counts active, visible gameplay including planning, excluding paused
  time and without multiplying by game speed. `device` is mobile for a coarse
  primary pointer, otherwise desktop. A tablet or hybrid can be misclassified.
- PostgreSQL adds the UTC receipt day. Offline uploads can arrive on a later day.

The browser omits credentials and referrer. The telemetry handler ignores cookies
and network addresses and does not log payloads. The existing signed challenge
API remains separate. Traffic limits use a global counter and short-lived session
counters in `skyhold.quota`. The application stores no telemetry IP or IP hash.
Hosting, proxy and infrastructure access logs are controlled separately. Check
those settings before making an end-to-end retention promise.

## Delivery and verification

The client queues after the final frame, uses IndexedDB and retries on page load,
reconnect and backgrounding. Normal retries back off from one second to five
minutes. If IndexedDB is blocked, in-memory retry lasts for the page. The outbox
keeps up to 100 pending battles for seven days. Only a 204 acknowledges a batch.
A malformed or unsupported batch is split and permanently rejected records are
discarded individually. A missing database yields 503 and leaves the queue intact.
Events collected under an unsupported rules version are rejected.

Run `npm run test:telemetry-browser` with Playwright Chromium for real demo and
full web battles and retry tests. `npm run test:postgres` is restricted to a fresh
local `skyhold_test` PostgreSQL database on loopback. It applies the migrations,
exercises both service and reporting permissions, verifies duplicate submissions
and checks all four queries. `npm run ci` includes the unit tests.
