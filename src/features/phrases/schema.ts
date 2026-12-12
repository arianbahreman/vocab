import { assertDetailShape, assertText } from "../vocabulary/shared/domain/detail-validation.ts";
import { VocabularyValidationError } from "../vocabulary/shared/domain/errors.ts";

export function validatePhraseDetails(value: unknown): void {
  const details = assertDetailShape(value, ["subtype", "literalMeaning", "fixed"]);
  assertText(details, ["subtype", "literalMeaning"]);
  if (details.fixed !== undefined && details.fixed !== null && typeof details.fixed !== "boolean") {
    throw new VocabularyValidationError("fixed must be a boolean.");
  }
}
