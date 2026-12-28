import { describe, expect, it } from 'vitest'
import data from '../data/sentences.json'
import { gradeRecall, markLearned } from '../src/lib/leitner'
import { buildPractice, buildSteps, learnedBlocks, moreSentences, planToday, withRetry } from '../src/lib/session'
import type { Progress } from '../src/types'

const TODAY = '2026-12-22'
const TOMORROW = '2026-12-23'
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const passBlock = (ids: number[], day: string): [number, Progress][] =>
  ids.map((id) => [id, gradeRecall(markLearned(id, day), true, day)])

describe('planToday', () => {
  it('starts with block 1', () => {
    expect(planToday(data, new Map(), TODAY, 10)).toEqual({ reviews: [], unchecked: [], fresh: range(1, 10) })
  })

  it('respects the daily limit, also across sessions on one day', () => {
    expect(planToday(data, new Map(), TODAY, 5).fresh).toEqual(range(1, 5))
    const done = new Map(passBlock(range(1, 10), TODAY))
    expect(planToday(data, done, TODAY, 10).fresh).toEqual([])
    expect(planToday(data, done, TODAY, 20).fresh).toEqual(range(11, 20))
  })

  it('offers reviews and the next block the day after', () => {
    const plan = planToday(data, new Map(passBlock(range(1, 10), TODAY)), TOMORROW, 10)
    expect(plan).toEqual({ reviews: range(1, 10), unchecked: [], fresh: range(11, 20) })
  })

  it('resumes an unfinished block check and keeps the next block closed', () => {
    const progress = new Map(range(1, 10).map((id) => [id, markLearned(id, TODAY)]))
    expect(planToday(data, progress, TOMORROW, 10)).toEqual({ reviews: [], unchecked: range(1, 10), fresh: [] })
  })

  it('keeps an unfinished retry for the next session', () => {
    const failed = gradeRecall(markLearned(1, TODAY), false, TODAY)
    expect(planToday(data, new Map([[1, failed]]), TODAY, 10).reviews).toEqual([1])
  })
})

describe('moreSentences', () => {
  it('offers the next block after the daily limit is used up', () => {
    const done = new Map(passBlock(range(1, 10), TODAY))
    expect(planToday(data, done, TODAY, 10).fresh).toEqual([])
    expect(moreSentences(data, done)).toEqual(range(11, 20))
  })

  it('offers only the rest of a started block', () => {
    expect(moreSentences(data, new Map(passBlock(range(1, 5), TODAY)))).toEqual(range(6, 10))
  })

  it('offers nothing while the block check is unfinished, or when everything is learned', () => {
    expect(moreSentences(data, new Map(range(1, 10).map((id) => [id, markLearned(id, TODAY)])))).toEqual([])
    expect(moreSentences(data, new Map(passBlock(range(1, data.length), TODAY)))).toEqual([])
  })
})

describe('block practice', () => {
  const progress = new Map(passBlock(range(1, 13), TODAY))

  it('lists only blocks with learned sentences', () => {
    expect(learnedBlocks(data, new Map())).toEqual([])
    expect(learnedBlocks(data, progress)).toEqual([
      { block: 1, example: 'Olá, como estás?', learned: 10, total: 10 },
      { block: 2, example: 'Queria um café, por favor.', learned: 3, total: 10 },
    ])
  })

  it('covers the learned sentences of one block, due or not', () => {
    const steps = buildPractice(data, progress, 2)
    expect(steps.map((step) => step.sentenceId).sort()).toEqual([11, 12, 13])
    expect(steps.every((step) => step.phase === 'practice')).toBe(true)
  })
})

describe('buildSteps', () => {
  it('orders reviews, new sentences, then a shuffled check of the same sentences', () => {
    const steps = buildSteps({ reviews: [1, 2], unchecked: [3], fresh: [4, 5, 6] }, () => 0)
    expect(steps.map((step) => step.phase)).toEqual([
      'review', 'review', 'learn', 'learn', 'learn', 'check', 'check', 'check', 'check',
    ])
    const checked = steps.filter((step) => step.phase === 'check').map((step) => step.sentenceId)
    expect(checked).not.toEqual([3, 4, 5, 6])
    expect([...checked].sort()).toEqual([3, 4, 5, 6])
  })

  it('adds a failed sentence at the very end', () => {
    const steps = withRetry(buildSteps({ reviews: [1, 2], unchecked: [], fresh: [] }), 1)
    expect(steps.at(-1)).toEqual({ sentenceId: 1, phase: 'retry' })
  })
})
