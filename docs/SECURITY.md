# Security and privacy

## Boundaries reviewed

- Better Auth owns password hashing, cookies, expiry, and authentication rate limiting. HTTPS is required except on loopback. State-changing routes require the configured origin and JSON.
- Sessions determine access to PostgreSQL data. Queries bind parameters, and foreign keys scope user data and cascade on deletion. The browser journal stays separate from accounts.
- The Node adapter uses the socket address locally and the client address supplied by Railway's HTTPS edge on Railway. It replaces the internal auth IP header before calling Better Auth. Use dedicated staging and production environments and confirm the edge address behavior in staging.
- The static application sends a self-only content security policy. API responses are marked private with `no-store`. Tutor output is schema-checked and rendered as text.
- AI inputs are treated as untrusted examples. The provider receives learner text and recent history only for the selected tutor operation, with bounded request size, completion tokens, timeout, and daily call counts. The provider has no tools or direct access to user records. Guest and demo exercises stay on-device.
- Battle scoring uses server time, membership, a server-selected prompt, and a uniqueness constraint. Room state and scores are visible to members. Daily cleanup expires rooms, sessions, and rate data.

The journal may include writing, retries, and conversation text. Account identity and session metadata are held by Better Auth. Guest clearing removes the local journal. Account deletion removes active account data. Copies in encrypted backups remain subject to the deployment’s retention policy.

## Phase 2 independent source review

| Priority | Baseline finding                                                                   | Phase 2 disposition                                                                                                                                                                                                                  |
| -------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| High     | Registration trusted a self-asserted email and offered no recovery.                | Mailbox ownership is established when the learner sets a password from an activation link. Existing unverified accounts use the same recovery flow. Reset links expire after 30 minutes, are single-use, and revoke active sessions. |
| High     | The deletion API could accept a fresh session alone.                               | Deletion now requires the account password on the server and matches the intended account.                                                                                                                                           |
| Medium   | A stale tab could mutate a battle under a different account.                       | Battle, sign-out, and deletion routes validate the intended account in addition to authenticating the cookie. A room view clears when authorization changes.                                                                         |
| Medium   | Future questions followed a fixed order once the opening word was known.           | New rooms persist an independently shuffled server-selected order.                                                                                                                                                                   |
| Medium   | The tutor accepted a browser-supplied correction as the basis for AI verification. | Feedback with a practice target now carries an integrity receipt scoped to the learner. The Worker validates it before spending provider quota on a retry.                                                                           |
| Medium   | Session startup returns the whole journal.                                         | Phase 3 moved journal reads to a paginated endpoint. The authenticated account and request account ID must match. Staging still needs profiling for full journal hydration.                                                          |

The local mail adapter runs only for an explicitly configured loopback HTTP origin. It stores one-use links in PostgreSQL for manual or automated tests and exposes no inbox route. Staging starts with account email disabled. When enabled, the API checks the recipient allowlist before registration, recovery, and delivery. Staging has its own origin, cookie prefix, PostgreSQL database, and secret. Hosted delivery uses a domain-scoped Resend key. AI verification receipts are tied to the current auth secret. Older unsigned feedback and feedback from before a secret rotation need a fresh assessment before AI verification.

## Before public release

Verify delivery, link handling, Railway edge headers, and HTTPS session behavior in staging. Set a privacy notice and provider retention agreement, exercise deletion and backup restoration, and measure authentication and large journals on the intended plan. Local PostgreSQL integration covers authentication, recovery, session revocation, secure cookies, user isolation, and battle scoring. Production infrastructure and live provider behavior still need an environment-specific review.
