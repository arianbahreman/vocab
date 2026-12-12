import type { GrammarRule, GrammarContext, GrammarIssue } from "../types"
import {
  NOUN_GENDER,
  ADJECTIVE_FEMININE,
  CONJUGATIONS,
  ELISION_WORDS,
} from "../dictionaries/fr"

const capitalizationRule: GrammarRule = {
  id: "fr-capitalization",
  lang: "fr",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    if (ctx.tokens.length === 0) return issues

    const first = ctx.tokens[0]
    if (first.kind === "word" && first.surface[0] !== first.surface[0].toUpperCase()) {
      issues.push({
        ruleId: "fr-capitalization",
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
  id: "fr-punctuation",
  lang: "fr",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    if (ctx.tokens.length === 0) return issues

    const last = ctx.tokens[ctx.tokens.length - 1]
    if (last.kind === "word" || (last.kind === "punctuation" && ![".", "!", "?"].includes(last.surface))) {
      issues.push({
        ruleId: "fr-punctuation",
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

const subjectVerbAgreementRule: GrammarRule = {
  id: "fr-subject-verb-agreement",
  lang: "fr",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    for (let i = 0; i < ctx.tokens.length - 1; i++) {
      const tok = ctx.tokens[i]
      if (tok.kind !== "word") continue

      const subject = tok.normalized.toLowerCase()
      const nextTok = ctx.tokens[i + 1]
      if (nextTok.kind !== "word") continue

      for (const [infinitive, forms] of Object.entries(CONJUGATIONS)) {
        const expectedForm = forms[subject]
        if (!expectedForm) continue

        if (nextTok.normalized !== expectedForm && nextTok.normalized !== infinitive) {
          issues.push({
            ruleId: "fr-subject-verb-agreement",
            category: "agreement",
            severity: "error",
            confidence: 0.85,
            messageKey: "subject_verb_agreement",
            params: { subject: tok.surface, verb: nextTok.surface, expected: expectedForm, infinitive },
            suggestion: `${tok.surface} ${expectedForm}`,
            start: tok.start,
            end: nextTok.end,
          })
        }
        break
      }
    }
    return issues
  },
}

const articleGenderRule: GrammarRule = {
  id: "fr-article-gender",
  lang: "fr",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    for (let i = 0; i < ctx.tokens.length - 1; i++) {
      const tok = ctx.tokens[i]
      if (tok.kind !== "word") continue

      const article = tok.normalized.toLowerCase()
      let expectedGender: "masculine" | "feminine" | null = null

      if (article === "le") expectedGender = "masculine"
      else if (article === "la") expectedGender = "feminine"
      else if (article === "un") expectedGender = "masculine"
      else if (article === "une") expectedGender = "feminine"
      else continue

      const nextTok = ctx.tokens[i + 1]
      if (nextTok.kind !== "word") continue

      const noun = nextTok.normalized.toLowerCase()
      const gender = NOUN_GENDER[noun]
      if (!gender) continue

      if (gender !== expectedGender) {
        const expectedArticle = expectedGender === "masculine"
          ? (article === "un" ? "un" : "le")
          : (article === "une" ? "une" : "la")

        issues.push({
          ruleId: "fr-article-gender",
          category: "article",
          severity: "error",
          confidence: 0.85,
          messageKey: "article_gender",
          params: { article: tok.surface, noun: nextTok.surface, expected: expectedArticle },
          suggestion: expectedArticle,
          start: tok.start,
          end: tok.end,
        })
      }
    }
    return issues
  },
}

const adjectiveAgreementRule: GrammarRule = {
  id: "fr-adjective-agreement",
  lang: "fr",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    for (let i = 0; i < ctx.tokens.length - 1; i++) {
      const tok = ctx.tokens[i]
      if (tok.kind !== "word") continue

      const noun = tok.normalized.toLowerCase()
      const gender = NOUN_GENDER[noun]
      if (!gender || gender !== "feminine") continue

      const nextTok = ctx.tokens[i + 1]
      if (nextTok.kind !== "word") continue

      const adj = nextTok.normalized.toLowerCase()
      const feminineForm = ADJECTIVE_FEMININE[adj]
      if (feminineForm && nextTok.normalized !== feminineForm) {
        issues.push({
          ruleId: "fr-adjective-agreement",
          category: "agreement",
          severity: "error",
          confidence: 0.8,
          messageKey: "adjective_agreement",
          params: { noun: tok.surface, adjective: nextTok.surface, expected: feminineForm },
          suggestion: feminineForm,
          start: nextTok.start,
          end: nextTok.end,
        })
      }
    }
    return issues
  },
}

const contractionRule: GrammarRule = {
  id: "fr-contraction",
  lang: "fr",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    for (let i = 0; i < ctx.tokens.length - 1; i++) {
      const tok = ctx.tokens[i]
      if (tok.kind !== "word") continue

      const word = tok.normalized.toLowerCase()
      if (word !== "à" && word !== "de") continue

      const nextTok = ctx.tokens[i + 1]
      if (nextTok.kind !== "word") continue

      const next = nextTok.normalized.toLowerCase()

      if (word === "à") {
        if (next === "le") {
          issues.push({
            ruleId: "fr-contraction",
            category: "contraction",
            severity: "error",
            confidence: 0.95,
            messageKey: "contraction_a_le",
            params: {},
            suggestion: "au",
            start: tok.start,
            end: nextTok.end,
          })
        } else if (next === "les") {
          issues.push({
            ruleId: "fr-contraction",
            category: "contraction",
            severity: "error",
            confidence: 0.95,
            messageKey: "contraction_a_les",
            params: {},
            suggestion: "aux",
            start: tok.start,
            end: nextTok.end,
          })
        }
      } else if (word === "de") {
        if (next === "le") {
          issues.push({
            ruleId: "fr-contraction",
            category: "contraction",
            severity: "error",
            confidence: 0.95,
            messageKey: "contraction_de_le",
            params: {},
            suggestion: "du",
            start: tok.start,
            end: nextTok.end,
          })
        } else if (next === "les") {
          issues.push({
            ruleId: "fr-contraction",
            category: "contraction",
            severity: "error",
            confidence: 0.95,
            messageKey: "contraction_de_les",
            params: {},
            suggestion: "des",
            start: tok.start,
            end: nextTok.end,
          })
        }
      }
    }
    return issues
  },
}

const elisionRule: GrammarRule = {
  id: "fr-elision",
  lang: "fr",
  check(ctx: GrammarContext): GrammarIssue[] {
    const issues: GrammarIssue[] = []
    for (let i = 0; i < ctx.tokens.length - 1; i++) {
      const tok = ctx.tokens[i]
      if (tok.kind !== "word") continue

      const word = tok.normalized.toLowerCase()
      if (!ELISION_WORDS.includes(word)) continue

      const nextTok = ctx.tokens[i + 1]
      if (nextTok.kind !== "word") continue

      const next = nextTok.normalized
      if (/^[aeiouhâêîôûäëïöü]/i.test(next) && !tok.surface.endsWith("'")) {
        const elided = word === "le" || word === "la" ? "l'" : word[0] + "'"
        issues.push({
          ruleId: "fr-elision",
          category: "contraction",
          severity: "error",
          confidence: 0.85,
          messageKey: "elision",
          params: { word: tok.surface, next: nextTok.surface, elided },
          suggestion: elided + next,
          start: tok.start,
          end: nextTok.end,
        })
      }
    }
    return issues
  },
}

export const frRules: GrammarRule[] = [
  capitalizationRule,
  punctuationRule,
  subjectVerbAgreementRule,
  articleGenderRule,
  adjectiveAgreementRule,
  contractionRule,
  elisionRule,
]
