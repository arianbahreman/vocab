import type { WordDiff, GrammarIssue, ComponentScores } from "./types"

export const VERDICT_THRESHOLDS = {
  accepted: 85,
  needsRevision: 60,
}

export function computeComponentScores(
  diffs: WordDiff[],
  grammarIssues: GrammarIssue[],
): ComponentScores {
  let translationPenalties = 0
  let spellingPenalties = 0
  let mechanicsPenalties = 0

  for (const diff of diffs) {
    switch (diff.kind) {
      case "correct":
        break
      case "capitalization":
        mechanicsPenalties += 0.3
        break
      case "accent":
        spellingPenalties += 0.3
        break
      case "spelling":
        spellingPenalties += 0.4
        break
      case "substitution":
        translationPenalties += 1.0
        break
      case "missing":
        translationPenalties += 0.8
        break
      case "extra":
        translationPenalties += 0.6
        break
      case "transposition":
        translationPenalties += 0.5
        break
    }
  }

  let grammarPenalties = 0
  for (const issue of grammarIssues) {
    const severityWeight = issue.severity === "error" ? 1.0 : 0.5
    grammarPenalties += severityWeight * issue.confidence
  }

  const totalWords = diffs.length || 1
  const translationScore = Math.max(0, 100 - (translationPenalties / totalWords) * 100)
  const grammarScore = Math.max(0, 100 - grammarPenalties * 15)
  const spellingScore = Math.max(0, 100 - (spellingPenalties / totalWords) * 100)
  const mechanicsScore = Math.max(0, 100 - (mechanicsPenalties / totalWords) * 100)

  return {
    translation: Math.round(translationScore * 10) / 10,
    grammar: Math.round(grammarScore * 10) / 10,
    spelling: Math.round(spellingScore * 10) / 10,
    mechanics: Math.round(mechanicsScore * 10) / 10,
  }
}

export function computeOverallScore(scores: ComponentScores): number {
  const overall =
    scores.translation * 0.5 +
    scores.grammar * 0.3 +
    scores.spelling * 0.15 +
    scores.mechanics * 0.05

  return Math.round(Math.max(0, Math.min(100, overall)))
}

export function determineVerdict(
  score: number,
  grammarIssues: GrammarIssue[],
): "accepted" | "needs_revision" | "review" {
  if (score >= VERDICT_THRESHOLDS.accepted) {
    const hasHighConfidenceError = grammarIssues.some(
      i => i.severity === "error" && i.confidence >= 0.9,
    )
    if (!hasHighConfidenceError) return "accepted"
  }

  if (score >= VERDICT_THRESHOLDS.needsRevision) {
    return "needs_revision"
  }

  return "review"
}
