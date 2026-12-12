# Infrastructure Plan

## Goal and scope

Prepare the vocabulary app to use an external Supabase (Postgres) project, accessed via `@supabase/supabase-js`, and store vocabulary in English, French, and Chinese. The data model must cover verbs, adjectives, nouns, and phrases, with localized forms and grammar appropriate to each language. Implementation replaced the previous local SQLite database entirely; there is no local fallback, and the app and scripts require Supabase env vars.

## Current project context

The repository is a small Next.js 16.5.1 app. Follow the installed Next.js documentation in `node_modules/next/dist/docs/` before making framework code changes, as required by the repository's `AGENTS.md`.

## Architecture

- **Database:** External Supabase Postgres project, accessed only from server-side code. Use a separate project per environment (development, staging, production).
- **Access layer:** A small server-only repository module under `src/features/vocabulary/shared/infrastructure/supabase/` uses `@supabase/supabase-js` directly behind the `VocabularyRepository` port. The service-role key is server-only and never exposed via a `NEXT_PUBLIC_` variable; SQL access stays out of client components.
- **Locale identifiers:** Store BCP 47 tags, initially `en`, `fr`, and `zh-Hans`. Treat Simplified Chinese as the initial Chinese script assumption; allow `zh-Hant` as a future locale without a schema change. Do not infer locale from a row's text.
- **Text encoding/search:** Use UTF-8 text. Preserve accents, apostrophes, and Chinese characters as entered. Normalize search inputs consistently (Unicode NFC and locale-aware case folding where applicable); do not normalize stored display text destructively.

## Data model

Model a **concept** separately from its language-specific **lexical forms**. A concept is a convenient grouping for equivalents, not a claim that every translation is perfectly interchangeable. A concept may have zero or one preferred form in each locale initially, and multiple forms can be allowed later if editorial needs require synonyms.

| Table | Key fields and purpose |
| --- | --- |
| `vocabulary_concept` | `id`, timestamps, optional stable key. Groups related forms across languages. |
| `lexical_form` | `id`, `concept_id`, `locale`, `part_of_speech` (`verb`, `adjective`, `noun`, `phrase`), `lemma`, timestamps. A form belongs to one locale and has its own type, since equivalent words can have different grammatical categories across languages. Indexes on `(locale, search_lemma)`, `(concept_id, locale)`, and `(locale, part_of_speech)`; decide uniqueness policy for homographs before enforcing it. |
| `form_localization` | `lexical_form_id`, `locale`, `headword`, `definition`, optional usage note and example text. This permits definitions/examples in any supported UI language independently of the form's language. Require one localization per enabled UI locale for published records; allow drafts to be incomplete. |
| `noun_details` | One-to-one with a noun `lexical_form`: grammatical gender, plural lemma if irregular, and optional countability/measure-word note. French-specific article fields are stored here as structured values, not embedded in the headword. |
| `verb_details` | One-to-one with a verb `lexical_form`: optional infinitive, auxiliary, transitivity, and irregular principal forms (`principal_parts` as `jsonb`). Store fields only when known; future full conjugation paradigms should use a separate locale-scoped inflection table. |
| `adjective_details` | One-to-one with an adjective `lexical_form`: optional comparative/superlative and inflected variants or an irregularity marker. Locale-specific agreement forms can be added as structured inflections if the product needs them. |
| `phrase_details` | One-to-one with a phrase `lexical_form`: optional phrase subtype, literal meaning, and fixed/variable flag (`is_fixed` boolean). Keep phrase-specific data separate from noun/grammar. |
| `translation_link` (optional) | Connects forms or concepts where equivalence is not a one-to-one concept mapping; include relationship kind and confidence/editorial note. Add when real content demonstrates the need for translation links beyond concept grouping. |

### Locale-specific details

Each lexical form has its own locale and type. Its localized definitions, usage notes, and examples use `form_localization`, while type-specific grammar attaches to the form. This supports French forms and English/Chinese forms without forcing one language's grammar onto another.

For French nouns, `noun_details` should support gender (`masculine`, `feminine`, `invariant`, `unknown`) and article forms as enumerated values rather than free text. Suggested fields are `definite_singular` (`le`, `la`, `l'`, `none`) and `definite_plural` (`les`, `none`); optional indefinite fields can be `un`, `une`, `des`, or `none`. Store the lemma without an article and construct display strings from article plus lemma. `l'` represents elision; contractions such as `au`/`du` are preposition-plus-article forms and should not be stored as the noun's article. Other locales can leave French article fields null. Chinese measure words are optional noun metadata, not a replacement for the French article structure.

For all forms, make type-specific detail rows optional for drafts and required for published entries of that type where the field is meaningful. Enforce the one-to-one relationship and type/table consistency in the application layer and with Postgres trigger functions (detail must match `part_of_speech`; French articles only on French nouns; publishing requires at least three localizations).

### Relationships and integrity

- Use stable primary keys and foreign keys with explicit delete behavior (`ON DELETE CASCADE`). Removing a concept should not silently orphan forms.
- Restrict locales and part-of-speech values to documented allowlists in the write layer and database CHECK constraints.
- Keep content status (`draft`/`published`) and optional provenance/author fields on the concept or form if editorial workflows are introduced; do not require user accounts in the initial schema absent a product decision.
- Avoid a single opaque JSON blob for all grammar. Use typed detail tables for the four requested categories; reserve JSONB for genuinely variable supplemental data (such as verb principal parts).

## Migration and content workflow

1. Keep versioned SQL migrations under `supabase/migrations/` with sortable timestamp prefixes.
2. Apply migrations to the external Supabase project via the SQL Editor or `supabase db push` — PostgREST cannot execute DDL, so no npm script applies DDL. Use `npm run db:check` to verify connectivity.
3. Add a repeatable seed/import format (CSV or JSON Lines) with explicit locale, type, concept key, localized text, and typed grammatical fields. Keep seed content separate from schema migrations.
4. Back up before production schema changes and document rollback/forward-fix steps; do not rely on destructive down migrations for data-bearing changes.
5. Seed a small representative dataset for all three locales and all four types, including French masculine/feminine/plural/elided noun articles, so import and rendering paths exercise the schema.

## Configuration, deployment, and operations

- Configure `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as server-only deployment secrets. Never expose the service-role key through a `NEXT_PUBLIC_` variable or client bundle. Use separate Supabase projects/keys per environment and rotate keys if exposed.
- Local development requires a Supabase project with both env vars set in `.env.local` (see `.env.example`); there is no local database fallback.
- Deploy schema migrations as an explicit release step against the target project, not as an implicit action on each web request or concurrently from every server instance.
- Use Supabase's available backup/restore capability for production, define a retention and restore procedure, and periodically verify restoration in a non-production project. Confirm exact backup options and limits when selecting the Supabase plan.
- Log database errors with request context while redacting credentials and user-supplied sensitive text. Track connection/query failures and migration outcomes; set alert thresholds after baseline traffic is known.
- Add pagination and indexed lookup paths before introducing broad vocabulary scans. Review query patterns for edge/region latency and database limits when deployment hosting is chosen.

## Implementation phases

1. **Decisions and prototype:** Confirm Chinese script, content ownership/editing workflow, query layer, uniqueness rules, and hosting target. Validate a minimal schema against a development Supabase project.
2. **Schema and migration workflow:** Add the chosen client and migration tooling, server-only access boundary, schema, indexes, constraints, and local setup instructions.
3. **Localized content path:** Implement import/seed support and read/write operations for concepts, forms, localized text, and typed detail records. Add data validation for locale/type/detail consistency.
4. **Supabase environments:** Provision development/staging/production projects, secrets, migration release step, backup/restore procedure, and operational logging/alerts.
5. **Content readiness:** Load and review initial records across English, French, and Chinese; verify French articles and locale-aware display/search; then enable production reads.

## Acceptance criteria for implementation

- A form can be stored and retrieved in `en`, `fr`, and `zh-Hans`, with localized headword/definition/example fields.
- Verbs, adjectives, nouns, and phrases can each be stored with type-appropriate structured details; translations may use a different type in another locale.
- French nouns represent gender and singular/plural articles, including `l'`; display construction does not bake the article into the lemma. Preposition contractions are not mistaken for articles.
- Foreign keys, locale/category validation, and indexes support valid lookups and prevent dangling records.
- Local development works against the configured external Supabase project using server-only credentials from `.env.local`, and staged/production deployments use separate projects with explicit migrations.
- A documented backup/restore process and migration procedure exist before production content is considered durable.

## Assumptions and decisions to confirm

- **Chinese script:** This plan uses `zh-Hans` (Simplified Chinese) as the initial locale. Confirm whether Traditional Chinese (`zh-Hant`) is also required at launch.
- **Language coverage:** English, French, and Chinese are the initial enabled locales; the schema is not limited to exactly three locales.
- **Meaning/equivalence:** Concepts are grouping aids. Confirm whether the product needs one preferred translation per locale or multiple synonyms/senses from the start.
- **Editorial workflow:** This plan assumes seeded/imported content and does not assume accounts, per-user vocabulary, review queues, or public contributions.
- **French grammar:** Confirm whether indefinite articles, plural-only nouns, and exceptions beyond `le`/`la`/`les`/`l'` are needed at launch.
- **Hosting and Supabase tier:** Select the deployment platform and Supabase plan before finalizing backup, latency, and operational details.
