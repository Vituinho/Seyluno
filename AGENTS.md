# Seyluno

Seyluno teaches English through contextual input, active production, GuessWord, and spaced retrieval. Keep the English course separate from English and Brazilian Portuguese interface copy.

- Keep every increment runnable. Use `npm run check`, `npm run format:check`, `npm run build`, and relevant browser tests before committing.
- Run `npm run test:server` against a dedicated loopback PostgreSQL database for API, authentication, persistence, or migration changes. Keep historical D1 migrations and rollback configuration intact.
- Keep Railway staging and production databases, origins, and secrets separate. Use private PostgreSQL references and apply migrations in the pre-deploy phase.
- Keep deterministic learning and games usable as a guest without an AI provider.
- Keep AI credentials on the server. Label deterministic feedback and browser speech by what they actually do.
- Treat XP as motivation. Determine retention from spaced independent evidence.
- Use one commit per logical change. Pushes, deployments, paid services, and destructive operations require authorization.
- Keep the original GuessWord repository read-only. Cite its reference revision in project documentation.
- Update the relevant document when an implementation changes the product or release state.
