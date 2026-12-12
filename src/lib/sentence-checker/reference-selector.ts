import type { Token, Reference } from "./types"
import { tokenize } from "./tokenizer"
import { align } from "./align"

export interface ReferenceMatch {
  reference: Reference
  diffs: import("./types").WordDiff[]
  totalCost: number
  normalizedCost: number
}

export function selectBestReference(
  references: Reference[],
  userAnswer: string,
  targetLang: "en" | "fr",
  userTokens?: Token[],
): ReferenceMatch | null {
  if (references.length === 0) return null

  const ansTokens = userTokens ?? tokenize(userAnswer, targetLang)

  let best: ReferenceMatch | null = null

  for (const ref of references) {
    const refTokens = tokenize(ref.normalizedText, targetLang)

    const { diffs, totalCost } = align(refTokens, ansTokens)

    const maxLen = Math.max(refTokens.length, ansTokens.length)
    const normalizedCost = maxLen > 0 ? totalCost / maxLen : 0

    if (!best || normalizedCost < best.normalizedCost) {
      best = { reference: ref, diffs, totalCost, normalizedCost }
    } else if (normalizedCost === best.normalizedCost) {
      if (ref.isPrimary && !best.reference.isPrimary) {
        best = { reference: ref, diffs, totalCost, normalizedCost }
      } else if (ref.id < best.reference.id) {
        best = { reference: ref, diffs, totalCost, normalizedCost }
      }
    }
  }

  return best
}
