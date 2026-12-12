import { createLexicalForm } from "../../vocabulary/shared/application/create-form.ts";
import type { CreateLexicalForm, LexicalForm } from "../../vocabulary/shared/domain/form.ts";
import type { VocabularyRepository } from "../../vocabulary/shared/application/repository.ts";

export function createVerb(repository: VocabularyRepository, input: Extract<CreateLexicalForm, { partOfSpeech: "verb" }>): Promise<LexicalForm> {
  return createLexicalForm(repository, input);
}
