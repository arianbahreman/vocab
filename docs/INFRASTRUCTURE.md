# Vocabulary database operations

## Architecture

Vocabulary is modeled as bounded features under `src/features`:

- `nouns`, `verbs`, `adjectives`, and `phrases` each have `utils/`, `components/`, `services/`, `schema.ts`, and `types.ts`. Each feature owns its grammatical model and validation; French articles belong to noun grammar and are composed for display while lemmas stay article-free.
- `vocabulary/shared` owns locale-aware cross-feature form contracts, validation, and the repository port/use case.
- `vocabulary/shared/infrastructure/libsql` implements the repository with `@libsql/client`. Only the server boundary reads database credentials.

The database separates concepts, locale-specific lexical forms, localized definitions/examples, and typed grammar detail tables. Forms in different locales may have different parts of speech. Drafts may have incomplete localized material; the application validates all three UI localizations and type-specific details before accepting published forms. Database constraints cover foreign keys, allowlists, unique localizations, and lookup indexes. Triggers reject a detail record attached to a form of another type and French article fields attached to a non-French form.

Supported form locales are BCP 47 tags `en`, `fr`, and `zh-Hans`. Stored display text is preserved. Search keys are normalized to Unicode NFC and lowercased for English/French while retaining Chinese text.

## Local migrations and seed data

`DATABASE_URL` defaults to `file:./data/vocabulary.db`. Run:

```sh
npm run db:migrate
npm run db:seed
```

Migrations are ordered SQL files in `migrations/` and are recorded in `schema_migrations`. Migration execution is an explicit CLI step, never part of a web request. Schema changes should be forward-only when records exist: take a backup, add a migration, apply to a copy first, verify the resulting schema/data, then apply to the target. The initial migration is idempotent and can be re-run if it was interrupted before its migration record was written.

The seed file is JSON Lines with explicit `conceptKey`, `locale`, `partOfSpeech`, `lemma`, grammar details, and UI localizations. It contains representative English, French, and Simplified Chinese forms across all four types, French articles `le`, `la`, and `l'`, and Chinese measure-word metadata. Seed content is separate from schema migrations.

## Turso environments

Create distinct Turso databases for development, staging, and production. Configure these server-side variables in each environment:

```dotenv
TURSO_DATABASE_URL=libsql://your-database.turso.io
TURSO_AUTH_TOKEN=your-server-only-token
```

When `TURSO_DATABASE_URL` is present it takes precedence over `DATABASE_URL`. Never use a `NEXT_PUBLIC_` prefix. Keep a separate least-privilege token per environment and rotate it if exposed. Do not start production reads until the deployment environment has both values and database connectivity has been checked.

Release migrations explicitly, once per target environment:

1. Back up the target database and verify the backup completed.
2. Apply the migration in a development copy, then staging; validate expected schema and representative records.
3. Set the target's server-side `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the release environment and run `npm run db:migrate` as a release step.
4. Record the migration outcome and confirm application connectivity before enabling reads.

Do not run migration commands from every app instance or implicitly at startup. Avoid destructive down migrations for data-bearing changes; use a tested forward fix or restore a verified backup.

## Backup and restore readiness

Backup availability, retention, and restore mechanics depend on the Turso product plan. Before production data is considered durable, the operator must confirm the current plan supports the needed backup frequency and retention, document who can restore, and record the recovery point and recovery time targets.

For every production backup, record its timestamp and target database. Periodically restore a recent backup into a separate non-production database, verify connectivity, migration state, expected record counts, Unicode text, French noun articles, and a sample lookup, then delete the temporary restore according to the retention policy. Keep production credentials out of the restore environment. If a schema migration fails, preserve the backup, inspect migration state, and use a forward fix or restore into a replacement database; do not improvise a destructive rollback.

No cloud database, deployment secrets, plan-level backup, alerting, or production restore rehearsal is provisioned by this repository. Those steps depend on the selected hosting target and Turso plan and remain required before production data is durable.

## Monitoring and data handling

Record migration outcomes and database connection/query failures in the chosen hosting platform. Include operation name and request correlation ID where available; redact credentials and do not log complete user-supplied vocabulary text. Set alert thresholds after observing baseline traffic. Review query latency and indexed lookup paths when the deployment region and expected volume are known.
