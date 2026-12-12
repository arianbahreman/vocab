import type { CreateLexicalForm, LexicalForm, Locale } from "../domain/form.ts";

export interface VocabularyRepository {
  createConcept(input: { id?: string; stableKey?: string }): Promise<string>;
  getConceptIdByStableKey(stableKey: string): Promise<string | null>;
  createForm(input: CreateLexicalForm): Promise<LexicalForm>;
  getFormById(id: string): Promise<LexicalForm | null>;
  searchForms(input: { locale: Locale; query?: string; limit?: number; offset?: number }): Promise<LexicalForm[]>;
  browseForms(input: { locale: Locale; query?: string; partOfSpeech?: LexicalForm["partOfSpeech"] }): Promise<LexicalForm[]>;
}
