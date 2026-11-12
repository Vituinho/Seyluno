# Cloudflare release preparation

The repository contains a Workers static-assets configuration, D1 migrations, and local test tooling. The database ID in `wrangler.jsonc` is a local placeholder. `workers_dev` is disabled so a real release can explicitly select its host.

## Configure a staging environment when authorized

1. Create a dedicated D1 database, then put its ID and binding in a staging configuration. Keep the `DB` binding name.
2. Set `SEYLUNO_ORIGIN` to the exact HTTPS origin, with no trailing slash. Store a random `BETTER_AUTH_SECRET` as a Worker secret. Generate a different value per environment.
3. Build with `npm ci` and `npm run build`. Apply migrations to the staging D1 database before enabling its routes.
4. Run a local Wrangler dry run to verify packaging. Once publishing is authorized, deploy the staging Worker and verify real HTTPS cookies, data isolation, recovery, and CPU budget.
5. For an approved provider, configure `TUTOR_ENDPOINT`, `TUTOR_MODEL`, and the Worker secret `TUTOR_API_KEY`. The adapter expects an HTTPS Chat Completions-compatible endpoint with strict JSON Schema output and a completion-token cap. Verify its retention settings and test feedback, retries, conversations, failures, and billing in staging.

For accounts, onboard an approved sender domain. Set `SEYLUNO_MAIL_FROM` and add a `send_email` entry named `ACCOUNT_EMAIL` to the staging Worker. Restrict the binding to that sender. Start with approved test recipients. Cloudflare lists arbitrary-recipient sending as a Workers Paid capability. Keep the loopback outbox for local development. [Send bindings](https://developers.cloudflare.com/email-service/configuration/send-bindings/) · [Email pricing](https://developers.cloudflare.com/email-service/platform/pricing/)

To test the AI adapter locally, set `TUTOR_ENDPOINT=https://provider.example/v1/chat/completions`, `TUTOR_MODEL`, and `TUTOR_API_KEY` in the ignored `.dev.vars` file using your actual provider values. Restart the Worker, activate a local account, sign in, and choose AI feedback in the tutor. Use a continuing-state example to request a correction, then submit a different sentence using the target structure. Check that the result survives a reload and that the conversation route can keep context. In staging, set the API key as a Worker secret. The current implementation was tested with mock contracts and UI fixtures.

The package can be checked locally without a Cloudflare account.

```sh
npx wrangler deploy --dry-run --outdir .wrangler/dry-run
```

With an authorized staging account and a reviewed `wrangler.staging.jsonc`, run the migration before publishing the Worker.

```sh
npx wrangler d1 migrations apply DB --config wrangler.staging.jsonc --remote
npx wrangler deploy --config wrangler.staging.jsonc
```

## Costs and operations

Workers Free currently allows 100,000 Worker requests per day and 10 ms of CPU per HTTP request. D1 Free includes 5 million row reads and 100,000 row writes per day and 5 GB across databases. Requests for static assets bypass the Worker. Better Auth’s default password hashing and large journal reads need runtime profiling against the chosen plan. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [Static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)

Each AI call reserves quota in D1 before contacting the provider. Current limits are 10 requests per account per UTC day and 200 across the project per UTC day. A retry reserves its own call. Each call caps completion at 650 tokens and sends at most 8 KiB of learner data plus the system prompt. Monitor provider billing alongside the reservation count. Battle polling and journal reads drive D1 read volume. Event inserts, indexes, auth, and quota accounting drive writes.

Monitor request latency, CPU-limit failures, D1 rows and storage, and provider errors. Use D1 Time Travel to plan restore points and keep protected exports for migrations as appropriate. Rehearse recovery against a staging database and verify account deletion handling across backups. [D1 Time Travel and backups](https://developers.cloudflare.com/d1/reference/time-travel/)

## Local performance baseline

The November 11, 2026 production build emitted approximately 96 kB of initial JavaScript and 5 kB of CSS after gzip. A desktop Chromium run against the local Worker measured a 53 ms landing load, 0.0037 cumulative layout shift, and 82 ms from the Playwright onboarding click to the visible heading. The authenticated session read took 77 ms and a single-event journal write took 89 ms. These loopback samples include the local client and Worker overhead. Measure representative workloads and D1 query costs in staging before setting production targets.
