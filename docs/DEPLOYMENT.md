# Railway deployment runbook

## Service layout

Use the dedicated **Seyluno** project. Create an empty `staging` environment. It has its own PostgreSQL 18 service named `Postgres`, web service named `seyluno-web`, volumes, credentials, and HTTPS hostname. Add `seyluno-cron` when you are ready to schedule cleanup. Create fresh production services and secrets after staging approval. Keep PostgreSQL private in both environments. [Railway environments](https://docs.railway.com/environments) · [Private PostgreSQL](https://docs.railway.com/databases/postgresql)

Railpack pins Node.js 24.20.0 and runs `npm run build`. The result contains the Vite assets in `dist/`, the Node entry points in `dist-server/`, and the SQL migrations in `migrations/postgres/`. Railway terminates HTTPS. Hono serves the app and API on one origin and binds to `0.0.0.0:$PORT`.

To reproduce the packaging check from a Linux shell with Railpack 0.43.0 and Docker BuildKit installed, generate the plan and load the result into the local Docker engine.

```sh
mkdir -p .railpack-local
railpack prepare . --plan-out .railpack-local/railpack-plan.json --error-missing-start
docker buildx build --load --tag seyluno:local-railpack \
  --build-arg BUILDKIT_SYNTAX=ghcr.io/railwayapp/railpack-frontend:v0.43.0 \
  -f .railpack-local/railpack-plan.json .
```

[Railpack CLI](https://railpack.com/reference/cli) · [Building from a plan](https://railpack.com/guides/running-railpack-in-production/)

## Web variables

| Variable                              | Staging value                                                                     |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| `DATABASE_URL`                        | `${{Postgres.DATABASE_URL}}` from staging, using its `.railway.internal` hostname |
| `SEYLUNO_ENV`                         | `staging`, matching the Railway environment name                                  |
| `SEYLUNO_ORIGIN`                      | Exact generated or custom HTTPS staging origin without a trailing slash           |
| `BETTER_AUTH_SECRET`                  | Fresh 32-byte random value encoded as hex, stored as a sealed variable            |
| `SEYLUNO_MAIL_MODE`                   | `disabled` initially. Change to `staging` for approved tester delivery            |
| `SEYLUNO_MAIL_FROM`                   | Verified Resend sender address when mail is enabled                               |
| `SEYLUNO_TEST_EMAILS`                 | Comma-separated allowlist of up to 20 approved test addresses                     |
| `RESEND_API_KEY`                      | Optional sealed sending key scoped to the staging sender domain                   |
| `TUTOR_ENDPOINT`                      | Optional HTTPS Chat Completions endpoint                                          |
| `TUTOR_MODEL`                         | Optional model supporting strict JSON Schema and `max_completion_tokens`          |
| `TUTOR_API_KEY`                       | Optional sealed staging provider key                                              |
| `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` | `30`                                                                              |

Generate the auth secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. The local test suite uses `SEYLUNO_TEST_DATABASE_URL`, which belongs only in the local environment. Railway supplies `PORT`. The cron service needs only `DATABASE_URL` and `SEYLUNO_ENV`. [Variables](https://docs.railway.com/variables) · [Deployment draining](https://docs.railway.com/deployments/deployment-teardown) · [Resend email API](https://resend.com/docs/api-reference/emails/send-email)

Production uses `SEYLUNO_ENV=production`, a different origin and PostgreSQL reference, a new auth secret, and separate optional provider keys. Production email uses `SEYLUNO_MAIL_MODE=provider` once live account delivery is approved.

## Authorized staging setup

1. Open the **Seyluno** project in Railway or create it if needed. Create an empty `staging` environment and add the PostgreSQL service with a persistent volume. Confirm its private reference before wiring the application. Keep the database TCP proxy disabled.
2. Add `seyluno-web` using the reviewed revision after the owner authorizes its upload or push. Select Railpack and leave the repository root as the build root. Set the web variables above and configure the HTTPS hostname. For invited-only trials, put the hostname behind the approved access layer and verify access on both page and API routes before sharing it.
3. Set the **Pre-deploy Command** to `node dist-server/migrate.js`. It uses Railway's private network and exits nonzero if a migration fails. Set the start command to `node dist-server/start.js` or use the same default from `railpack.json`. Configure the health check as `/healthz` with a 120-second timeout. Expect `200 {"status":"ok"}` after the app connects to the migrated database.
4. Deploy staging after explicit authorization. With mail and AI unconfigured, expect `GET /api/session` to return `{"enabled":false,"ai":false,"user":null}`. Test the site, assets, and offline lessons. For account trials, enable approved mail, then verify activation, recovery, session revocation, deletion, progress persistence, and multiplayer scoring. Confirm HTTPS cookies are host-only, Secure, and HttpOnly. Verify the Railway edge supplies the actual client IP used for auth rate limits. Exercise live AI only after its credentials and usage are approved.
5. Optionally create `seyluno-cron` from the same revision. Set its start command to `node dist-server/cleanup-job.js`, its cron schedule to `17 3 * * *` UTC, and its restart policy to Never. Leave its health check and public domain unset. Deploy it after the web migration. Expect a short run that prints deletion counts and exits. The job takes a database lock to avoid concurrent cleanup. [Pre-deploy commands](https://docs.railway.com/deployments/pre-deploy-command) · [Health checks](https://docs.railway.com/deployments/healthchecks) · [Cron jobs](https://docs.railway.com/cron-jobs)

For an explicitly authorized upload from a local checkout, link only the Seyluno project and confirm the target before uploading.

```sh
railway link --project <SEYLUNO_PROJECT_ID> --environment staging --service seyluno-web
railway status
railway up --environment staging --service seyluno-web
```

[Link a project](https://docs.railway.com/cli/link) · [Upload and deploy](https://docs.railway.com/cli/up)

## Database migration and rollback

Run `npm run build` followed by `npm run db:migrate` locally. It applies PostgreSQL migration files atomically under an advisory lock and verifies their checksums on subsequent runs. In Railway the pre-deploy command does the same work. Keep schema changes compatible with the previous app version through the rollback window.

Before changing a nonempty database, take a Railway volume backup and rehearse a logical restore on an isolated PostgreSQL instance. Run the following from an authorized host with private database access, using PostgreSQL client tools compatible with the server.

```sh
pg_dump --format=custom --no-owner --no-privileges --file seyluno.dump "$DATABASE_URL"
pg_restore --list seyluno.dump
pg_restore --exit-on-error --no-owner --no-privileges --dbname "$RESTORE_DATABASE_URL" seyluno.dump
```

Use a fresh restore target. Compare table counts, journal counts per learner, and representative account and game flows. Restrict access to backups, which contain credential hashes, session records, and learner text. A Railway deployment rollback restores the selected image and its variables. Recheck its database reference and compatibility with the current schema before confirming. A Railway volume restore remounts the service to a restored volume. To validate data before switching the web service, pause writes and use the logical restore procedure with a separate PostgreSQL instance. [Railway volume backups](https://docs.railway.com/volumes/backups) · [Deployment rollback](https://docs.railway.com/deployments/deployment-actions#rollback)

### Cloudflare source inventory and cutover

The default local D1 store had zero users, journal events, rooms, and outbox entries. Eleven older Playwright D1 stores were empty or contained only synthetic `@example.test` accounts. The preserved Cloudflare configurations contain placeholder database IDs. Verify the owner's Cloudflare dashboard for any real D1 database before a cutover. No D1 data was copied to PostgreSQL.

If a source with learner data is found, stop cutover and authorize a read-only export from the identified database. Keep the original D1 store and the protected export. Rehearse conversion in isolated PostgreSQL using the original D1 migrations as the schema reference. Preserve learner IDs, credential hashes, journal events and preferences, and any agreed multiplayer history. Establish new sessions and recovery links on Railway. Check row counts, relationships, journal revision counts, and sample login and recovery before enabling writes. Record a write cutoff and a fallback plan for any records created after that cutoff.

Cloudflare configuration and SQL remain in Git. The runnable Worker and its original lockfile are at `e887cef`. Use a separate checkout of that commit for a legacy rollback, and keep the existing D1 state intact.

## Costs and production gates

Railway meters memory, CPU, volume storage, and public egress. An illustrative staging month with 0.5 GB average combined RAM, 0.05 average vCPU, a 1 GB volume, and 2 GB public egress is about **US$6.25 in metered usage** before plan minimums, included usage, backup storage, taxes, and external providers. Production and continuously running staging each consume resources. Use the staging usage page to replace these assumptions with measurements. [Railway pricing](https://docs.railway.com/pricing/plans) · [Cost controls](https://docs.railway.com/pricing/cost-control)

Before production, verify live email and AI with authorized test credentials, proxy and cookie behavior, backup restoration, browser accessibility, privacy and retention practices, and PostgreSQL load on the intended plan. Measure full account journal hydration over a realistic network. The session is small and journal pages are bounded. The browser still reads the full history before enabling account practice.
