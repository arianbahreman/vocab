import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CreateLexicalForm,
  FormLocalization,
  LexicalForm,
  Locale,
  NounDetails,
  VerbDetails,
  AdjectiveDetails,
  PhraseDetails,
} from "../../domain/form.ts";
import { normalizeSearchText } from "../../domain/locale.ts";
import { validateLexicalForm } from "../../domain/validation.ts";
import type { VocabularyRepository } from "../../application/repository.ts";

// PostgREST has no multi-table transaction via supabase-js, so createForm
// performs sequential inserts and compensates (deletes the lexical_form,
// cascading to children) on any failure. See createForm below.

type Row = Record<string, unknown>;

const FORM_SELECT = [
  "id, concept_id, locale, part_of_speech, lemma, search_lemma, status, created_at, updated_at",
  "form_localization (lexical_form_id, locale, headword, definition, usage_note, example_text)",
  "noun_details (lexical_form_id, gender, plural_lemma, countability, measure_word_note, definite_singular, definite_plural, indefinite_singular, indefinite_plural)",
  "verb_details (lexical_form_id, infinitive, auxiliary, transitivity, principal_parts)",
  "adjective_details (lexical_form_id, comparative, superlative, irregularity)",
  "phrase_details (lexical_form_id, subtype, literal_meaning, is_fixed)",
].join(", ");

const val = <T>(value: T | undefined): T | null => (value === undefined ? null : value);
const asString = (value: unknown): string => String(value ?? "");
const asOptionalString = (value: unknown): string | undefined =>
  value == null ? undefined : String(value);

function asOptional<T>(value: unknown): T | undefined {
  return value == null ? undefined : (value as T);
}

// PostgREST embeds a one-to-one relation as an object, but be defensive and
// accept an array with 0-or-1 rows as well.
function firstRow(value: unknown): Row | undefined {
  if (Array.isArray(value)) {
    const row = value[0];
    return row && typeof row === "object" ? (row as Row) : undefined;
  }
  return value && typeof value === "object" ? (value as Row) : undefined;
}

function parsePrincipalParts(value: unknown): Record<string, string> | undefined {
  if (value == null) return undefined;
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : undefined;
    } catch {
      return undefined;
    }
  }
  return typeof value === "object" ? (value as Record<string, string>) : undefined;
}

function toIsoString(value: unknown): string {
  const raw = String(value ?? "");
  const time = Date.parse(raw);
  return Number.isNaN(time) ? raw : new Date(time).toISOString();
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/gu, "\\$&");
}

function assertNoError(
  error: { message: string; code?: string; details?: string; hint?: string } | null,
  operation: string,
): void {
  if (error) {
    const suffix = error.code ? ` (code ${error.code})` : "";
    throw new Error(`Supabase ${operation} failed: ${error.message}${suffix}`);
  }
}

export class SupabaseVocabularyRepository implements VocabularyRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async createConcept(input: { id?: string; stableKey?: string }): Promise<string> {
    const id = input.id ?? randomUUID();
    const { data, error } = await this.client
      .from("vocabulary_concept")
      .insert({ id, stable_key: input.stableKey ?? null })
      .select("id")
      .single();
    assertNoError(error, "insert into vocabulary_concept");
    return String((data as unknown as Row).id);
  }

  async getConceptIdByStableKey(stableKey: string): Promise<string | null> {
    const { data, error } = await this.client
      .from("vocabulary_concept")
      .select("id")
      .eq("stable_key", stableKey)
      .maybeSingle();
    assertNoError(error, "select from vocabulary_concept by stable_key");
    return data == null ? null : String((data as unknown as Row).id);
  }

  async createForm(input: CreateLexicalForm): Promise<LexicalForm> {
    validateLexicalForm(input);
    const id = input.id ?? randomUUID();
    const now = new Date().toISOString();
    // Only compensate (delete) if THIS call actually inserted the row.
    // If the lexical_form insert itself fails (e.g. duplicate PK for a
    // caller-supplied id), the row belongs to someone else and must not
    // be deleted.
    let inserted = false;
    try {
      const { error: formError } = await this.client.from("lexical_form").insert({
        id,
        concept_id: input.conceptId,
        locale: input.locale,
        part_of_speech: input.partOfSpeech,
        lemma: input.lemma,
        search_lemma: normalizeSearchText(input.lemma, input.locale),
        status: "draft",
        created_at: now,
        updated_at: now,
      });
      assertNoError(formError, "insert into lexical_form");
      inserted = true;

      if (input.localizations.length > 0) {
        const { error } = await this.client.from("form_localization").insert(
          input.localizations.map((localization) => ({
            lexical_form_id: id,
            locale: localization.locale,
            headword: localization.headword,
            definition: localization.definition,
            usage_note: val(localization.usageNote),
            example_text: val(localization.exampleText),
          })),
        );
        assertNoError(error, "insert into form_localization");
      }

      if (input.partOfSpeech === "noun" && input.details) {
        const d = input.details as NounDetails;
        const { error } = await this.client.from("noun_details").insert({
          lexical_form_id: id,
          gender: val(d.gender),
          plural_lemma: val(d.pluralLemma),
          countability: val(d.countability),
          measure_word_note: val(d.measureWordNote),
          definite_singular: val(d.definiteSingular),
          definite_plural: val(d.definitePlural),
          indefinite_singular: val(d.indefiniteSingular),
          indefinite_plural: val(d.indefinitePlural),
        });
        assertNoError(error, "insert into noun_details");
      }
      if (input.partOfSpeech === "verb" && input.details) {
        const d = input.details as VerbDetails;
        const { error } = await this.client.from("verb_details").insert({
          lexical_form_id: id,
          infinitive: val(d.infinitive),
          auxiliary: val(d.auxiliary),
          transitivity: val(d.transitivity),
          // principal_parts is jsonb: pass the object, not a JSON string.
          principal_parts: d.principalParts ?? {},
        });
        assertNoError(error, "insert into verb_details");
      }
      if (input.partOfSpeech === "adjective" && input.details) {
        const d = input.details as AdjectiveDetails;
        const { error } = await this.client.from("adjective_details").insert({
          lexical_form_id: id,
          comparative: val(d.comparative),
          superlative: val(d.superlative),
          irregularity: val(d.irregularity),
        });
        assertNoError(error, "insert into adjective_details");
      }
      if (input.partOfSpeech === "phrase" && input.details) {
        const d = input.details as PhraseDetails;
        const { error } = await this.client.from("phrase_details").insert({
          lexical_form_id: id,
          subtype: val(d.subtype),
          literal_meaning: val(d.literalMeaning),
          is_fixed: val(d.fixed),
        });
        assertNoError(error, "insert into phrase_details");
      }

      if (input.status === "published") {
        const { error } = await this.client
          .from("lexical_form")
          .update({ status: "published", updated_at: now })
          .eq("id", id);
        assertNoError(error, "update lexical_form status to published");
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      if (!inserted) {
        // The lexical_form insert did not succeed, so this call owns no
        // row: never delete (it could be a pre-existing form, e.g. when a
        // caller-supplied id collides). Just surface the original error.
        throw cause instanceof Error ? cause : new Error(message);
      }
      // Compensating cleanup: PostgREST/supabase-js offers no multi-table
      // transaction, so delete the form (FK ON DELETE CASCADE removes any
      // localization/detail rows already written) to avoid orphans.
      const { error: cleanupError } = await this.client
        .from("lexical_form")
        .delete()
        .eq("id", id);
      if (cleanupError) {
        throw new Error(
          `${message} Compensation delete of lexical_form ${id} also failed: ${cleanupError.message}`,
        );
      }
      throw cause instanceof Error ? cause : new Error(message);
    }
    const result = await this.getFormById(id);
    if (!result) throw new Error("Created vocabulary form could not be reloaded.");
    return result;
  }

  async getFormById(id: string): Promise<LexicalForm | null> {
    const { data, error } = await this.client
      .from("lexical_form")
      .select(FORM_SELECT)
      .eq("id", id)
      .maybeSingle();
    assertNoError(error, "select from lexical_form by id");
    return data ? this.hydrate(data as unknown as Row) : null;
  }

  async searchForms(input: {
    locale: Locale;
    query?: string;
    limit?: number;
    offset?: number;
  }): Promise<LexicalForm[]> {
    const limit = Math.max(1, Math.min(input.limit ?? 50, 100));
    const offset = Math.max(0, input.offset ?? 0);
    const query = input.query?.trim();
    let builder = this.client
      .from("lexical_form")
      .select(FORM_SELECT)
      .eq("locale", input.locale);
    if (query) {
      builder = builder.ilike(
        "search_lemma",
        `%${escapeLike(normalizeSearchText(query, input.locale))}%`,
      );
    }
    const { data, error } = await builder
      .order("lemma", { ascending: true })
      .range(offset, offset + limit - 1);
    assertNoError(error, "search lexical_form");
    return ((data ?? []) as unknown as Row[]).map((row) => this.hydrate(row));
  }

  async browseForms(input: {
    locale: Locale;
    query?: string;
    partOfSpeech?: LexicalForm["partOfSpeech"];
  }): Promise<LexicalForm[]> {
    const query = input.query?.trim();
    const buildPage = (from: number, to: number) => {
      let builder = this.client
        .from("lexical_form")
        .select(FORM_SELECT)
        .eq("locale", input.locale);
      if (query) {
        builder = builder.ilike(
          "search_lemma",
          `%${escapeLike(normalizeSearchText(query, input.locale))}%`,
        );
      }
      if (input.partOfSpeech) {
        builder = builder.eq("part_of_speech", input.partOfSpeech);
      }
      return builder.order("lemma", { ascending: true }).range(from, to);
    };
    // PostgREST caps responses at the project max-rows (default 1000) with
    // no error, which would silently truncate. Page through all matches
    // until a short page signals the end (an exact-multiple total costs
    // one extra empty page).
    const pageSize = 1000;
    const rows: Row[] = [];
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await buildPage(offset, offset + pageSize - 1);
      assertNoError(error, "browse lexical_form");
      const page = (data ?? []) as unknown as Row[];
      rows.push(...page);
      if (page.length < pageSize) break;
    }
    return rows.map((row) => this.hydrate(row));
  }

  private hydrate(row: Row): LexicalForm {
    const pos = asString(row.part_of_speech);
    let details: LexicalForm["details"];

    const noun = firstRow(row.noun_details);
    if (pos === "noun" && noun) {
      details = {
        gender: asOptional(noun.gender),
        pluralLemma: asOptionalString(noun.plural_lemma),
        countability: asOptional(noun.countability),
        measureWordNote: asOptionalString(noun.measure_word_note),
        definiteSingular: asOptional(noun.definite_singular),
        definitePlural: asOptional(noun.definite_plural),
        indefiniteSingular: asOptional(noun.indefinite_singular),
        indefinitePlural: asOptional(noun.indefinite_plural),
      } as NounDetails;
    }
    const verb = firstRow(row.verb_details);
    if (pos === "verb" && verb) {
      details = {
        infinitive: asOptionalString(verb.infinitive),
        auxiliary: asOptional(verb.auxiliary),
        transitivity: asOptional(verb.transitivity),
        principalParts: parsePrincipalParts(verb.principal_parts),
      } as VerbDetails;
    }
    const adjective = firstRow(row.adjective_details);
    if (pos === "adjective" && adjective) {
      details = {
        comparative: asOptionalString(adjective.comparative),
        superlative: asOptionalString(adjective.superlative),
        irregularity: asOptionalString(adjective.irregularity),
      } as AdjectiveDetails;
    }
    const phrase = firstRow(row.phrase_details);
    if (pos === "phrase" && phrase) {
      details = {
        subtype: asOptionalString(phrase.subtype),
        literalMeaning: asOptionalString(phrase.literal_meaning),
        fixed: phrase.is_fixed == null ? undefined : Boolean(phrase.is_fixed),
      } as PhraseDetails;
    }

    const rawLocalizations = Array.isArray(row.form_localization)
      ? (row.form_localization as Row[])
      : [];
    // Matches the former ORDER BY locale on form_localization.
    const localizations = [...rawLocalizations]
      .sort((a, b) => asString(a.locale).localeCompare(asString(b.locale)))
      .map(
        (localization) =>
          ({
            locale: asString(localization.locale) as Locale,
            headword: asString(localization.headword),
            definition: asString(localization.definition),
            usageNote: asOptionalString(localization.usage_note),
            exampleText: asOptionalString(localization.example_text),
          }) as FormLocalization,
      );

    return {
      id: asString(row.id),
      conceptId: asString(row.concept_id),
      locale: asString(row.locale) as Locale,
      partOfSpeech: pos as LexicalForm["partOfSpeech"],
      lemma: asString(row.lemma),
      status: asString(row.status) as LexicalForm["status"],
      details,
      localizations,
      createdAt: toIsoString(row.created_at),
      updatedAt: toIsoString(row.updated_at),
    } as LexicalForm;
  }
}
