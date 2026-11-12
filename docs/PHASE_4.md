# Phase 4 validation

The Node.js 24.20.0 build ran against a dedicated PostgreSQL 18.6 container on loopback. Both migrations applied successfully and a second run found no pending work. The default app answered `/healthz`, served the site and service worker from the same origin, and returned an anonymous session with local accounts enabled. The cleanup entry point reported zero expired records and exited. D1 files and historical Cloudflare configuration were preserved. [Local setup](../README.md) · [Railway runbook](DEPLOYMENT.md)

Railpack 0.43.0 generated the build plan and Docker BuildKit produced the Linux image locally. The image served the site, service worker, and session API against PostgreSQL. Its migration and cleanup commands exited successfully, and the Node process handled SIGTERM and exited with code 0. Hosted Railway behavior and live provider delivery remain staging checks.

| Suite                   | Phase 3 | Phase 4 |
| ----------------------- | ------: | ------: |
| Unit and contract       |      24 |      24 |
| Desktop/mobile Chromium |      22 |      22 |
| Worker or Node API      |      10 |      15 |
| Total                   |      56 |      61 |

All 61 Phase 4 cases passed. The 10 former Worker scenarios now run against Node and PostgreSQL. The two database quota cases moved from SQLite to concurrent PostgreSQL tests. A transport test still verifies that a denied reservation stops the provider call. New coverage includes the Resend transport, HTTPS cookie attributes and staging recipient restrictions, trusted client IP handling, and cleanup. The Chromium axe audit passed on 16 screens at each viewport. TypeScript, ESLint, Prettier, the production build, and the npm advisory check passed.

The 11,999-event journal fixture contained 2,600,104 bytes of stored payloads. Its session response was 167 bytes and its first page was 127,807 bytes. PostgreSQL used `learning_event_order` for the keyset query and returned 129 candidate rows. The API invalidated an old cursor after a backdated write and rolled back a preferences change when the journal reached its 12,000-event cap. Full-history hydration latency still needs a staging measurement.

Recovery tests verified that setting a new password revoked a session on another device and consumed the one-use link. Account deletion removed the account and its journal. GuessWord tests verified that simultaneous room creation reused one room and that simultaneous answers accepted one score per player and round.
