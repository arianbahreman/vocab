export type SourceLang = "fa" | "en"
export type TargetLang = "en" | "fr"
export type Lang = "en" | "fr"

export interface Token {
  surface: string
  normalized: string
  kind: "word" | "punctuation"
  start: number
  end: number
}

export type DiffKind =
  | "correct"
  | "capitalization"
  | "accent"
  | "spelling"
  | "substitution"
  | "missing"
  | "extra"
  | "transposition"

export interface WordDiff {
  kind: DiffKind
  expected: string
  actual: string
  start: number
  end: number
}

export interface GrammarContext {
  lang: Lang
  tokens: Token[]
  grammarTargets: string[]
}

export interface GrammarIssue {
  ruleId: string
  category:
    | "agreement"
    | "article"
    | "verb_form"
    | "contraction"
    | "word_order"
    | "capitalization"
    | "punctuation"
  severity: "error" | "warning"
  confidence: number
  messageKey: string
  params: Record<string, string>
  suggestion: string
  start: number
  end: number
}

export interface GrammarRule {
  id: string
  lang: Lang
  check(context: GrammarContext): GrammarIssue[]
}

export interface ComponentScores {
  translation: number
  grammar: number
  spelling: number
  mechanics: number
}

export interface SentenceFeedback {
  score: number
  verdict: "accepted" | "needs_revision" | "review"
  matchedReferenceId: string | null
  componentScores: ComponentScores
  differences: WordDiff[]
  grammarIssues: GrammarIssue[]
  summary: string
  acceptedAnswer: string
  otherAcceptedAnswers: string[]
}

export interface CheckerConfig {
  grammarEnabled?: boolean
  strictPunctuation?: boolean
  confidenceThreshold?: number
}

export interface Reference {
  id: string
  targetText: string
  normalizedText: string
  isPrimary: boolean
}

export interface Exercise {
  id: string
  sourceLang: SourceLang
  targetLang: TargetLang
  sourceText: string
  instruction: string | null
  level: "elementary" | "intermediate" | "advanced"
  category: string
  tags: string[]
  grammarTargets: string[]
  checkerConfig: CheckerConfig
  status: "draft" | "published" | "archived"
  references: Reference[]
}

export interface NextExerciseResponse {
  id: string
  sourceLang: SourceLang
  targetLang: TargetLang
  sourceText: string
  instruction: string | null
  level: "elementary" | "intermediate" | "advanced"
}

export interface CheckRequest {
  exerciseId: string
  userAnswer: string
  requestId: string
}

export interface CheckResponse {
  attemptId: string
  feedback: SentenceFeedback
}
