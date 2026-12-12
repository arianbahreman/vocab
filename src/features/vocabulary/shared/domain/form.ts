import type { Locale } from "./locale.ts";
import type { NounDetails } from "../../../nouns/types.ts";
import type { VerbDetails } from "../../../verbs/types.ts";
import type { AdjectiveDetails } from "../../../adjectives/types.ts";
import type { PhraseDetails } from "../../../phrases/types.ts";

export type { Locale } from "./locale.ts";

export type PartOfSpeech = "verb" | "adjective" | "noun" | "phrase";
export type ContentStatus = "draft" | "published";

export type { NounDetails, VerbDetails, AdjectiveDetails, PhraseDetails };

export type FormDetails =
  | { partOfSpeech: "verb"; details?: VerbDetails }
  | { partOfSpeech: "adjective"; details?: AdjectiveDetails }
  | { partOfSpeech: "noun"; details?: NounDetails }
  | { partOfSpeech: "phrase"; details?: PhraseDetails };

export type FormLocalization = {
  locale: Locale;
  headword: string;
  definition: string;
  usageNote?: string;
  exampleText?: string;
};

export type LexicalForm = FormDetails & {
  id: string;
  conceptId: string;
  locale: Locale;
  lemma: string;
  status: ContentStatus;
  localizations: FormLocalization[];
  createdAt: string;
  updatedAt: string;
};

export type CreateLexicalForm = FormDetails & {
  id?: string;
  conceptId: string;
  locale: Locale;
  lemma: string;
  status?: ContentStatus;
  localizations: FormLocalization[];
};
