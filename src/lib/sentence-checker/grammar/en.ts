import type { GrammarRule, GrammarContext, GrammarIssue } from "../types"
import {
  IRREGULAR_PAST,
  A_AN_EXCEPTIONS,
  PRONOUN_MAP,
  VERB_BE_FORMS,
} from "../dictionaries/en"

const capitalizationRule: GrammarRule = {
  id: "en-capitalization",
  lang: "en",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    if (ctx.tokens.length === 0) return issues

    const first = ctx.tokens[0]
    if (first.kind === "word" && first.surface[0] !== first.surface[0].toUpperCase()) {
      issues.push({
        ruleId: "en-capitalization",
        category: "capitalization",
        severity: "error",
        confidence: 0.95,
        messageKey: "capitalize_first",
        params: { word: first.surface },
        suggestion: first.surface[0].toUpperCase() + first.surface.slice(1),
        start: first.start,
        end: first.end,
      })
    }
    return issues
  },
}

const punctuationRule: GrammarRule = {
  id: "en-punctuation",
  lang: "en",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    if (ctx.tokens.length === 0) return issues

    const last = ctx.tokens[ctx.tokens.length - 1]
    if (last.kind === "word" || last.kind === "punctuation" && ![".", "!", "?"].includes(last.surface)) {
      issues.push({
        ruleId: "en-punctuation",
        category: "punctuation",
        severity: "error",
        confidence: 0.9,
        messageKey: "missing_terminal_punctuation",
        params: {},
        suggestion: ctx.tokens.map(t => t.surface).join(" ") + ".",
        start: last.end,
        end: last.end,
      })
    }
    return issues
  },
}

function getSubjectType(token: string): string | null {
  return PRONOUN_MAP[token.toLowerCase()] ?? null
}

const subjectVerbAgreementRule: GrammarRule = {
  id: "en-subject-verb-agreement",
  lang: "en",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    for (let i = 0; i < ctx.tokens.length - 1; i++) {
      const tok = ctx.tokens[i]
      if (tok.kind !== "word") continue

      const subjectType = getSubjectType(tok.normalized)
      if (!subjectType) continue

      const nextTok = ctx.tokens[i + 1]
      if (nextTok.kind !== "word") continue

      const verb = nextTok.normalized

      if (subjectType === "third_singular") {
        if (verb === "be" || verb === "am" || verb === "are") {
          const expected = "is"
          if (nextTok.normalized !== expected) {
            issues.push({
              ruleId: "en-subject-verb-agreement",
              category: "agreement",
              severity: "error",
              confidence: 0.9,
              messageKey: "subject_verb_agreement",
              params: { subject: tok.surface, verb: nextTok.surface, expected },
              suggestion: `${tok.surface} ${expected}`,
              start: tok.start,
              end: nextTok.end,
            })
          }
        } else if (!verb.endsWith("s") && verb !== "has" && verb !== "does") {
          issues.push({
            ruleId: "en-subject-verb-agreement",
            category: "agreement",
            severity: "error",
            confidence: 0.85,
            messageKey: "subject_verb_agreement_s",
            params: { subject: tok.surface, verb: nextTok.surface },
            suggestion: `${tok.surface} ${verb}s`,
            start: tok.start,
            end: nextTok.end,
          })
        }
      } else if (subjectType !== "third_singular") {
        if (verb === "is") {
          const expected = subjectType === "first_singular" ? "am" : "are"
          issues.push({
            ruleId: "en-subject-verb-agreement",
            category: "agreement",
            severity: "error",
            confidence: 0.9,
            messageKey: "subject_verb_agreement_be",
            params: { subject: tok.surface, verb: nextTok.surface, expected },
            suggestion: `${tok.surface} ${expected}`,
            start: tok.start,
            end: nextTok.end,
          })
        } else if (verb.endsWith("s") && verb !== "has" && verb !== "does") {
          issues.push({
            ruleId: "en-subject-verb-agreement",
            category: "agreement",
            severity: "error",
            confidence: 0.85,
            messageKey: "subject_verb_agreement_no_s",
            params: { subject: tok.surface, verb: nextTok.surface },
            suggestion: `${tok.surface} ${verb.slice(0, -1)}`,
            start: tok.start,
            end: nextTok.end,
          })
        }
      }
    }
    return issues
  },
}

const aAnRule: GrammarRule = {
  id: "en-a-an",
  lang: "en",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    for (let i = 0; i < ctx.tokens.length - 1; i++) {
      const tok = ctx.tokens[i]
      if (tok.kind !== "word") continue

      const article = tok.normalized.toLowerCase()
      if (article !== "a" && article !== "an") continue

      const nextTok = ctx.tokens[i + 1]
      if (nextTok.kind !== "word") continue

      const nextWord = nextTok.normalized.toLowerCase()
      const expected = A_AN_EXCEPTIONS[nextWord] ?? (
        /^[aeiou]/i.test(nextWord) ? "an" : "a"
      )

      if (article !== expected) {
        issues.push({
          ruleId: "en-a-an",
          category: "article",
          severity: "error",
          confidence: 0.9,
          messageKey: "a_an",
          params: { article: tok.surface, next: nextTok.surface, expected },
          suggestion: expected,
          start: tok.start,
          end: tok.end,
        })
      }
    }
    return issues
  },
}

const beFormRule: GrammarRule = {
  id: "en-be-form",
  lang: "en",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    for (let i = 0; i < ctx.tokens.length - 1; i++) {
      const tok = ctx.tokens[i]
      if (tok.kind !== "word") continue
      const subject = getSubjectType(tok.normalized)
      if (!subject) continue

      const nextTok = ctx.tokens[i + 1]
      if (nextTok.kind !== "word" || nextTok.normalized !== "be") continue

      const expected = VERB_BE_FORMS[tok.normalized.toLowerCase()]
      if (expected) {
        issues.push({
          ruleId: "en-be-form",
          category: "verb_form",
          severity: "error",
          confidence: 0.95,
          messageKey: "be_form",
          params: { subject: tok.surface, expected },
          suggestion: `${tok.surface} ${expected}`,
          start: nextTok.start,
          end: nextTok.end,
        })
      }
    }
    return issues
  },
}

const irregularPastRule: GrammarRule = {
  id: "en-irregular-past",
  lang: "en",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    for (const tok of ctx.tokens) {
      if (tok.kind !== "word") continue

      const base = IRREGULAR_PAST[tok.normalized]
      if (!base) continue

      if (tok.normalized === base) continue

      const baseIs = Object.entries(IRREGULAR_PAST).find(([, v]) =>
        v.toLowerCase() === tok.normalized
      )
      if (!baseIs) {
        issues.push({
          ruleId: "en-irregular-past",
          category: "verb_form",
          severity: "error",
          confidence: 0.85,
          messageKey: "irregular_past",
          params: { verb: tok.surface, expected: base },
          suggestion: base,
          start: tok.start,
          end: tok.end,
        })
      }
    }
    return issues
  },
}

export const enRules: GrammarRule[] = [
  capitalizationRule,
  punctuationRule,
  subjectVerbAgreementRule,
  aAnRule,
  beFormRule,
  irregularPastRule,
]
