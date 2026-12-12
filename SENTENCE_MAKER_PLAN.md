# Sentence Maker Feature Plan

## Overview

Sentence Maker is an authenticated translation exercise. A user receives a prompt
and writes a sentence in the target language. The server evaluates two related but
separate questions:

1. **Translation coverage:** does the answer express the expected content?
2. **Grammar and writing quality:** is the answer well formed in the target
   language?

The first version uses deterministic, in-project algorithms and curated data. It
does not use an external API and does not claim to be a general-purpose grammar
checker. It corrects a deliberately small set of high-confidence English and
French errors, even when the user's wording differs from the primary translation.

---

## 1. Product Scope

### Supported translation pairs (phase 1)

| Source | Target |
|---|---|
| Farsi (`fa`) | English (`en`) |
| English (`en`) | French (`fr`) |
| Farsi (`fa`) | French (`fr`) |

The UI must present these three pairs as complete choices. It must not use two
independent language selectors that allow unsupported combinations.

### What v1 evaluates

- Meaning coverage relative to multiple curated accepted translations.
- Spelling and French accent errors.
- Missing, extra, substituted, and locally reordered words.
- Capitalization and punctuation.
- A minimal set of independently detected English and French grammar errors.

### What v1 does not promise

- Recognition of every semantically valid translation.
- Full syntactic parsing.
- General correction of arbitrary English or French prose.
- Stylistic or register judgments that are not encoded in the exercise.

When the answer is grammatical but too different from the accepted translations
to evaluate reliably, the result must be `review`, not a confident claim that the
answer is wrong.

---

## 2. Data Model

Use an exercise table and a separate reference table. A single canonical answer
is insufficient because translation is one-to-many.

### `sentence_exercises`

```sql
CREATE TABLE sentence_exercises (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  source_lang     TEXT NOT NULL CHECK (source_lang IN ('fa', 'en')),
  target_lang     TEXT NOT NULL CHECK (target_lang IN ('en', 'fr')),
  source_text     TEXT NOT NULL CHECK (char_length(btrim(source_text)) > 0),
  instruction     TEXT,
  level           TEXT NOT NULL DEFAULT 'intermediate'
                  CHECK (level IN ('elementary', 'intermediate', 'advanced')),
  category        TEXT NOT NULL DEFAULT 'other',
  tags            TEXT[] NOT NULL DEFAULT '{}',
  grammar_targets TEXT[] NOT NULL DEFAULT '{}',
  checker_config  JSONB NOT NULL DEFAULT '{}',
  status          TEXT NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'published', 'archived')),
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (source_lang = 'fa' AND target_lang IN ('en', 'fr'))
    OR (source_lang = 'en' AND target_lang = 'fr')
  )
);
```

`instruction` constrains otherwise ambiguous prompts, for example “use the passé
composé” or “use a formal register.” `grammar_targets` enables rules that require
knowledge of the intended construction.

### `sentence_references`

```sql
CREATE TABLE sentence_references (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  exercise_id     UUID NOT NULL REFERENCES sentence_exercises(id)
                  ON DELETE CASCADE,
  target_text     TEXT NOT NULL CHECK (char_length(btrim(target_text)) > 0),
  normalized_text TEXT NOT NULL,
  is_primary      BOOLEAN NOT NULL DEFAULT false,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (exercise_id, normalized_text)
);
```

- Every published exercise must have at least one reference.
- Prefer two or more references whenever natural wording or contraction varies.
- Exactly one reference should be marked primary.
- Reference text is never returned before submission.

### `user_sentence_attempts`

```sql
CREATE TABLE user_sentence_attempts (
  id                   UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id              UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exercise_id          UUID NOT NULL REFERENCES sentence_exercises(id),
  matched_reference_id UUID REFERENCES sentence_references(id) ON DELETE SET NULL,
  user_answer          TEXT NOT NULL CHECK (char_length(btrim(user_answer)) > 0),
  score                SMALLINT NOT NULL CHECK (score BETWEEN 0 AND 100),
  verdict              TEXT NOT NULL
                       CHECK (verdict IN ('accepted', 'needs_revision', 'review')),
  feedback             JSONB NOT NULL,
  checker_version      TEXT NOT NULL,
  completed_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Indexes and security

- Index published exercises by `(source_lang, target_lang, level, status)`.
- Index references by `exercise_id`.
- Index attempts by `(user_id, completed_at DESC)`.
- Enable RLS on all three tables.
- Authenticated users may read published exercises and their references only
  through server endpoints.
- Users may read and insert only their own attempts.
- Only admins may create, update, import, publish, archive, or delete exercises.
- Use a trigger to maintain `updated_at`.

---

## 3. Sentence Checker

All checking code lives under `src/lib/sentence-checker/`. Algorithms are pure
functions except for the API layer that loads exercises and saves attempts.

### Directory structure

```text
src/lib/sentence-checker/
├── index.ts
├── types.ts
├── normalize.ts
├── tokenizer.ts
├── levenshtein.ts
├── align.ts
├── reference-selector.ts
├── grammar/
│   ├── index.ts
│   ├── en.ts
│   └── fr.ts
├── dictionaries/
│   ├── en.ts
│   └── fr.ts
├── score.ts
└── feedback.ts
```

### 3.1 Pipeline

```text
validate answer
→ normalize while preserving original spans
→ tokenize for the target language
→ run independent minimal grammar rules
→ align answer against every accepted reference
→ choose the lowest-cost reference
→ classify writing and translation differences
→ deduplicate overlapping issues
→ score components and select verdict
→ build user-facing feedback
```

Grammar rules inspect the user's sentence first. Reference alignment helps
evaluate translation coverage and can confirm a correction, but it is not the
grammar engine itself.

### 3.2 Normalization and tokenization

Normalization must:

- Apply Unicode NFC.
- Normalize whitespace and typographic apostrophe variants.
- Compare case-insensitively while preserving capitalization differences.
- Preserve French accents as meaningful writing features.
- Preserve original character offsets for highlighting.
- Keep lexical tokens, punctuation, and apostrophes distinguishable.

French tokenization must handle elisions such as `j'ai`, `l'homme`, `qu'il`, and
`n'est` consistently. Hyphenated forms such as `est-ce` remain traceable to their
original span.

```typescript
interface Token {
  surface: string
  normalized: string
  kind: "word" | "punctuation"
  start: number
  end: number
}
```

### 3.3 Reference alignment

Use weighted Wagner-Fischer dynamic programming rather than greedy word matching.
Supported operations are match, substitution, insertion, deletion, and optional
adjacent transposition.

Substitution cost considers:

1. exact normalized equality;
2. case-only or accent-only difference;
3. length-aware Levenshtein similarity;
4. known inflectional relationship from a reviewed dictionary;
5. otherwise, full substitution cost.

Do not use generic suffix stripping: it can incorrectly equate different tense,
person, gender, or number forms.

Run alignment against every reference and select the smallest normalized cost.
Use deterministic tie-breaking: primary reference, then reference ID.

```typescript
type DiffKind =
  | "correct"
  | "capitalization"
  | "accent"
  | "spelling"
  | "substitution"
  | "missing"
  | "extra"
  | "transposition"
```

### 3.4 Minimal grammar correction

The grammar engine must produce corrections independently of exact translation
matching. Rules operate only where token patterns and bundled dictionaries provide
high confidence. Ambiguous findings are omitted or returned as warnings.

#### English v1 rules

- Sentence-initial capitalization and terminal punctuation.
- `a` versus `an` using the following word's known pronunciation exceptions.
- Present-tense subject-verb agreement for explicit subject pronouns:
  `I/you/we/they` versus `he/she/it`.
- Forms of `be`: `I am`, `you/we/they are`, `he/she/it is`.
- `do/does/did` followed by a base-form verb in simple questions and negatives.
- Common irregular past forms from a reviewed dictionary.
- Simple plural agreement after explicit numbers and `many`.

#### French v1 rules

- Sentence-initial capitalization and terminal punctuation.
- Subject-verb agreement for explicit subject pronouns and known conjugations.
- Definite and indefinite article gender/number for nouns in the bundled lexicon.
- Adjective gender/number agreement for common regular adjectives and reviewed
  irregular forms.
- Required contractions: `à + le → au`, `à + les → aux`,
  `de + le → du`, and `de + les → des`.
- Elision before a vowel or mute `h` for supported forms such as `le/la → l'`
  and `je → j'`.
- Written `ne ... pas` placement around a recognized finite verb when negation is
  an exercise target.
- Passé composé auxiliary choice only for verbs explicitly listed as taking
  `être`, including supported reflexive forms.

#### Rule contract

```typescript
interface GrammarContext {
  lang: "en" | "fr"
  tokens: Token[]
  grammarTargets: string[]
}

interface GrammarIssue {
  ruleId: string
  category:
    | "agreement"
    | "article"
    | "verb_form"
    | "contraction"
    | "word_order"
    | "capitalization"
    | "punctuation"
  severity: "error" | "warning"
  confidence: number
  messageKey: string
  params: Record<string, string>
  suggestion: string
  start: number
  end: number
}

interface GrammarRule {
  id: string
  lang: "en" | "fr"
  check(context: GrammarContext): GrammarIssue[]
}
```

Only issues above a documented confidence threshold are shown. If a grammar issue
describes the same edit as an alignment difference, feedback and scoring count it
once.

### 3.5 Checker result

```typescript
interface SentenceFeedback {
  score: number
  verdict: "accepted" | "needs_revision" | "review"
  matchedReferenceId: string | null
  componentScores: {
    translation: number
    grammar: number
    spelling: number
    mechanics: number
  }
  differences: WordDiff[]
  grammarIssues: GrammarIssue[]
  summary: string
  acceptedAnswer: string
  otherAcceptedAnswers: string[]
}
```

Use “accepted answer,” not “the correct answer,” because more than one translation
may be valid.

### 3.6 Scoring and verdicts

Calculate normalized component scores:

```text
overall =
  translation coverage × 0.50
  + grammar × 0.30
  + spelling × 0.15
  + mechanics × 0.05
```

- Score against all references and keep the best result.
- Never penalize one edit in more than one component.
- Grammar penalties scale by severity and confidence.
- Round only the final score and clamp it to `0..100`.
- Calibrate thresholds using the gold test corpus.

Initial verdict policy:

- `accepted`: score at or above 85 and no high-confidence grammar error.
- `needs_revision`: recognizable translation with actionable errors.
- `review`: grammar may be acceptable, but translation coverage is too uncertain
  because the wording differs substantially from all references.

These thresholds are configuration, not hard-coded rule logic.

---

## 4. API

### `GET /api/sentences/next`

Query parameters:

- `source_lang`
- `target_lang`
- `level` (optional)
- `category` (optional)
- `exclude` (optional, capped list of exercise IDs)

The endpoint:

- requires authentication;
- validates one of the three supported language pairs;
- queries only published exercises;
- prefers unseen or previously weak exercises;
- returns a documented empty state when no exercise matches;
- never returns reference answers.

```typescript
{
  id: string
  sourceLang: "fa" | "en"
  targetLang: "en" | "fr"
  sourceText: string
  instruction: string | null
  level: "elementary" | "intermediate" | "advanced"
}
```

### `POST /api/sentences/check`

Body:

```typescript
{
  exerciseId: string
  userAnswer: string
  requestId: string
}
```

The endpoint:

- requires authentication;
- validates UUIDs and an answer length of `1..500` characters after trimming;
- loads a published exercise and all its references;
- runs the checker on the server;
- saves the versioned attempt;
- treats `requestId` as an idempotency key so client retries do not create
  duplicate attempts;
- applies an appropriate per-user rate limit before public deployment.

The response contains the attempt ID and `SentenceFeedback`. Accepted references
may be revealed only after submission.

### `POST /api/sentences/import`

- Admin-only via the existing `requireAdmin()` helper.
- Accept CSV or JSON with exercises and one or more references.
- Validate the full batch and report row-level errors.
- Support `dryRun: true`.
- Reject unsupported pairs and duplicate normalized references.
- Cap payload size and row count.
- Import as `draft`; publishing is a separate admin action.

### `GET /api/sentences/history`

- Requires authentication.
- Returns only the current user's attempts.
- Uses cursor pagination ordered by `(completed_at, id)`.

---

## 5. Frontend

### `/sentences`

The page has these explicit states:

1. `setup`
2. `loading`
3. `active`
4. `submitting`
5. `feedback`
6. `empty`
7. `error`

#### Setup

- One translation-pair selector containing the three supported pairs.
- Optional level and category filters.
- Start button.

#### Active exercise

- Source sentence card with `lang` and direction metadata.
- Farsi prompts use `dir="rtl"`; answer direction follows the target language.
- Optional instruction displayed prominently.
- Textarea with IME-safe keyboard submission.
- Duplicate submissions disabled while a request is pending.

#### Feedback

- Overall and component scores.
- Verdict text that does not depend on color alone.
- Aligned word differences with accessible labels.
- Grammar corrections with explanations and highlighted spans.
- Primary accepted answer and optionally other accepted answers.
- “Try again” and “Next” actions.
- Neutral wording for `review`: the system could not confidently evaluate the
  alternative, rather than declaring it incorrect.

Components:

```text
src/components/sentences/
├── TranslationPairPicker.tsx
├── SentencePrompt.tsx
├── AnswerInput.tsx
├── FeedbackPanel.tsx
├── WordDiffDisplay.tsx
├── GrammarIssuesList.tsx
└── AcceptedAnswers.tsx
```

Add “Sentences” to `mainNavLinks` in `Navbar.tsx` and add `/sentences` to
`protectedPaths` in `src/proxy.js`.

The history page remains a post-v1 enhancement.

---

## 6. Content Requirements

Every published exercise must have:

- A natural and sufficiently constrained source prompt.
- At least one fluent reference; multiple references where wording naturally
  varies.
- A declared level and learning objective.
- An instruction when tense, register, or construction matters.
- Grammar targets only when the sentence is suitable for those rules.
- Review by a proficient target-language speaker.

Seed content should be organized by learning objective and difficulty. The target
for the prototype is at least 50 reviewed exercises per pair, but content quality
is a release requirement and the row count is not.

---

## 7. Testing and Quality Gates

Add a TypeScript test runner before implementing the checker.

### Unit and property tests

- Unicode normalization, whitespace, case, apostrophes, and accents.
- English and French tokenization with preserved offsets.
- Levenshtein edge cases and length-sensitive thresholds.
- Alignment with repeated words, insertions, deletions, and transpositions.
- Best-reference selection and deterministic tie-breaking.
- Positive and negative fixtures for every grammar rule.
- No duplicate feedback or double penalties.
- Score bounds and monotonicity.

### Gold corpus

For every translation pair, maintain fixtures containing:

- accepted translations, including alternative wordings;
- answers with one isolated grammar error;
- answers with spelling and accent errors;
- meaning-changing substitutions;
- grammatical alternatives that should produce `review`, not false correction.

### API and UI tests

- Authentication, authorization, validation, and RLS.
- Admin-only import, dry run, duplicates, and transactional failure.
- Empty exercise sets and idempotent check retries.
- Loading/error states, keyboard input, RTL prompts, and accessible feedback.

### Release gates

- All curated accepted answers receive `accepted`.
- No known valid alternative is confidently labeled ungrammatical.
- Every displayed grammar correction has a passing positive and negative fixture.
- Migration and RLS tests pass.
- Lint, tests, and production build pass.

---

## 8. Implementation Order

| Step | Deliverable |
|---|---|
| 1 | Freeze the v1 grammar rules, language pairs, types, and verdict semantics |
| 2 | Add test infrastructure and a small gold corpus for all three pairs |
| 3 | Add migration, indexes, constraints, trigger, and RLS policies |
| 4 | Implement normalization and English/French tokenization |
| 5 | Implement Levenshtein and weighted sequence alignment |
| 6 | Implement multi-reference selection and translation coverage |
| 7 | Implement the minimal English grammar rules with fixtures |
| 8 | Implement the minimal French grammar rules with fixtures |
| 9 | Implement deduplication, scoring, verdicts, and feedback |
| 10 | Build the admin-only dry-run import and seed draft exercises |
| 11 | Build and test `next`, `check`, and history APIs |
| 12 | Build the learner page and accessible feedback components |
| 13 | Add navbar and proxy entries |
| 14 | Review content, calibrate thresholds, publish the initial exercises |

---

## 9. Future Enhancements

- More grammar rules added only with reviewed fixtures.
- Expanded lexical and conjugation dictionaries.
- Spaced repetition using the existing SM-2 implementation.
- Audio pronunciation.
- Multi-turn dialogue context.
- Human review of `review` verdicts.
- Community-contributed sentences with moderation.
- Optional local NLP library or external language service if deterministic rule
  coverage becomes insufficient.
