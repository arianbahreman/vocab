# English Seed Data (A1–C2)

CSV files in this directory follow the app's vocabulary import format documented at
[/help/import](../src/app/(protected)/help/import/page.tsx) — same header as the "Sample CSV" download:

```
type,word,meaning,example_sentence,category,level,frequency_rank,fields
```

Import via **Settings → Import Vocabulary**, selecting **English** as the target language.

## Files

| File | Type | Entries |
|---|---|---|
| `english-words-a1-c2.csv` | `noun` (general vocabulary) | 1,030 |
| `english-verbs-a1-c2.csv` | `verb` | 801 |
| `english-adjectives-a1-c2.csv` | `adjective` | 794 |
| `english-sentences-idioms-a1-c2.csv` | `sentence` + `phrase` (idioms) | 461 |

**Total: 3,086 entries.**

## CEFR levels

The app's `vocabulary.level` column only supports three tiers (`elementary`, `intermediate`, `advanced` —
see `migrations/0005_vocabulary_columns.sql`), so the six CEFR bands are mapped:

- A1, A2 → `elementary`
- B1, B2 → `intermediate`
- C1, C2 → `advanced`

The original, finer-grained CEFR tag (`A1`…`C2`) is preserved in the `fields` JSON column as `"cefr"` on
every row, so it isn't lost — filter or sort on it after import if you need the 6-way split back.

`frequency_rank` is sequential within each file, ordered A1→C2 (lower = more common/basic).

## Fields JSON per type

- **noun**: `plural`, `countable`, `cefr`
- **verb**: `is_regular`, `present` / `past` (per-person conjugation objects: `i`, `you_sg`, `he_she_it`, `we`, `you_pl`, `they`), `past_participle`, `present_participle`, `cefr`
- **adjective**: `comparative`, `superlative`, `cefr`
- **sentence**: `register`, optional `literal_translation` / `context`, `cefr`
- **phrase** (idiom): `register`, optional `literal_translation` / `usage_context`, `cefr`

`meaning` is the Farsi translation; `example_sentence` is an English usage example (for `sentence` rows the
word itself *is* the example, so that column is left blank, matching the app's own sample data).

## Notes

- Categories use the app's existing `WORD_CATEGORIES` enum (`src/lib/vocab-types.ts`).
- One intentional homograph exists (`capital` — city vs. finance) with two distinct entries in the words file.
- Generated programmatically (regular conjugation/inflection rules + hand-curated word lists, meanings,
  and examples); spot-checked but not proofread by a native Farsi speaker — review before large-scale
  production use.
