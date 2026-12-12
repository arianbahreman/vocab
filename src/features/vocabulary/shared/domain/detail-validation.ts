import { VocabularyValidationError } from "./errors.ts";

export function assertDetailShape(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new VocabularyValidationError("Grammar details must be an object.");
  }
  const details = value as Record<string, unknown>;
  const extra = Object.keys(details).filter((key) => !allowed.includes(key));
  if (extra.length) throw new VocabularyValidationError(`Unsupported grammar fields: ${extra.join(", ")}.`);
  return details;
}

export function assertEnum(details: Record<string, unknown>, key: string, allowed: readonly string[]): void {
  const value = details[key];
  if (value !== undefined && value !== null && (typeof value !== "string" || !allowed.includes(value))) {
    throw new VocabularyValidationError(`Invalid ${key} grammar value.`);
  }
}

export function assertText(details: Record<string, unknown>, keys: readonly string[]): void {
  for (const key of keys) {
    const value = details[key];
    if (value !== undefined && value !== null && typeof value !== "string") {
      throw new VocabularyValidationError(`${key} must be text.`);
    }
  }
}
