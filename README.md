# Seyluno

**Learn it. Say it. Live it.**

Seyluno is a responsive English practice app with English and Brazilian Portuguese interfaces. Read or listen to a short story, write an original answer, or play GuessWord. Your journal turns practice into future review.

## Run locally

Use Node.js 24.15 or newer.

```sh
npm ci
npm run dev
```

Vite prints the local URL. Guest onboarding, lessons, review, the sample writing coach, and solo games work with this command alone.

To try accounts and private Word Battles, copy `.dev.vars.example` to `.dev.vars` and fill in a local Better Auth secret. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

```sh
npm run build
npm run db:local
npm run db:check
npm run dev:worker
```

Open the Worker URL printed by Wrangler, normally `http://127.0.0.1:8787`. The tutor uses the labeled sample coach until you configure a compatible provider. Browser voices handle listening and shadowing when available.

`db:check` reports SQLite integrity, foreign-key violations, applied migrations, and aggregate account and outbox counts. Expect `ok`, zero foreign-key rows, and migrations `0001` through `0004`. The five lessons and 26 vocabulary entries are bundled with the app. A fresh D1 database needs no content seed.

Local accounts use the loopback mail outbox enabled in `.dev.vars.example`. After registering or requesting account recovery, retrieve the link for your local test address from your own terminal.

```sh
npx wrangler d1 execute DB --local --command "SELECT purpose, url FROM local_account_mail WHERE recipient = 'learner@example.test' AND expires_at > unixepoch() * 1000 ORDER BY created_at DESC LIMIT 1"
```

Open the link in your local browser and choose a password. For a pre-Phase 2 local installation, add `SEYLUNO_MAIL_MODE=local` to the existing `.dev.vars`, run the new local migrations, and use the recovery form to activate an existing account. Keep these one-use links private.

## Verify

```sh
npm run check
npm run format:check
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:worker
```

Set `SEYLUNO_BROWSER_CHANNEL=chrome` to use an installed Chrome instead. Worker tests build on `dist` and apply migrations to a fresh local D1 database under `.wrangler`.

Run `npm run staging:dry-run -- --template` to package the separate staging configuration locally. [Staging checklist](docs/DEPLOYMENT.md)

[Product](docs/PRODUCT.md) · [Architecture](docs/ARCHITECTURE.md) · [Learning engine](docs/LEARNING_ENGINE.md) · [GuessWord](docs/GUESSWORD.md) · [Design](docs/DESIGN_SYSTEM.md) · [Security](docs/SECURITY.md) · [Cloudflare](docs/DEPLOYMENT.md) · [Phase 3 validation](docs/PHASE_3.md) · [Roadmap](docs/ROADMAP.md)
