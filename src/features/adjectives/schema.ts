import { assertDetailShape, assertText } from "../vocabulary/shared/domain/detail-validation.ts";

export function validateAdjectiveDetails(value: unknown): void {
  const details = assertDetailShape(value, ["comparative", "superlative", "irregularity"]);
  assertText(details, ["comparative", "superlative", "irregularity"]);
}
