# Architecture

The repository is a single TypeScript project. Vite builds React, self-hosted fonts, and the static course. The browser routes use fragments so deep links and the PWA can load from one shell. The production build generates a versioned service worker for static assets only. Lessons, GuessWord, tutor, accounts, and progress load in route chunks. The production worker caches those chunks for offline practice after the initial visit.

## Boundaries

- `src/domain` defines content, game rules, journal events, spacing, and tutor contracts. These modules are independent of React.
- `src/pages` owns activity UI. It writes learning events to the journal. Progress, recommendations, and review are derived from those events.
- `worker` provides Hono routes, Better Auth, D1 persistence, private battles, and the AI adapter. Migrations live in `migrations`.

## Persistence

Guest data is stored under a versioned browser key. Signed-in activity lives in D1 and is kept in memory while the session is open. Guest import is explicit, so changing accounts never imports another learner’s browser journal automatically. Unsynced account activity can be retried during the session and downloaded from Settings. Browsers can discard unsynced changes if a tab closes before they reach D1.

Each learning event has a UUID. D1 inserts are idempotent per user and commit with preference changes in a batch. Preference fields use last-write-wins independently. A database constraint caps journal growth at 12,000 events per account. The session endpoint returns identity and capabilities. The browser loads journal preferences and events through a separate authenticated endpoint. It follows a cursor ordered by event timestamp and ID, with at most 128 events and a 128 KiB event budget per response. An event added during pagination invalidates the cursor, and the client restarts once. The browser still reconstructs the full journal in memory before it enables account practice and progress.

The Worker receives the authenticated identity from the session cookie. A second account identifier on journal and tutor requests prevents a tab from accidentally sending material after the browser signs in as a different account. Competitive attempts use a separate table and are scored by the Worker. Self-reported solo progress is suitable for private practice.
