# Cloudflare staging checklist

The local configuration is `wrangler.jsonc`. Start staging from `wrangler.staging.example.json`, which uses the separate Worker and D1 name `seyluno-staging`. The staging template disables public preview URLs and email and leaves the AI provider unconfigured.

## 1. Completed locally

```sh
npm run db:local
npm run db:check
npm run check
npm run format:check
npm run build
npm run test:e2e
npm audit
npx wrangler deploy --dry-run --outdir .wrangler/phase3-local-dry-run
npm run staging:dry-run -- --template
```

Run the Worker suite with the accessibility audit enabled. On PowerShell, use the following commands after installing Playwright Chromium or setting `SEYLUNO_BROWSER_CHANNEL=chrome` for an installed Chrome.

```powershell
$env:SEYLUNO_SCREENSHOT_DIR = '.wrangler/phase3-a11y'
$env:SEYLUNO_SCREENSHOT_A11Y = '1'
npm run test:worker -- --workers=1
```

The local database should report four migrations, `quick_check = ok`, and zero foreign-key violations. Browser and Worker tests use fixture accounts and a separate local outbox. The audit should pass on 16 screens in both desktop and mobile Chromium. The staging dry run should print `seyluno-staging` as the bound D1 database and end with `--dry-run: exiting now.` See the [local outbox instructions](../README.md) for activating an existing test account.

## 2. Requires your Cloudflare account

After authorization, copy the template and set `account_id` to the intended Cloudflare account. Replace the placeholder hostname in both `routes[0].pattern` and `SEYLUNO_ORIGIN`. Use a dedicated hostname such as `staging.yourdomain.example` with the exact HTTPS origin and no trailing slash. Create a Cloudflare Access self-hosted application on that exact hostname and allow only approved testers before exposing the route. [Cloudflare Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)

```powershell
if (-not (Test-Path -LiteralPath wrangler.staging.json)) {
  Copy-Item -LiteralPath wrangler.staging.example.json -Destination wrangler.staging.json
}
```

```sh
npx wrangler whoami
npx wrangler d1 create seyluno-staging --config wrangler.staging.json --update-config=false
```

Compare the account and database UUID returned by Wrangler with the dashboard. Paste only the staging UUID into `d1_databases[0].database_id`. Leave production exports and accounts outside staging. The checked-in template is accepted only for a dry run. The following commands should validate the file and confirm that the new D1 database resolves under the intended account.

```sh
npm run staging:check
npx wrangler d1 info seyluno-staging --config wrangler.staging.json
npm run staging:dry-run
```

## 3. Requires manual secrets or provider setup

- For the first guest smoke test, keep `SEYLUNO_MAIL_MODE=disabled` and the AI settings absent. After the staging Worker exists and secret changes are authorized, set a fresh `BETTER_AUTH_SECRET` through the interactive command below. The staging Worker uses a separate cookie prefix and its own D1 sessions.
- For authorized mail tests, set `SEYLUNO_MAIL_MODE=staging`, `SEYLUNO_MAIL_FROM` to an approved sender, and `SEYLUNO_TEST_EMAILS` to comma-separated approved test addresses. Add a `send_email` binding named `ACCOUNT_EMAIL` with `allowed_destination_addresses` listing the same addresses. Verify those destinations in Cloudflare. The Worker applies the same allowlist to activation and recovery. Arbitrary-recipient delivery requires a Workers Paid plan. [Send bindings](https://developers.cloudflare.com/email-service/configuration/send-bindings/) · [Email pricing](https://developers.cloudflare.com/email-service/platform/pricing/)
- For authorized AI tests, set `TUTOR_ENDPOINT` to the provider’s HTTPS Chat Completions endpoint and `TUTOR_MODEL` to a model that accepts strict JSON Schema and `max_completion_tokens`. Use a separate staging provider key. Store it as a Worker secret. With no live key, the local tests exercise transport, validation, failures, and quota with fixtures.

In `wrangler.staging.json`, the top-level mail binding should have this shape. Replace the example address and put the same address in `vars.SEYLUNO_TEST_EMAILS`.

```json
{
  "send_email": [{ "name": "ACCOUNT_EMAIL", "allowed_destination_addresses": ["tester@example.test"] }]
}
```

```sh
npx wrangler secret put BETTER_AUTH_SECRET --config wrangler.staging.json
npx wrangler secret put TUTOR_API_KEY --config wrangler.staging.json
```

Secret commands can update the active Worker. Run them only in the authorized staging release window. For a local live test after approval, put those three AI settings in ignored `.dev.vars`, restart the local Worker, sign in with a local test account, and turn off the sample coach. Submit a continuing-state example, then submit a different sentence using the corrected structure. A live provider response and actual delivery remain staging checks.

## 4. Requires an authorized staging deployment

Recheck the target before any write. Record the current D1 Time Travel bookmark and, for an existing staging Worker, the active version. Skip `versions list` during first-time setup. Apply the reviewed migrations to the dedicated database, then package and deploy the staging Worker.

```sh
npm run build
npm run staging:check
npx wrangler versions list --config wrangler.staging.json
npx wrangler d1 time-travel info seyluno-staging --config wrangler.staging.json
npx wrangler d1 migrations list DB --config wrangler.staging.json --remote
npx wrangler d1 migrations apply DB --config wrangler.staging.json --remote
npx wrangler d1 migrations list DB --config wrangler.staging.json --remote
npm run staging:dry-run
npx wrangler deploy --config wrangler.staging.json
```

After the migration, expect no pending entries. Verify that an unauthenticated browser cannot reach the app or API through Access. For an approved tester on the initial guest deployment, `GET /api/session` should return `{"enabled":false,"ai":false,"user":null}`. Exercise guest and offline lessons, then activation, recovery, session revocation, deletion, journal sync, and battles when accounts are enabled. Confirm host-only secure session cookies, rejection of unapproved recipients, and staging-only data in the dashboard. With an authorized AI key, verify writing, retries, and conversations against real responses and confirm usage limits.

**Rollback.** Roll back code and assets to a previously verified staging version with `npx wrangler rollback <VERSION_ID> --config wrangler.staging.json`. If no previous version exists, restrict access to the staging hostname while investigating. Reload open app tabs after rollback because journal reads changed in Phase 3. This phase adds no schema migration. Worker rollback leaves D1 data as-is. If an earlier staging migration requires data restoration, pause writes and confirm the exact staging UUID and bookmark before using `npx wrangler d1 time-travel restore seyluno-staging --config wrangler.staging.json --bookmark <BOOKMARK>`. That operation replaces the database in place. Keep mail disabled during any rollback to code without the staging recipient guard. [Worker rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)

## 5. Production blockers

Verify hosted mail delivery, live AI output and retention, secure sessions, privacy and restore procedures, and manual accessibility on target browsers. Measure CPU and D1 costs for authentication and near-capacity journal hydration on the intended plan. The session response is now small and journal pages are bounded. A large account still transfers its full history when its journal is opened.

## Costs and operations

Workers Free currently allows 100,000 Worker requests per day and 10 ms of CPU per HTTP request. D1 Free includes 5 million row reads and 100,000 row writes per day and 5 GB across databases. Requests for static assets bypass the Worker. Better Auth’s default password hashing and large journal reads need runtime profiling against the chosen plan. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [Static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)

Each AI call reserves quota in D1 before contacting the provider. Current limits are 10 requests per account per UTC day and 200 across the project per UTC day. A retry reserves its own call. Each call caps completion at 650 tokens and sends at most 8 KiB of learner data plus the system prompt. Monitor provider billing alongside the reservation count. Battle polling and journal reads drive D1 read volume. Event inserts, indexes, auth, and quota accounting drive writes.

Monitor request latency, CPU-limit failures, D1 rows and storage, and provider errors. Use D1 Time Travel to plan restore points and keep protected exports for migrations as appropriate. Rehearse recovery against a staging database and verify account deletion handling across backups. [D1 Time Travel and backups](https://developers.cloudflare.com/d1/reference/time-travel/)

## Local performance baseline

The November 11, 2026 production build emitted approximately 96 kB of initial JavaScript and 5 kB of CSS after gzip. A desktop Chromium run against the local Worker measured a 53 ms landing load, 0.0037 cumulative layout shift, and 82 ms from the Playwright onboarding click to the visible heading. The authenticated session read took 77 ms and a single-event journal write took 89 ms. These loopback samples include the local client and Worker overhead. Measure representative workloads and D1 query costs in staging before setting production targets.
