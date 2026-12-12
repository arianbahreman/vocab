# Supabase (local development)

Local configuration for this project's Supabase instance. Commit this directory
(`config.jsonc`, `migrations/`, `seed.sql`), but not local CLI state such as
`.temp/` or `.branches/` (see `.gitignore`) or any file with secrets.

Requires Docker and the Supabase CLI (`brew install supabase/tap/supabase`).

```sh
npm run db:start     # supabase start — Postgres + PostgREST + Studio, applies migrations/
npm run db:status    # local URL + service-role key for .env.local
npm run db:reset     # drop local data, re-apply migrations/ + seed.sql
npm run db:stop      # stop the local stack
```

Endpoints (from `config.jsonc`): API http://127.0.0.1:54321 · Studio
http://127.0.0.1:54323 · Postgres 127.0.0.1:54322. Seed data is not SQL:
after starting, run `npm run db:seed` (loads `data/seed.v1.jsonl`), which is
why `seed.sql` is intentionally empty. Hosted projects: `supabase link` +
`supabase db push` — see `docs/INFRASTRUCTURE.md`.

[Supabase](https://supabase.com) local development guide:
https://supabase.com/docs/guides/local-development
