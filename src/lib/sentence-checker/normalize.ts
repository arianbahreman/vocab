const APOSTROPHE_RE = /[\u2018\u2019\u201b\u02bc\u00b4\u0060]/g

export function normalize(text: string): string {
  let s = text.normalize("NFC")
  s = s.replace(APOSTROPHE_RE, "'")
  s = s.replace(/\s+/g, " ")
  s = s.trim()
  return s
}

export function normalizeCase(text: string): string {
  return text.toLowerCase()
}

export interface NormalizedSpan {
  original: string
  normalized: string
  start: number
  end: number
}

export function normalizeWithSpans(
  text: string,
): { normalized: string; spans: NormalizedSpan[] } {
  const normalized = normalize(text)
  const spans: NormalizedSpan[] = []

  let normIdx = 0
  let origIdx = 0
  const normChars = [...normalized]
  const origChars = [...text.normalize("NFC")]

  while (normIdx < normChars.length && origIdx < origChars.length) {
    const nch = normChars[normIdx]
    const och = origChars[origIdx]

    if (nch === och) {
      spans.push({
        original: och,
        normalized: nch,
        start: origIdx,
        end: origIdx + 1,
      })
      normIdx++
      origIdx++
      continue
    }

    if (APOSTROPHE_RE.test(och) && nch === "'") {
      spans.push({
        original: och,
        normalized: nch,
        start: origIdx,
        end: origIdx + 1,
      })
      normIdx++
      origIdx++
      continue
    }

    if (/\s/.test(och) && /\s/.test(nch)) {
      const oStart = origIdx
      while (origIdx < origChars.length && /\s/.test(origChars[origIdx])) {
        origIdx++
      }
      while (normIdx < normChars.length && /\s/.test(normChars[normIdx])) {
        normIdx++
      }
      spans.push({
        original: origChars.slice(oStart, origIdx).join(""),
        normalized: " ",
        start: oStart,
        end: origIdx,
      })
      continue
    }

    spans.push({
      original: och,
      normalized: nch,
      start: origIdx,
      end: origIdx + 1,
    })
    normIdx++
    origIdx++
  }

  while (origIdx < origChars.length) {
    spans.push({
      original: origChars[origIdx],
      normalized: "",
      start: origIdx,
      end: origIdx + 1,
    })
    origIdx++
  }

  return { normalized, spans }
}
