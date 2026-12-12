import type { Locale } from "../vocabulary/shared/domain/locale.ts";
import { assertDetailShape, assertEnum, assertText } from "../vocabulary/shared/domain/detail-validation.ts";
import { VocabularyValidationError } from "../vocabulary/shared/domain/errors.ts";
import type { NounDetails } from "./types.ts";

export function validateNounDetails(value: unknown, locale: Locale, lemma: string): asserts value is NounDetails {
  const details = assertDetailShape(value, ["gender", "pluralLemma", "countability", "measureWordNote", "definiteSingular", "definitePlural", "indefiniteSingular", "indefinitePlural"]);
  assertEnum(details, "gender", ["masculine", "feminine", "invariant", "unknown"]);
  assertEnum(details, "countability", ["countable", "uncountable", "both"]);
  assertEnum(details, "definiteSingular", ["le", "la", "l'", "none"]);
  assertEnum(details, "definitePlural", ["les", "none"]);
  assertEnum(details, "indefiniteSingular", ["un", "une", "none"]);
  assertEnum(details, "indefinitePlural", ["des", "none"]);
  assertText(details, ["pluralLemma", "measureWordNote"]);
  if (locale !== "fr" && ["definiteSingular", "definitePlural", "indefiniteSingular", "indefinitePlural"].some((key) => details[key] != null)) {
    throw new VocabularyValidationError("French article fields can only be set on French nouns.");
  }
  if (details.definiteSingular === "l'" && !/^[aeiouyhàâäéèêëîïôöùûüÿœæ]/iu.test(lemma.trim())) {
    throw new VocabularyValidationError("The French l' article requires a lemma beginning with a vowel or h.");
  }
}
