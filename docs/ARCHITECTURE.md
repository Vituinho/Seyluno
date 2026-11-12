# Architecture

The repository is a single TypeScript project. Vite builds React, self-hosted fonts, and the static course. The browser routes use fragments so deep links and the PWA can load from one shell. The production build generates a versioned service worker for static assets only. Lessons, GuessWord, tutor, accounts, and progress load in route chunks. The production worker caches those chunks for offline practice after the initial visit.

## Boundaries

- `src/domain` defines content, game rules, journal events, spacing, and tutor contracts. These modules are independent of React.
- `src/pages` owns activity UI. It writes learning events to the journal. Progress, recommendations, and review are derived from those events.
- `server` provides Hono routes, Better Auth, PostgreSQL persistence, private battles, and the AI adapter. The official Hono Node adapter serves the API and Vite assets from one origin. Railway terminates HTTPS.
- `migrations/postgres` defines the live schema. The migration command applies files in order under an advisory lock and checks applied checksums. The separate cleanup command expires old records and exits for Railway Cron.

## Persistence

Guest data is stored under a versioned browser key. Signed-in activity lives in PostgreSQL and is kept in memory while the session is open. Guest import is explicit, so changing accounts never imports another learner’s browser journal automatically. Unsynced account activity can be retried during the session and downloaded from Settings. Browsers can discard unsynced changes if a tab closes before they reach PostgreSQL.

Each learning event has a UUID. PostgreSQL inserts are idempotent per learner and commit with preferences in one transaction. A row lock serializes overlapping writes for that learner. Preference fields use last-write-wins independently. A constraint caps the journal at 12,000 events per account. A separate authenticated endpoint reads preferences and one page of events in a repeatable-read snapshot. The composite index on learner, timestamp, and UUID supports keyset reads. Each page carries at most 128 events and 128 KiB of event payloads. A concurrent event insert invalidates the cursor and the client restarts once. The browser reconstructs the full history before enabling account practice and progress.

The API receives the authenticated identity from the session cookie. A second account identifier on journal and tutor requests prevents a tab from accidentally sending material after the browser signs in as a different account. PostgreSQL serializes concurrent room creation for a host and enforces one attempt per player and round. The server computes scores. Tutor reservations and the environment-wide daily budget update in the same database statement, including under concurrent requests.
