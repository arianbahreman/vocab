import { randomUUID } from "node:crypto";
import type { Client, InValue } from "@libsql/client";
import type { CreateLexicalForm, FormLocalization, LexicalForm, Locale, NounDetails, VerbDetails, AdjectiveDetails, PhraseDetails } from "../../domain/form.ts";
import { normalizeSearchText } from "../../domain/locale.ts";
import { validateLexicalForm } from "../../domain/validation.ts";
import type { VocabularyRepository } from "../../application/repository.ts";

type Row = Record<string, unknown>;
const val = (value: unknown): InValue => (value === undefined ? null : value as InValue);
const asString = (value: unknown) => String(value ?? "");
const parseObject = <T>(value: unknown): T | undefined => value == null ? undefined : JSON.parse(String(value)) as T;

export class LibsqlVocabularyRepository implements VocabularyRepository {
  private readonly client: Client;

  constructor(client: Client) {
    this.client = client;
  }

  async createConcept(input: { id?: string; stableKey?: string }): Promise<string> {
    const id = input.id ?? randomUUID();
    await this.client.execute({
      sql: "INSERT INTO vocabulary_concept (id, stable_key) VALUES (?, ?)",
      args: [id, input.stableKey ?? null],
    });
    return id;
  }

  async getConceptIdByStableKey(stableKey: string): Promise<string | null> {
    const result = await this.client.execute({ sql: "SELECT id FROM vocabulary_concept WHERE stable_key = ?", args: [stableKey] });
    return result.rows[0]?.id == null ? null : String(result.rows[0].id);
  }

  async createForm(input: CreateLexicalForm): Promise<LexicalForm> {
    validateLexicalForm(input);
    const id = input.id ?? randomUUID();
    const now = new Date().toISOString();
    const statements: { sql: string; args: InValue[] }[] = [
      { sql: "INSERT INTO lexical_form (id, concept_id, locale, part_of_speech, lemma, search_lemma, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?)", args: [id, input.conceptId, input.locale, input.partOfSpeech, input.lemma, normalizeSearchText(input.lemma, input.locale), now, now] },
      ...input.localizations.map((localization) => ({
        sql: "INSERT INTO form_localization (lexical_form_id, locale, headword, definition, usage_note, example_text) VALUES (?, ?, ?, ?, ?, ?)",
        args: [id, localization.locale, localization.headword, localization.definition, val(localization.usageNote), val(localization.exampleText)],
      })),
    ];
    if (input.partOfSpeech === "noun" && input.details) {
      const details = input.details as NounDetails;
      statements.push({ sql: "INSERT INTO noun_details (lexical_form_id, gender, plural_lemma, countability, measure_word_note, definite_singular, definite_plural, indefinite_singular, indefinite_plural) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", args: [id, val(details.gender), val(details.pluralLemma), val(details.countability), val(details.measureWordNote), val(details.definiteSingular), val(details.definitePlural), val(details.indefiniteSingular), val(details.indefinitePlural)] });
    }
    if (input.partOfSpeech === "verb" && input.details) {
      const details = input.details as VerbDetails;
      statements.push({ sql: "INSERT INTO verb_details (lexical_form_id, infinitive, auxiliary, transitivity, principal_parts) VALUES (?, ?, ?, ?, ?)", args: [id, val(details.infinitive), val(details.auxiliary), val(details.transitivity), JSON.stringify(details.principalParts ?? {})] });
    }
    if (input.partOfSpeech === "adjective" && input.details) {
      const details = input.details as AdjectiveDetails;
      statements.push({ sql: "INSERT INTO adjective_details (lexical_form_id, comparative, superlative, irregularity) VALUES (?, ?, ?, ?)", args: [id, val(details.comparative), val(details.superlative), val(details.irregularity)] });
    }
    if (input.partOfSpeech === "phrase" && input.details) {
      const details = input.details as PhraseDetails;
      statements.push({ sql: "INSERT INTO phrase_details (lexical_form_id, subtype, literal_meaning, is_fixed) VALUES (?, ?, ?, ?)", args: [id, val(details.subtype), val(details.literalMeaning), details.fixed == null ? null : details.fixed ? 1 : 0] });
    }
    if (input.status === "published") {
      statements.push({ sql: "UPDATE lexical_form SET status = 'published', updated_at = ? WHERE id = ?", args: [now, id] });
    }
    await this.client.batch(statements, "write");
    const result = await this.getFormById(id);
    if (!result) throw new Error("Created vocabulary form could not be reloaded.");
    return result;
  }

  async getFormById(id: string): Promise<LexicalForm | null> {
    const result = await this.client.execute({
      sql: `SELECT f.*, n.lexical_form_id AS noun_detail_id, n.gender, n.plural_lemma, n.countability, n.measure_word_note, n.definite_singular, n.definite_plural, n.indefinite_singular, n.indefinite_plural,
        v.lexical_form_id AS verb_detail_id, v.infinitive, v.auxiliary, v.transitivity, v.principal_parts,
        a.lexical_form_id AS adjective_detail_id, a.comparative, a.superlative, a.irregularity, p.lexical_form_id AS phrase_detail_id, p.subtype, p.literal_meaning, p.is_fixed
        FROM lexical_form f LEFT JOIN noun_details n ON n.lexical_form_id = f.id
        LEFT JOIN verb_details v ON v.lexical_form_id = f.id LEFT JOIN adjective_details a ON a.lexical_form_id = f.id
        LEFT JOIN phrase_details p ON p.lexical_form_id = f.id WHERE f.id = ?`,
      args: [id],
    });
    const row = result.rows[0] as Row | undefined;
    return row ? this.hydrate(row) : null;
  }

  async searchForms(input: { locale: Locale; query?: string; limit?: number; offset?: number }): Promise<LexicalForm[]> {
    const limit = Math.max(1, Math.min(input.limit ?? 50, 100));
    const offset = Math.max(0, input.offset ?? 0);
    const query = input.query?.trim();
    let where = "f.locale = ?";
    const args: InValue[] = [input.locale];
    if (query) {
      where += " AND f.search_lemma LIKE ?";
      args.push(`%${escapeLike(normalizeSearchText(query, input.locale))}%`);
    }
    args.push(limit, offset);
    const result = await this.client.execute({
      sql: `SELECT f.*, n.lexical_form_id AS noun_detail_id, n.gender, n.plural_lemma, n.countability, n.measure_word_note, n.definite_singular, n.definite_plural, n.indefinite_singular, n.indefinite_plural,
        v.lexical_form_id AS verb_detail_id, v.infinitive, v.auxiliary, v.transitivity, v.principal_parts,
        a.lexical_form_id AS adjective_detail_id, a.comparative, a.superlative, a.irregularity, p.lexical_form_id AS phrase_detail_id, p.subtype, p.literal_meaning, p.is_fixed
        FROM lexical_form f LEFT JOIN noun_details n ON n.lexical_form_id = f.id
        LEFT JOIN verb_details v ON v.lexical_form_id = f.id LEFT JOIN adjective_details a ON a.lexical_form_id = f.id
        LEFT JOIN phrase_details p ON p.lexical_form_id = f.id WHERE ${where} ORDER BY f.lemma LIMIT ? OFFSET ?`,
      args,
    });
    const rows = result.rows as unknown as Row[];
    const forms = await Promise.all(rows.map((row) => this.hydrate(row)));
    return forms;
  }

  async browseForms(input: { locale: Locale; query?: string; partOfSpeech?: LexicalForm["partOfSpeech"] }): Promise<LexicalForm[]> {
    const query = input.query?.trim();
    const where = ["f.locale = ?"];
    const args: InValue[] = [input.locale];
    if (query) {
      where.push("f.search_lemma LIKE ? ESCAPE '\\'");
      args.push(`%${escapeLike(normalizeSearchText(query, input.locale))}%`);
    }
    if (input.partOfSpeech) {
      where.push("f.part_of_speech = ?");
      args.push(input.partOfSpeech);
    }
    const result = await this.client.execute({
      sql: `SELECT f.*, n.lexical_form_id AS noun_detail_id, n.gender, n.plural_lemma, n.countability, n.measure_word_note, n.definite_singular, n.definite_plural, n.indefinite_singular, n.indefinite_plural,
        v.lexical_form_id AS verb_detail_id, v.infinitive, v.auxiliary, v.transitivity, v.principal_parts,
        a.lexical_form_id AS adjective_detail_id, a.comparative, a.superlative, a.irregularity, p.lexical_form_id AS phrase_detail_id, p.subtype, p.literal_meaning, p.is_fixed
        FROM lexical_form f LEFT JOIN noun_details n ON n.lexical_form_id = f.id
        LEFT JOIN verb_details v ON v.lexical_form_id = f.id LEFT JOIN adjective_details a ON a.lexical_form_id = f.id
        LEFT JOIN phrase_details p ON p.lexical_form_id = f.id WHERE ${where.join(" AND ")} ORDER BY f.lemma`,
      args,
    });
    const rows = result.rows as unknown as Row[];
    return Promise.all(rows.map((row) => this.hydrate(row)));
  }

  private async hydrate(row: Row): Promise<LexicalForm> {
    const localizations = await this.client.execute({
      sql: "SELECT locale, headword, definition, usage_note, example_text FROM form_localization WHERE lexical_form_id = ? ORDER BY locale",
      args: [asString(row.id)],
    });
    const pos = asString(row.part_of_speech);
    let details: LexicalForm["details"];
    if (pos === "noun" && row.noun_detail_id != null) details = { gender: row.gender as never, pluralLemma: row.plural_lemma as string | undefined, countability: row.countability as never, measureWordNote: row.measure_word_note as string | undefined, definiteSingular: row.definite_singular as never, definitePlural: row.definite_plural as never, indefiniteSingular: row.indefinite_singular as never, indefinitePlural: row.indefinite_plural as never };
    if (pos === "verb" && row.verb_detail_id != null) details = { infinitive: row.infinitive as string | undefined, auxiliary: row.auxiliary as never, transitivity: row.transitivity as never, principalParts: parseObject(row.principal_parts) };
    if (pos === "adjective" && row.adjective_detail_id != null) details = { comparative: row.comparative as string | undefined, superlative: row.superlative as string | undefined, irregularity: row.irregularity as string | undefined };
    if (pos === "phrase" && row.phrase_detail_id != null) details = { subtype: row.subtype as string | undefined, literalMeaning: row.literal_meaning as string | undefined, fixed: row.is_fixed == null ? undefined : Number(row.is_fixed) === 1 };
    return {
      id: asString(row.id), conceptId: asString(row.concept_id), locale: asString(row.locale) as Locale,
      partOfSpeech: pos as LexicalForm["partOfSpeech"], lemma: asString(row.lemma), status: asString(row.status) as LexicalForm["status"],
      details,
      localizations: (localizations.rows as unknown as Row[]).map((localization) => ({ locale: asString(localization.locale) as Locale, headword: asString(localization.headword), definition: asString(localization.definition), usageNote: localization.usage_note == null ? undefined : asString(localization.usage_note), exampleText: localization.example_text == null ? undefined : asString(localization.example_text) } as FormLocalization)),
      createdAt: asString(row.created_at), updatedAt: asString(row.updated_at),
    } as LexicalForm;
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/gu, "\\$&");
}
