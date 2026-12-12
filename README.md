# Vocabulary

Vocabulary storage uses libSQL for local SQLite development and Turso in deployed environments. Database code is server-only. Nouns, verbs, adjectives, and phrases are isolated under `src/features/{nouns,verbs,adjectives,phrases}`; shared form contracts and persistence live under `src/features/vocabulary`.

## Local setup

Use Node.js 22.7 or newer and npm.

```sh
npm install
npm run db:setup
npm run dev
```

By default, the database is created at `data/vocabulary.db` and seeded from `data/seed.v1.jsonl`. Keep `.env.local` at the repository root. Set `DATABASE_URL=file:./data/vocabulary.db` to select a different local database file. Local development does not need Turso credentials.

Use `npm run db:migrate` to apply pending versioned SQL migrations and `npm run db:seed` to import the repeatable representative dataset. The importer uses stable concept keys and form IDs, so re-running it skips existing seed records.

## Turso setup and operational process

See [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md) for environment setup, migration release steps, and backup/restore readiness requirements. Do not treat production vocabulary as durable until backup retention and a restore rehearsal are configured for the selected Turso plan.
