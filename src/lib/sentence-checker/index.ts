import type { SentenceFeedback, Reference, CheckerConfig, Lang, GrammarIssue } from "./types"
import { normalize } from "./normalize"
import { tokenize } from "./tokenizer"
import { selectBestReference } from "./reference-selector"
import { checkGrammar } from "./grammar/index"
import { buildFeedback } from "./feedback"

export interface CheckInput {
  userAnswer: string
  references: Reference[]
  targetLang: "en" | "fr"
  grammarTargets?: string[]
  config?: CheckerConfig
}

export function checkSentence(input: CheckInput): SentenceFeedback {
  const {
    userAnswer,
    references,
    targetLang,
    grammarTargets = [],
    config = {},
  } = input

  const normalizedAnswer = normalize(userAnswer)
  const grammarEnabled = config.grammarEnabled !== false
  const confidenceThreshold = config.confidenceThreshold ?? 0.7

  const tokens = tokenize(normalizedAnswer, targetLang as Lang)

  let grammarIssues: GrammarIssue[] = []
  if (grammarEnabled) {
    grammarIssues = checkGrammar({
      lang: targetLang as Lang,
      tokens,
      grammarTargets,
    })
    grammarIssues = grammarIssues.filter(i => i.confidence >= confidenceThreshold)
  }

  const bestMatch = selectBestReference(references, normalizedAnswer, targetLang, tokens)

  const diffs = bestMatch?.diffs ?? []

  const feedback = buildFeedback(
    diffs,
    grammarIssues,
    bestMatch?.reference ?? null,
    references,
  )

  return feedback
}

export { checkGrammar } from "./grammar/index"
export { tokenize } from "./tokenizer"
export { normalize, normalizeCase } from "./normalize"
export { align } from "./align"
export { selectBestReference } from "./reference-selector"
export { computeComponentScores, computeOverallScore, determineVerdict, VERDICT_THRESHOLDS } from "./score"
export { buildFeedback } from "./feedback"
export * from "./types"
