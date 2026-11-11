# Security and privacy

## Boundaries reviewed

- Better Auth owns password hashing, cookies, expiry, and authentication rate limiting. HTTPS is required except on loopback. State-changing routes require the configured origin and JSON.
- Sessions determine access to D1 data. Queries bind parameters, and foreign keys scope user data and cascade on deletion. The browser journal stays separate from accounts.
- The static application sends a self-only content security policy. API responses are marked private with `no-store`. Tutor output is schema-checked and rendered as text.
- AI inputs are treated as untrusted examples. The provider receives learner text and recent history only for the selected tutor operation, with bounded request size, completion tokens, timeout, and daily call counts. The provider has no tools or direct access to user records. Guest and demo exercises stay on-device.
- Battle scoring uses server time, membership, a server-selected prompt, and a uniqueness constraint. Room state and scores are visible to members. Daily cleanup expires rooms, sessions, and rate data.

The journal may include writing, retries, and conversation text. Account identity and session metadata are held by Better Auth. Guest clearing removes the local journal. Account deletion removes active account data. Copies in encrypted backups remain subject to the deployment’s retention policy.

## Before public release

Verify email ownership, add a tested password recovery path, choose a privacy notice and provider retention agreement, and exercise deletion and backup restoration in staging. Account email is presently self-asserted. Measure Worker CPU for authentication and large journals on the intended plan. Complete an independent security review in an isolated test environment. Current verification covers source-level trust boundaries, local account and room integration, and npm advisories. It does not establish regulatory compliance or a comprehensive penetration test.
