import { isLocale } from "./locale.ts";
import type { CreateLexicalForm, FormLocalization, Locale } from "./form.ts";
import { VocabularyValidationError } from "./errors.ts";
import { validateNounDetails } from "../../../nouns/schema.ts";
import { validateVerbDetails } from "../../../verbs/schema.ts";
import { validateAdjectiveDetails } from "../../../adjectives/schema.ts";
import { validatePhraseDetails } from "../../../phrases/schema.ts";

export { VocabularyValidationError };

const hasText = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

export function validateLocalization(value: FormLocalization): void {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new VocabularyValidationError("Each localization must be an object.");
  }
  if (!isLocale(value.locale)) throw new VocabularyValidationError(`Unsupported localization locale: ${value.locale}`);
  if (!hasText(value.headword) || !hasText(value.definition)) {
    throw new VocabularyValidationError("Each localization needs a headword and definition.");
  }
}

export function validateLexicalForm(input: CreateLexicalForm): void {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new VocabularyValidationError("A lexical form must be an object.");
  }
  if (!hasText(input.conceptId)) throw new VocabularyValidationError("conceptId is required.");
  if (!isLocale(input.locale)) throw new VocabularyValidationError(`Unsupported locale: ${input.locale}`);
  if (!hasText(input.lemma)) throw new VocabularyValidationError("lemma is required.");
  if (!["verb", "adjective", "noun", "phrase"].includes(input.partOfSpeech)) {
    throw new VocabularyValidationError("Unsupported part of speech.");
  }
  if (input.status !== undefined && input.status !== "draft" && input.status !== "published") {
    throw new VocabularyValidationError("Unsupported content status.");
  }
  if (!Array.isArray(input.localizations)) throw new VocabularyValidationError("localizations must be an array.");
  const localizedLocales = new Set<Locale>();
  input.localizations.forEach((localization) => {
    validateLocalization(localization);
    if (localizedLocales.has(localization.locale)) {
      throw new VocabularyValidationError(`Duplicate localization for ${localization.locale}.`);
    }
    localizedLocales.add(localization.locale);
  });
  if ((input.status ?? "draft") === "published") {
    for (const locale of ["en", "fr", "zh-Hans"] as const) {
      if (!localizedLocales.has(locale)) throw new VocabularyValidationError(`Published forms need a ${locale} localization.`);
    }
    if (!input.details) throw new VocabularyValidationError(`Published ${input.partOfSpeech} forms need grammar details.`);
  }
  if (input.details !== undefined) {
    if (input.partOfSpeech === "noun") validateNounDetails(input.details, input.locale, input.lemma);
    if (input.partOfSpeech === "verb") validateVerbDetails(input.details);
    if (input.partOfSpeech === "adjective") validateAdjectiveDetails(input.details);
    if (input.partOfSpeech === "phrase") validatePhraseDetails(input.details);
  }
}
