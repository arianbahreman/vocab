export type NounDetails = {
  gender?: "masculine" | "feminine" | "invariant" | "unknown";
  pluralLemma?: string;
  countability?: "countable" | "uncountable" | "both";
  measureWordNote?: string;
  definiteSingular?: "le" | "la" | "l'" | "none";
  definitePlural?: "les" | "none";
  indefiniteSingular?: "un" | "une" | "none";
  indefinitePlural?: "des" | "none";
};

