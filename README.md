# Seyluno

**Learn it. Say it. Live it.**

Seyluno is a responsive English practice app with English and Brazilian Portuguese interfaces. Read or listen to a short story, write an original answer, or play GuessWord. Your journal turns practice into future review.

## Run locally

Use Node.js 24.15 or newer.

```sh
npm ci
npm run dev
```

Vite prints the local URL for guest lessons, review, the sample coach, and solo games.

For accounts and private Word Battles, use a dedicated local PostgreSQL 18 instance. If this workspace already has a Seyluno database and an ignored `.env`, reuse them. To start a fresh local database with Docker in PowerShell:

```powershell
$env:POSTGRES_PASSWORD = node -p "require('node:crypto').randomBytes(24).toString('hex')"
docker run --detach --name seyluno-postgres --publish 127.0.0.1:55437:5432 --env POSTGRES_PASSWORD --env POSTGRES_USER=seyluno --env POSTGRES_DB=seyluno_local --volume seyluno-postgres-data:/var/lib/postgresql postgres:18-alpine
docker exec seyluno-postgres pg_isready -U seyluno -d seyluno_local
if (-not (Test-Path -LiteralPath .env)) {
  Copy-Item -LiteralPath .env.example -Destination .env
}
```

Put that password in the two PostgreSQL URLs in `.env`. Set `BETTER_AUTH_SECRET` to a fresh value from `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.

```sh
npm run build
npm run db:migrate
npm start
```

Open [the local app](http://127.0.0.1:8787). Node serves the compiled frontend, service worker, and API on this origin. The bundled lessons and vocabulary need no database seed.

Register a local test address and retrieve its current activation or recovery link from the PostgreSQL outbox. For the container above:

```powershell
docker exec seyluno-postgres psql -U seyluno -d seyluno_local -c "SELECT purpose, url FROM local_account_mail WHERE recipient = 'learner@example.test' AND expires_at > extract(epoch FROM now()) * 1000 ORDER BY created_at DESC LIMIT 1"
```

Open the link in the local browser and choose a password. Keep these one-use links private. The local outbox runs on loopback and the sample coach remains available with no live AI credentials.

## Verify

```sh
npm run check
npm run format:check
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:server
```

Set `SEYLUNO_BROWSER_CHANNEL=chrome` to use installed Chrome. The server suite creates and drops its own schema at the explicit loopback `SEYLUNO_TEST_DATABASE_URL`. For the desktop and mobile axe audit, set `SEYLUNO_SCREENSHOT_DIR=test-results/review` and `SEYLUNO_SCREENSHOT_A11Y=1` before running it.

[Railway runbook](docs/DEPLOYMENT.md) · [Phase 4 validation](docs/PHASE_4.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md) · [GuessWord](docs/GUESSWORD.md) · [Product](docs/PRODUCT.md) · [Roadmap](docs/ROADMAP.md)
