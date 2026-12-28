import { describe, expect, it } from 'vitest'
import sentences from '../data/sentences.json'

const words = (text: string): string[] => text.toLowerCase().match(/\p{L}+/gu) ?? []

describe('sentences.json', () => {
  it('numbers sentences in order, in blocks of 10', () => {
    sentences.forEach((sentence, index) => {
      expect(sentence.id).toBe(index + 1)
      expect(sentence.block).toBe(Math.floor(index / 10) + 1)
    })
    expect(sentences.length % 10).toBe(0)
  })

  it('has no repeated sentences or words introduced twice', () => {
    const pt = sentences.map((sentence) => sentence.pt)
    const introduced = sentences.flatMap((sentence) => sentence.introduces)
    expect(new Set(pt).size).toBe(pt.length)
    expect(new Set(introduced).size).toBe(introduced.length)
  })

  it('accepts digits wherever a number is spoken', () => {
    const numbers = /^(dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|cem)$/
    for (const { pt, alt } of sentences) {
      if (words(pt).some((word) => numbers.test(word))) expect(alt.join(' '), pt).toMatch(/\d/)
    }
  })

  it('uses no Brazilian words from the spec', () => {
    const brazilian = ['ônibus', 'trem', 'banheiro', 'celular', 'geladeira', 'suco', 'cardápio', 'equipe', 'você']
    for (const { pt } of sentences) {
      for (const word of words(pt)) expect(brazilian, pt).not.toContain(word)
    }
  })
})
