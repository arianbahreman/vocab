export type VerbDetails = {
  infinitive?: string;
  auxiliary?: "avoir" | "être" | "have" | "be";
  transitivity?: "transitive" | "intransitive" | "both";
  principalParts?: Record<string, string>;
};
