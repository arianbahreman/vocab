import type { Token, DiffKind, WordDiff } from "./types"
import { levenshteinSimilarity } from "./levenshtein"

interface AlignOp {
  kind: DiffKind
  refIdx: number
  ansIdx: number
}

const MATCH = 0
const SUB = 1
const INS = 2
const DEL = 3

function cost(
  refToken: Token,
  ansToken: Token,
): { cost: number; kind: DiffKind } {
  if (refToken.normalized === ansToken.normalized) {
    return { cost: 0, kind: "correct" }
  }

  if (refToken.normalized.toLowerCase() === ansToken.normalized.toLowerCase()) {
    return { cost: 0.3, kind: "capitalization" }
  }

  const refNoAccent = refToken.normalized.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  const ansNoAccent = ansToken.normalized.normalize("NFD").replace(/[\u0300-\u036f]/g, "")

  if (refNoAccent === ansNoAccent) {
    return { cost: 0.4, kind: "accent" }
  }

  const sim = levenshteinSimilarity(refToken.normalized, ansToken.normalized)
  if (sim >= 0.7) {
    return { cost: 0.6, kind: "spelling" }
  }

  return { cost: 1.0, kind: "substitution" }
}

function buildDiff(
  refTokens: Token[],
  ansTokens: Token[],
  ops: AlignOp[],
): WordDiff[] {
  const diffs: WordDiff[] = []
  for (const op of ops) {
    if (op.kind === "correct") {
      diffs.push({
        kind: "correct",
        expected: refTokens[op.refIdx].surface,
        actual: ansTokens[op.ansIdx].surface,
        start: ansTokens[op.ansIdx].start,
        end: ansTokens[op.ansIdx].end,
      })
    } else if (op.kind === "missing") {
      diffs.push({
        kind: "missing",
        expected: refTokens[op.refIdx].surface,
        actual: "",
        start: 0,
        end: 0,
      })
    } else if (op.kind === "extra") {
      diffs.push({
        kind: "extra",
        expected: "",
        actual: ansTokens[op.ansIdx].surface,
        start: ansTokens[op.ansIdx].start,
        end: ansTokens[op.ansIdx].end,
      })
    } else {
      const c = cost(refTokens[op.refIdx], ansTokens[op.ansIdx])
      diffs.push({
        kind: c.kind,
        expected: refTokens[op.refIdx].surface,
        actual: ansTokens[op.ansIdx].surface,
        start: ansTokens[op.ansIdx].start,
        end: ansTokens[op.ansIdx].end,
      })
    }
  }
  return diffs
}

export function align(
  refTokens: Token[],
  ansTokens: Token[],
): { diffs: WordDiff[]; totalCost: number } {
  const n = refTokens.length
  const m = ansTokens.length

  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array(m + 1).fill(Infinity),
  )
  const bt: number[][] = Array.from({ length: n + 1 }, () =>
    new Array(m + 1).fill(-1),
  )

  dp[0][0] = 0

  for (let i = 1; i <= n; i++) {
    dp[i][0] = dp[i - 1][0] + 1
    bt[i][0] = DEL
  }
  for (let j = 1; j <= m; j++) {
    dp[0][j] = dp[0][j - 1] + 1
    bt[0][j] = INS
  }

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const c = cost(refTokens[i - 1], ansTokens[j - 1])

      const matchCost = dp[i - 1][j - 1] + c.cost
      const insCost = dp[i][j - 1] + 1
      const delCost = dp[i - 1][j] + 1

      let min = matchCost
      let op = c.kind === "correct" ? MATCH : SUB

      if (insCost < min) {
        min = insCost
        op = INS
      }
      if (delCost < min) {
        min = delCost
        op = DEL
      }

      dp[i][j] = min
      bt[i][j] = op
    }
  }

  const ops: AlignOp[] = []
  let i = n, j = m
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && bt[i][j] <= SUB) {
      const kind = bt[i][j] === MATCH ? "correct" : cost(refTokens[i - 1], ansTokens[j - 1]).kind as DiffKind
      ops.push({ kind, refIdx: i - 1, ansIdx: j - 1 })
      i--
      j--
    } else if (j > 0 && bt[i][j] === INS) {
      ops.push({ kind: "extra", refIdx: -1, ansIdx: j - 1 })
      j--
    } else if (i > 0 && bt[i][j] === DEL) {
      ops.push({ kind: "missing", refIdx: i - 1, ansIdx: -1 })
      i--
    } else {
      if (i > 0) { ops.push({ kind: "missing", refIdx: i - 1, ansIdx: -1 }); i-- }
      if (j > 0) { ops.push({ kind: "extra", refIdx: -1, ansIdx: j - 1 }); j-- }
    }
  }

  ops.reverse()

  const diffs = buildDiff(refTokens, ansTokens, ops)
  return { diffs, totalCost: dp[n][m] }
}
