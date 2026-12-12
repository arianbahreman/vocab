# Vocabulary database operations

## Architecture

Vocabulary is modeled as bounded features under `src/features`:

- `nouns`, `verbs`, `adjectives`, and `phrases` each have `utils/`, `components/`, `services/`, `schema.ts`, and `types.ts`. Each feature owns its grammatical model and validation; French articles belong to noun grammar and are composed for display while lemmas stay article-free.
- `vocabulary/shared` owns locale-aware cross-feature form contracts, validation, and the repository port/use case.
- `vocabulary/shared/infrastructure/supabase` implements the repository with `@supabase/supabase-js` (PostgREST) against the Supabase (Postgres) project selected by `SUPABASE_URL` — the local stack under `supabase/` for development, an external hosted project for staging/production. Only the server boundary reads database credentials; the client module is `server-only`.

The database separates concepts, locale-specific lexical forms, localized definitions/examples, and typed grammar detail tables. Forms in different locales may have different parts of speech. Drafts may have incomplete localized material; the application validates all three UI localizations and type-specific details before accepting published forms. Database constraints cover foreign keys, allowlists, unique localizations, and lookup indexes. Postgres trigger functions reject a detail record attached to a form of another type, French article fields attached to a non-French form, and publishing a form with fewer than three localizations.

Supported form locales are BCP 47 tags `en`, `fr`, and `zh-Hans`. Stored display text is preserved. Search keys are normalized to Unicode NFC and lowercased for English/French while retaining Chinese text.

## Environment

### Local development (default)

The repository ships a local Supabase stack under `supabase/` (`config.jsonc`, `migrations/`, `seed.sql`). It needs Docker and the Supabase CLI (`brew install supabase/tap/supabase` on macOS). Start it, read its credentials, and point the app at it:

```sh
npm run db:start    # supabase start — applies supabase/migrations/* automatically
npm run db:status   # prints API URL (http://127.0.0.1:54321) and the local service-role key
cp .env.example .env.local   # set SUPABASE_SERVICE_ROLE_KEY from db:status output
npm run db:check
npm run db:seed
```

Studio runs at http://127.0.0.1:54323; Postgres is at `127.0.0.1:54322`. The local config (`supabase/config.jsonc`, project `vocab`) disables the services this app does not use (realtime, storage, edge runtime, analytics, local SMTP) to keep the stack light; only Postgres + PostgREST (+ Auth + Studio) run. `npm run db:stop` stops the stack; `npm run db:reset` (`supabase db reset`) drops and recreates the local database from `supabase/migrations/` and `supabase/seed.sql` (which is intentionally empty — seed data is loaded by `npm run db:seed`, see below). Local CLI state under `supabase/.temp/` and `.branches/` is gitignored; commit the rest of `supabase/`.

### Hosted environments (staging/production)

Create or select an external Supabase project per environment (staging, production). Copy `.env.example` to `.env.local` at the repository root and set:

```dotenv
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
```

Both values come from the Supabase dashboard under Project Settings → API. The service-role key is a powerful server-only secret (it bypasses Row Level Security): never prefix it with `NEXT_PUBLIC_`, never import it from a client component, keep a separate project/key per environment, and rotate it if exposed. This applies equally to hosted credentials; the local stack's service-role key is a throwaway demo key that only unlocks your machine. The app and scripts fail with a clear error naming the missing variables when either value is absent.

## Applying the schema

`@supabase/supabase-js` talks to PostgREST and cannot execute DDL, so schema migrations are **not** run by application code. For the **local** stack, `supabase start` / `supabase db reset` applies `supabase/migrations/` automatically. For a **hosted** project, apply `supabase/migrations/20260101000000_vocabulary.sql` once per environment, either:

1. Paste the file into the Supabase SQL Editor and run it, or
2. With the Supabase CLI linked to the project (`supabase link --project-ref <ref>`), run `supabase db push`.

The migration creates the same tables, constraints, indexes, and trigger rules as the former SQLite schema, in Postgres dialect (`timestamptz` timestamps, `boolean is_fixed`, `jsonb principal_parts`), and enables Row Level Security on every table with no public policies — the service-role key used server-side bypasses RLS, while the anon key gets no access.

Verify connectivity (env vars present + tables reachable) with:

```sh
npm run db:check
```

Schema changes should be forward-only when records exist: take a backup (see below), add a new timestamped migration under `supabase/migrations/`, apply to a non-production project first, verify, then apply to the target. Do not run migration steps from every app instance or implicitly at startup.

## Seed data

```sh
npm run db:seed
```

The seed file `data/seed.v1.jsonl` is JSON Lines with explicit `conceptKey`, `locale`, `partOfSpeech`, `lemma`, grammar details, and UI localizations. It contains representative English, French, and Simplified Chinese forms across all four types, French articles `le`, `la`, and `l'`, and Chinese measure-word metadata. Seeding uses stable concept keys and form IDs, so re-running it skips existing records. Seed content is separate from schema migrations and requires the migration above to have been applied first.

## Release steps

1. Back up the target Supabase project and verify the backup completed.
2. Apply new migrations in a development project, then staging; validate expected schema and representative records.
3. Set the target's `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the deployment environment and run `npm run db:check` as a release step.
4. Record the migration outcome and confirm application connectivity before enabling reads.

Avoid destructive down migrations for data-bearing changes; use a tested forward fix or restore a verified backup.

## Backup and restore readiness

Backup availability, retention, and restore mechanics depend on the Supabase plan. Before production data is considered durable, the operator must confirm the current plan supports the needed backup frequency and retention (for example point-in-time recovery where available), document who can restore, and record the recovery point and recovery time targets.

For every production backup, record its timestamp and target project. Periodically restore a recent backup into a separate non-production project, verify connectivity, migration state, expected record counts, Unicode text, French noun articles, and a sample lookup, then delete the temporary restore according to the retention policy. Keep production credentials out of the restore environment. If a schema migration fails, preserve the backup, inspect the project state, and use a forward fix or restore into a replacement project; do not improvise a destructive rollback.

No alerting or production restore rehearsal is provisioned by this repository; those steps depend on the selected Supabase plan and remain required before production data is durable.

## Monitoring and data handling

Record migration outcomes and database connection/query failures in the chosen hosting platform. Include operation name and request correlation ID where available; redact credentials and do not log complete user-supplied vocabulary text. Set alert thresholds after observing baseline traffic. Review query latency and indexed lookup paths when the deployment region and expected volume are known.
