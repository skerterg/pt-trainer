import type { Day, ProgressMap, Sentence } from '../types'
import { currentBlock, isDue } from './leitner'

export type Phase = 'review' | 'learn' | 'check' | 'retry' | 'practice'

export interface Step {
  sentenceId: number
  phase: Phase
}

export interface TodayPlan {
  /** Sentences whose review is due, oldest first. */
  reviews: number[]
  /** Learned earlier, but the block check was not finished. */
  unchecked: number[]
  /** New sentences to learn now. */
  fresh: number[]
}

export function planToday(
  sentences: readonly Sentence[],
  progress: ProgressMap,
  today: Day,
  dailyNew: number,
): TodayPlan {
  const learned = sentences.flatMap((sentence) => progress.get(sentence.id) ?? [])
  const learnedToday = learned.filter((item) => item.learnedOn === today).length
  const block = currentBlock(sentences, progress)
  return {
    reviews: learned
      .filter((item) => item.box > 0 && isDue(item, today))
      .sort((a, b) => a.due.localeCompare(b.due) || a.id - b.id)
      .map((item) => item.id),
    unchecked: learned.filter((item) => item.box === 0).map((item) => item.id),
    fresh: sentences
      .filter((sentence) => sentence.block === block && !progress.has(sentence.id))
      .sort((a, b) => a.id - b.id)
      .slice(0, Math.max(0, dailyNew - learnedToday))
      .map((sentence) => sentence.id),
  }
}

/** The rest of the open block, ignoring the daily limit. For learning more on request. */
export function moreSentences(sentences: readonly Sentence[], progress: ProgressMap): number[] {
  return planToday(sentences, progress, '', Infinity).fresh
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

/** Reviews first, then new sentences, then the block check in shuffled order. */
export function buildSteps(plan: TodayPlan, random?: () => number): Step[] {
  const step = (phase: Phase) => (sentenceId: number): Step => ({ sentenceId, phase })
  return [
    ...plan.reviews.map(step('review')),
    ...plan.fresh.map(step('learn')),
    ...shuffle([...plan.unchecked, ...plan.fresh], random).map(step('check')),
  ]
}

export interface LearnedBlock {
  block: number
  /** The first sentence, to recognize the block by. */
  example: string
  learned: number
  total: number
}

/** Blocks with at least one learned sentence, for extra practice. */
export function learnedBlocks(sentences: readonly Sentence[], progress: ProgressMap): LearnedBlock[] {
  const blocks = new Map<number, LearnedBlock>()
  for (const { id, block, pt } of sentences) {
    const entry = blocks.get(block) ?? { block, example: pt, learned: 0, total: 0 }
    entry.total++
    if (progress.has(id)) entry.learned++
    blocks.set(block, entry)
  }
  return [...blocks.values()].filter((entry) => entry.learned > 0).sort((a, b) => a.block - b.block)
}

/** A shuffled Recall round of everything learned in one block, whether or not it is due. */
export function buildPractice(
  sentences: readonly Sentence[],
  progress: ProgressMap,
  block: number,
  random?: () => number,
): Step[] {
  const ids = sentences.filter((item) => item.block === block && progress.has(item.id)).map((item) => item.id)
  return shuffle(ids, random).map((sentenceId) => ({ sentenceId, phase: 'practice' }))
}

/** A failed sentence comes back at the end of the session, until it passes. */
export function withRetry(steps: readonly Step[], sentenceId: number): Step[] {
  return [...steps, { sentenceId, phase: 'retry' }]
}
