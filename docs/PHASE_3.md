# Phase 3 validation

## Local learner trials

The default local D1 store has migrations `0001` through `0004`. `npm run db:check` returned `quick_check = ok` and zero foreign-key violations. The default store contained zero accounts, journal events, and outbox messages. The Worker on `127.0.0.1:8787` returned an anonymous session with accounts enabled and AI disabled. The five bundled lessons and 26 vocabulary entries cover A1 through C1. [Local setup and outbox instructions](../README.md)

The Worker suite uses fresh D1 stores, synthetic accounts, and a loopback outbox. It covers registration, mailbox activation, sign-in and sign-out, single-use recovery links, revocation of existing sessions, deletion, account isolation, and persistence of completed lessons and GuessWord scores. It also opens a new guest lesson offline using the production service worker.

## Test reconciliation

| Revision            | Unit | Playwright browser | Playwright Worker | Total |
| ------------------- | ---: | -----------------: | ----------------: | ----: |
| Phase 1 (`1c5b991`) |   11 |                 12 |                 6 |    29 |
| Phase 2 (`38f3f32`) |   14 |                 20 |                 9 |    43 |
| Phase 3             |   24 |                 22 |                10 |    56 |

All 56 Phase 3 cases passed. Browser cases run on desktop and mobile Chromium. The Worker count includes the opt-in axe audit of 16 screens at both viewports. Comparing Phase 1 and Phase 2 showed zero removed named tests. Phase 3 adds course validation, staging recipient controls, AI transport and quota fixtures, browser journal recovery, and a near-capacity journal regression. TypeScript, ESLint, Prettier, the production build, and both Wrangler dry runs passed. The npm advisory check returned zero vulnerabilities. [Reproduction commands](DEPLOYMENT.md#1-completed-locally)

## Journal performance

An isolated D1 fixture stored 2,600,104 bytes of event payloads at 11,999 events. Its session response was 167 bytes and its first journal page was 127,807 bytes. A backdated insert brought the journal to 12,000 events, invalidated the old cursor, and appeared on the first page of a fresh read. The browser still downloads and reconstructs the full history when opening an account journal, so staging needs end-to-end timing and CPU and D1 measurements for large accounts.

## Staging boundary

The staging template uses a separate Worker, D1 database, custom HTTPS hostname, and session configuration. Mail starts disabled. The test mail adapter and AI transport fixtures ran locally. Hosted mail, live AI, HTTPS cookies, Access policy, CPU limits, D1 read volume, and backup restoration require an authorized staging deployment. The [Cloudflare staging checklist](DEPLOYMENT.md) records the account setup, manual secrets, deployment commands, expected results, and rollback procedure.
