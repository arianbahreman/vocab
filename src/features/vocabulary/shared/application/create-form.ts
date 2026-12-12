import type { CreateLexicalForm, LexicalForm } from "../domain/form.ts";
import { validateLexicalForm } from "../domain/validation.ts";
import type { VocabularyRepository } from "./repository.ts";

export async function createLexicalForm(repository: VocabularyRepository, input: CreateLexicalForm): Promise<LexicalForm> {
  validateLexicalForm(input);
  return repository.createForm(input);
}
