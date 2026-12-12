import type { LexicalForm, NounDetails } from "../../vocabulary/shared/domain/form.ts";

export function displayNounLemma(form: LexicalForm): string {
  if (form.partOfSpeech !== "noun" || form.locale !== "fr") return form.lemma;
  const article = (form.details as NounDetails | undefined)?.definiteSingular;
  if (!article || article === "none") return form.lemma;
  return article === "l'" ? `l'${form.lemma}` : `${article} ${form.lemma}`;
}
