-- Vocabulary schema for Supabase (Postgres).
--
-- Apply to the external Supabase project either:
--   * paste this file into the Supabase SQL Editor and run it, or
--   * use the Supabase CLI: `supabase db push` (when linked to the project).
-- supabase-js (PostgREST) cannot execute DDL, so this file is NOT applied by
-- application code or by any npm script in this repository.
--
-- Row Level Security: RLS is enabled on every table with NO public policies.
-- The app only ever connects with the service-role key server-side, and the
-- service role bypasses RLS, so no policies are needed for app access.
-- This keeps the data unreachable via the anon/public API key by default.

create table if not exists vocabulary_concept (
  id text primary key not null,
  stable_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists lexical_form (
  id text primary key not null,
  concept_id text not null references vocabulary_concept(id) on delete cascade,
  locale text not null check (locale in ('en', 'fr', 'zh-Hans')),
  part_of_speech text not null check (part_of_speech in ('verb', 'adjective', 'noun', 'phrase')),
  lemma text not null check (length(trim(lemma)) > 0),
  search_lemma text not null check (length(trim(search_lemma)) > 0),
  status text not null default 'draft' check (status in ('draft', 'published')),
  -- Repository supplies these explicitly (ISO timestamps); defaults only
  -- cover rows inserted by other means.
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists form_localization (
  lexical_form_id text not null references lexical_form(id) on delete cascade,
  locale text not null check (locale in ('en', 'fr', 'zh-Hans')),
  headword text not null check (length(trim(headword)) > 0),
  definition text not null check (length(trim(definition)) > 0),
  usage_note text,
  example_text text,
  primary key (lexical_form_id, locale)
);

create table if not exists noun_details (
  lexical_form_id text primary key not null references lexical_form(id) on delete cascade,
  gender text check (gender in ('masculine', 'feminine', 'invariant', 'unknown')),
  plural_lemma text,
  countability text check (countability in ('countable', 'uncountable', 'both')),
  measure_word_note text,
  definite_singular text check (definite_singular in ('le', 'la', 'l''', 'none')),
  definite_plural text check (definite_plural in ('les', 'none')),
  indefinite_singular text check (indefinite_singular in ('un', 'une', 'none')),
  indefinite_plural text check (indefinite_plural in ('des', 'none'))
);

create table if not exists verb_details (
  lexical_form_id text primary key not null references lexical_form(id) on delete cascade,
  infinitive text,
  auxiliary text check (auxiliary in ('avoir', 'être', 'have', 'be')),
  transitivity text check (transitivity in ('transitive', 'intransitive', 'both')),
  principal_parts jsonb not null default '{}'::jsonb
);

create table if not exists adjective_details (
  lexical_form_id text primary key not null references lexical_form(id) on delete cascade,
  comparative text,
  superlative text,
  irregularity text
);

create table if not exists phrase_details (
  lexical_form_id text primary key not null references lexical_form(id) on delete cascade,
  subtype text,
  literal_meaning text,
  is_fixed boolean
);

create index if not exists idx_lexical_form_locale_search on lexical_form(locale, search_lemma);
create index if not exists idx_lexical_form_concept_locale on lexical_form(concept_id, locale);
create index if not exists idx_lexical_form_locale_type on lexical_form(locale, part_of_speech);

-- RLS: enabled with no policies (see header). Service role bypasses RLS.
alter table vocabulary_concept enable row level security;
alter table lexical_form enable row level security;
alter table form_localization enable row level security;
alter table noun_details enable row level security;
alter table verb_details enable row level security;
alter table adjective_details enable row level security;
alter table phrase_details enable row level security;

-- Trigger rule 1: a detail row must belong to a lexical form whose
-- part_of_speech matches the detail table.
create or replace function check_detail_matches_part_of_speech()
returns trigger
language plpgsql
as $$
declare
  expected text := case tg_table_name
    when 'noun_details' then 'noun'
    when 'verb_details' then 'verb'
    when 'adjective_details' then 'adjective'
    when 'phrase_details' then 'phrase'
  end;
  actual text;
begin
  select part_of_speech into actual from lexical_form where id = new.lexical_form_id;
  if actual is distinct from expected then
    raise exception '% details require a % lexical form', tg_table_name, expected;
  end if;
  return new;
end;
$$;

drop trigger if exists noun_details_form_type_insert on noun_details;
create trigger noun_details_form_type_insert
before insert on noun_details
for each row execute function check_detail_matches_part_of_speech();

drop trigger if exists verb_details_form_type_insert on verb_details;
create trigger verb_details_form_type_insert
before insert on verb_details
for each row execute function check_detail_matches_part_of_speech();

drop trigger if exists adjective_details_form_type_insert on adjective_details;
create trigger adjective_details_form_type_insert
before insert on adjective_details
for each row execute function check_detail_matches_part_of_speech();

drop trigger if exists phrase_details_form_type_insert on phrase_details;
create trigger phrase_details_form_type_insert
before insert on phrase_details
for each row execute function check_detail_matches_part_of_speech();

-- Trigger rule 2: French article fields are only allowed on French nouns.
create or replace function check_french_articles_only()
returns trigger
language plpgsql
as $$
declare
  form_locale text;
begin
  if new.definite_singular is not null
     or new.definite_plural is not null
     or new.indefinite_singular is not null
     or new.indefinite_plural is not null then
    select locale into form_locale from lexical_form where id = new.lexical_form_id;
    if form_locale is distinct from 'fr' then
      raise exception 'French article fields require a French noun';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists noun_details_french_article_insert on noun_details;
create trigger noun_details_french_article_insert
before insert on noun_details
for each row execute function check_french_articles_only();

-- Trigger rule 3: a form may only become 'published' once it has at least
-- three localizations (one per enabled UI locale).
create or replace function check_published_localizations()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'published'
     and (select count(*) from form_localization where lexical_form_id = new.id) < 3 then
    raise exception 'published forms require localized text for all enabled UI locales';
  end if;
  return new;
end;
$$;

drop trigger if exists lexical_form_published_localizations_update on lexical_form;
create trigger lexical_form_published_localizations_update
before update of status on lexical_form
for each row execute function check_published_localizations();
