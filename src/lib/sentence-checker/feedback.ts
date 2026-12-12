import type { WordDiff, GrammarIssue, SentenceFeedback } from "./types"
import { computeComponentScores, computeOverallScore, determineVerdict } from "./score"
import type { Reference } from "./types"

export function buildFeedback(
  diffs: WordDiff[],
  grammarIssues: GrammarIssue[],
  matchedReference: Reference | null,
  allReferences: Reference[],
): SentenceFeedback {
  const componentScores = computeComponentScores(diffs, grammarIssues)
  const score = computeOverallScore(componentScores)
  const verdict = determineVerdict(score, grammarIssues)

  const acceptedAnswer = allReferences.find(r => r.isPrimary)?.targetText ?? allReferences[0]?.targetText ?? ""
  const otherAcceptedAnswers = allReferences
    .filter(r => r.targetText !== acceptedAnswer)
    .map(r => r.targetText)

  const hasTranslationIssues = diffs.some(
    d => d.kind === "substitution" || d.kind === "missing" || d.kind === "extra",
  )
  const hasGrammarIssues = grammarIssues.length > 0
  const hasSpellingIssues = diffs.some(d => d.kind === "spelling" || d.kind === "accent")
  const hasMechanicsIssues = diffs.some(d => d.kind === "capitalization")

  let summary: string
  if (verdict === "accepted") {
    summary = "Your answer is correct."
  } else if (verdict === "needs_revision") {
    const issues: string[] = []
    if (hasTranslationIssues) issues.push("translation")
    if (hasGrammarIssues) issues.push("grammar")
    if (hasSpellingIssues) issues.push("spelling")
    if (hasMechanicsIssues) issues.push("capitalization")
    summary = `Review needed: ${issues.join(", ")}.`
  } else {
    summary = "Your answer could not be confidently evaluated. Please review the suggested answer."
  }

  return {
    score,
    verdict,
    matchedReferenceId: matchedReference?.id ?? null,
    componentScores,
    differences: diffs.filter(d => d.kind !== "correct"),
    grammarIssues,
    summary,
    acceptedAnswer,
    otherAcceptedAnswers,
  }
}
