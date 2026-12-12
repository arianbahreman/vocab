import type { GrammarRule, GrammarContext, GrammarIssue } from "../types"
import { enRules } from "./en"
import { frRules } from "./fr"

const RULES: Record<string, GrammarRule[]> = {
  en: enRules,
  fr: frRules,
}

export function checkGrammar(ctx: GrammarContext): GrammarIssue[] {
  const rules = RULES[ctx.lang]
  if (!rules) return []

  const allIssues: GrammarIssue[] = []
  for (const rule of rules) {
    if (ctx.grammarTargets.length > 0) {
      const matchesTarget = ctx.grammarTargets.some(t => rule.id.includes(t))
      if (!matchesTarget) continue
    }
    try {
      const issues = rule.check(ctx)
      allIssues.push(...issues)
    } catch {
      continue
    }
  }
  return allIssues
}
