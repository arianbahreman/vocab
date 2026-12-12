import { assertDetailShape, assertEnum, assertText } from "../vocabulary/shared/domain/detail-validation.ts";
import { VocabularyValidationError } from "../vocabulary/shared/domain/errors.ts";

export function validateVerbDetails(value: unknown): void {
  const details = assertDetailShape(value, ["infinitive", "auxiliary", "transitivity", "principalParts"]);
  assertEnum(details, "auxiliary", ["avoir", "être", "have", "be"]);
  assertEnum(details, "transitivity", ["transitive", "intransitive", "both"]);
  assertText(details, ["infinitive"]);
  if (details.principalParts !== undefined && (typeof details.principalParts !== "object" || details.principalParts === null || Array.isArray(details.principalParts) || Object.values(details.principalParts).some((part) => typeof part !== "string"))) {
    throw new VocabularyValidationError("principalParts must be an object containing text values.");
  }
}
