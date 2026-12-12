import type { Token, Lang } from "./types"

const WORD_RE = /[A-Za-z\u00C0-\u024F]+(?:['\u2019][A-Za-z]+)*/

const PUNCTUATION_RE = /[.!?,:;—\-()\[\]{}"“”«»]/

function isPunctuation(ch: string): boolean {
  return PUNCTUATION_RE.test(ch)
}

export function tokenize(text: string, lang: Lang): Token[] {
  const chars = [...text]
  const tokens: Token[] = []
  let i = 0

  while (i < chars.length) {
    if (/\s/.test(chars[i])) {
      i++
      continue
    }

    const start = i

    if (isPunctuation(chars[i])) {
      i++
      tokens.push({
        surface: text.slice(start, i),
        normalized: text.slice(start, i),
        kind: "punctuation",
        start,
        end: i,
      })
      continue
    }

    if (lang === "fr") {
      const wordMatch = text.slice(i).match(/^[A-Za-z\u00C0-\u024F]+(?:['\u2019][A-Za-z\u00C0-\u024F]+)*/)
      if (wordMatch) {
        const surface = wordMatch[0]
        i += surface.length
        tokens.push({
          surface,
          normalized: surface.toLowerCase(),
          kind: "word",
          start,
          end: i,
        })
        continue
      }
    }

    const wordMatch = text.slice(i).match(/^[A-Za-z\u00C0-\u024F]+(?:['\u2019][A-Za-z]+)*/)
    if (wordMatch) {
      const surface = wordMatch[0]
      i += surface.length
      tokens.push({
        surface,
        normalized: surface.toLowerCase(),
        kind: "word",
        start,
        end: i,
      })
      continue
    }

    i++
    tokens.push({
      surface: text.slice(start, i),
      normalized: text.slice(start, i),
      kind: "punctuation",
      start,
      end: i,
    })
  }

  return tokens
}
