export const PASS_SCORE = 0.9

export interface DiffWord {
  text: string
  /** missing = in the target but not heard. extra = heard but not in the target. */
  kind: 'match' | 'missing' | 'extra'
}

export interface MatchResult {
  score: number
  passed: boolean
  words: DiffWord[]
}

interface Token {
  raw: string
  key: string
}

const HYPHENS = /[-\u2010-\u2015]/g
const PUNCTUATION = /[\p{P}\p{S}]/gu
const ACCENTS = /\p{M}/gu

/** Lowercase, hyphens to spaces, no punctuation, single spaces. Accents are kept. */
export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(HYPHENS, ' ')
    .replace(PUNCTUATION, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function stripAccents(text: string): string {
  return text.normalize('NFD').replace(ACCENTS, '')
}

/** Keeps the original spelling for display next to the form used for comparing. */
function tokenize(text: string): Token[] {
  return text
    .replace(HYPHENS, ' ')
    .split(/\s+/)
    .map((raw) => ({ raw, key: stripAccents(normalize(raw)) }))
    .filter((token) => token.key !== '')
}

function diff(target: Token[], heard: Token[]): DiffWord[] {
  // lcs[i][j] = longest common subsequence of target[i..] and heard[j..]
  const lcs = Array.from({ length: target.length + 1 }, () => new Array<number>(heard.length + 1).fill(0))
  for (let i = target.length - 1; i >= 0; i--) {
    for (let j = heard.length - 1; j >= 0; j--) {
      lcs[i]![j] =
        target[i]!.key === heard[j]!.key
          ? lcs[i + 1]![j + 1]! + 1
          : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!)
    }
  }

  const words: DiffWord[] = []
  let i = 0
  let j = 0
  while (i < target.length || j < heard.length) {
    const t = target[i]
    const h = heard[j]
    if (t && h && t.key === h.key) {
      words.push({ text: t.raw, kind: 'match' })
      i++
      j++
    } else if (t && (!h || lcs[i + 1]![j]! >= lcs[i]![j + 1]!)) {
      words.push({ text: t.raw, kind: 'missing' })
      i++
    } else {
      words.push({ text: h!.raw, kind: 'extra' })
      j++
    }
  }
  return words
}

/** Compares a transcript with the sentence and its accepted variants, and keeps the best match. */
export function matchTranscript(transcript: string, pt: string, alt: readonly string[] = []): MatchResult {
  const heard = tokenize(transcript)
  let best: MatchResult | null = null
  for (const candidate of [pt, ...alt]) {
    const target = tokenize(candidate)
    if (target.length === 0) continue
    const words = diff(target, heard)
    const score = words.filter((word) => word.kind === 'match').length / target.length
    if (!best || score > best.score) best = { score, passed: score >= PASS_SCORE, words }
  }
  return best ?? { score: 0, passed: false, words: [] }
}
