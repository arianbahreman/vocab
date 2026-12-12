PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS vocabulary_concept (
  id TEXT PRIMARY KEY NOT NULL,
  stable_key TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS lexical_form (
  id TEXT PRIMARY KEY NOT NULL,
  concept_id TEXT NOT NULL REFERENCES vocabulary_concept(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('en', 'fr', 'zh-Hans')),
  part_of_speech TEXT NOT NULL CHECK (part_of_speech IN ('verb', 'adjective', 'noun', 'phrase')),
  lemma TEXT NOT NULL CHECK (length(trim(lemma)) > 0),
  search_lemma TEXT NOT NULL CHECK (length(trim(search_lemma)) > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS form_localization (
  lexical_form_id TEXT NOT NULL REFERENCES lexical_form(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('en', 'fr', 'zh-Hans')),
  headword TEXT NOT NULL CHECK (length(trim(headword)) > 0),
  definition TEXT NOT NULL CHECK (length(trim(definition)) > 0),
  usage_note TEXT,
  example_text TEXT,
  PRIMARY KEY (lexical_form_id, locale)
);

CREATE TABLE IF NOT EXISTS noun_details (
  lexical_form_id TEXT PRIMARY KEY NOT NULL REFERENCES lexical_form(id) ON DELETE CASCADE,
  gender TEXT CHECK (gender IN ('masculine', 'feminine', 'invariant', 'unknown')),
  plural_lemma TEXT,
  countability TEXT CHECK (countability IN ('countable', 'uncountable', 'both')),
  measure_word_note TEXT,
  definite_singular TEXT CHECK (definite_singular IN ('le', 'la', 'l''', 'none')),
  definite_plural TEXT CHECK (definite_plural IN ('les', 'none')),
  indefinite_singular TEXT CHECK (indefinite_singular IN ('un', 'une', 'none')),
  indefinite_plural TEXT CHECK (indefinite_plural IN ('des', 'none'))
);

CREATE TABLE IF NOT EXISTS verb_details (
  lexical_form_id TEXT PRIMARY KEY NOT NULL REFERENCES lexical_form(id) ON DELETE CASCADE,
  infinitive TEXT,
  auxiliary TEXT CHECK (auxiliary IN ('avoir', 'être', 'have', 'be')),
  transitivity TEXT CHECK (transitivity IN ('transitive', 'intransitive', 'both')),
  principal_parts TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS adjective_details (
  lexical_form_id TEXT PRIMARY KEY NOT NULL REFERENCES lexical_form(id) ON DELETE CASCADE,
  comparative TEXT,
  superlative TEXT,
  irregularity TEXT
);

CREATE TABLE IF NOT EXISTS phrase_details (
  lexical_form_id TEXT PRIMARY KEY NOT NULL REFERENCES lexical_form(id) ON DELETE CASCADE,
  subtype TEXT,
  literal_meaning TEXT,
  is_fixed INTEGER CHECK (is_fixed IN (0, 1))
);

CREATE INDEX IF NOT EXISTS idx_lexical_form_locale_search ON lexical_form(locale, search_lemma);
CREATE INDEX IF NOT EXISTS idx_lexical_form_concept_locale ON lexical_form(concept_id, locale);
CREATE INDEX IF NOT EXISTS idx_lexical_form_locale_type ON lexical_form(locale, part_of_speech);

CREATE TRIGGER IF NOT EXISTS noun_details_form_type_insert
BEFORE INSERT ON noun_details
WHEN (SELECT part_of_speech FROM lexical_form WHERE id = NEW.lexical_form_id) <> 'noun'
BEGIN SELECT RAISE(ABORT, 'noun details require a noun lexical form'); END;
CREATE TRIGGER IF NOT EXISTS verb_details_form_type_insert
BEFORE INSERT ON verb_details
WHEN (SELECT part_of_speech FROM lexical_form WHERE id = NEW.lexical_form_id) <> 'verb'
BEGIN SELECT RAISE(ABORT, 'verb details require a verb lexical form'); END;
CREATE TRIGGER IF NOT EXISTS adjective_details_form_type_insert
BEFORE INSERT ON adjective_details
WHEN (SELECT part_of_speech FROM lexical_form WHERE id = NEW.lexical_form_id) <> 'adjective'
BEGIN SELECT RAISE(ABORT, 'adjective details require an adjective lexical form'); END;
CREATE TRIGGER IF NOT EXISTS phrase_details_form_type_insert
BEFORE INSERT ON phrase_details
WHEN (SELECT part_of_speech FROM lexical_form WHERE id = NEW.lexical_form_id) <> 'phrase'
BEGIN SELECT RAISE(ABORT, 'phrase details require a phrase lexical form'); END;

CREATE TRIGGER IF NOT EXISTS noun_details_french_article_insert
BEFORE INSERT ON noun_details
WHEN (NEW.definite_singular IS NOT NULL OR NEW.definite_plural IS NOT NULL OR NEW.indefinite_singular IS NOT NULL OR NEW.indefinite_plural IS NOT NULL)
 AND (SELECT locale FROM lexical_form WHERE id = NEW.lexical_form_id) <> 'fr'
BEGIN SELECT RAISE(ABORT, 'French article fields require a French noun'); END;

CREATE TRIGGER IF NOT EXISTS lexical_form_published_localizations_update
BEFORE UPDATE OF status ON lexical_form
WHEN NEW.status = 'published' AND (
  (SELECT count(*) FROM form_localization WHERE lexical_form_id = NEW.id) < 3
)
BEGIN SELECT RAISE(ABORT, 'published forms require localized text for all enabled UI locales'); END;
