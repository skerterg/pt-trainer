import { describe, expect, it } from 'vitest'
import sentences from '../data/sentences.json'
import { matchTranscript, normalize } from '../src/lib/matching'

const kinds = (result: ReturnType<typeof matchTranscript>, kind: string) =>
  result.words.filter((word) => word.kind === kind).map((word) => word.text)

describe('normalize', () => {
  it('lowercases, strips punctuation, splits hyphens and collapses spaces', () => {
    expect(normalize('  Pode  ajudar-me? ')).toBe('pode ajudar me')
    expect(normalize('Ao pequeno-almoço, bebo')).toBe('ao pequeno almoço bebo')
  })
})

describe('matchTranscript', () => {
  it('passes every sentence and every variant said exactly, without punctuation', () => {
    for (const { pt, alt } of sentences) {
      for (const text of [pt, ...alt]) {
        expect(matchTranscript(normalize(text), pt, alt), text).toMatchObject({ score: 1, passed: true })
      }
    }
  })

  it('ignores accents', () => {
    expect(matchTranscript('ola como estas', 'Olá, como estás?').passed).toBe(true)
    expect(matchTranscript('ola\u0301 como esta\u0301s', 'Olá, como estás?').passed).toBe(true)
  })

  it('accepts digit variants', () => {
    const alt = ['São 3 e meia', 'São 3:30']
    expect(matchTranscript('são 3:30', 'São três e meia.', alt).passed).toBe(true)
    expect(matchTranscript('são 3 e meia', 'São três e meia.', alt).passed).toBe(true)
    expect(matchTranscript('são 4 e meia', 'São três e meia.', alt).passed).toBe(false)
  })

  it('reports missing and extra words', () => {
    const result = matchTranscript('moro no Vila do Conde', 'Moro em Vila do Conde.')
    expect(result.score).toBe(0.8)
    expect(result.passed).toBe(false)
    expect(kinds(result, 'missing')).toEqual(['em'])
    expect(kinds(result, 'extra')).toEqual(['no'])
  })

  it('respects word order', () => {
    expect(matchTranscript('bem estou', 'Estou bem').score).toBe(0.5)
  })

  it('passes at exactly 90% and fails below', () => {
    const ten = 'a b c d e f g h i j'
    expect(matchTranscript('a b c d e f g h i', ten).passed).toBe(true)
    expect(matchTranscript('a b c d e f g h', ten).passed).toBe(false)
  })

  it('fails an empty transcript', () => {
    expect(matchTranscript('', 'Muito prazer.')).toMatchObject({ score: 0, passed: false })
  })
})
