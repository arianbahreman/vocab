import { createLexicalForm } from "../../vocabulary/shared/application/create-form.ts";
import type { CreateLexicalForm, LexicalForm } from "../../vocabulary/shared/domain/form.ts";
import type { VocabularyRepository } from "../../vocabulary/shared/application/repository.ts";

export function createAdjective(repository: VocabularyRepository, input: Extract<CreateLexicalForm, { partOfSpeech: "adjective" }>): Promise<LexicalForm> {
  return createLexicalForm(repository, input);
}
