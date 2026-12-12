# Vocabulary

Vocabulary storage uses Supabase (Postgres) accessed server-only via `@supabase/supabase-js`. Database code is server-only. Nouns, verbs, adjectives, and phrases are isolated under `src/features/{nouns,verbs,adjectives,phrases}`; shared form contracts and persistence live under `src/features/vocabulary`.

## Local setup

Use Node.js 22.7 or newer and npm. Local development runs against the local Supabase stack defined in `supabase/` (`config.jsonc` + `migrations/`); it requires Docker and the Supabase CLI (`brew install supabase/tap/supabase`). `supabase start` applies the migrations automatically — no hosted project needed for development. Hosted projects are still used for staging/production (see [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md)).

```sh
npm install
npm run db:start     # local Postgres + PostgREST + Studio on ports 54321-54324
npm run db:status    # prints the local URL and service-role key
cp .env.example .env.local   # then set SUPABASE_SERVICE_ROLE_KEY from db:status
npm run db:check
npm run db:seed
npm run dev
```

Studio is at http://127.0.0.1:54323. Stop the stack with `npm run db:stop`; `npm run db:reset` drops volumes and re-applies `supabase/migrations/` from scratch. To target a hosted project instead, replace the values in `.env.local` with that project's (Project Settings → API) and apply the migration once via its SQL Editor or `supabase db push` after `supabase link`.

`npm run db:seed` imports the repeatable representative dataset from `data/seed.v1.jsonl`. The importer uses stable concept keys and form IDs, so re-running it skips existing seed records.

## Supabase setup and operational process

See [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md) for environment setup, how to apply migrations to the external project, seeding, and backup/restore readiness requirements. Do not treat production vocabulary as durable until backup retention and a restore rehearsal are configured for the selected Supabase plan.
