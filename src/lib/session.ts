import type { Day, ProgressMap, Sentence } from '../types'
import { currentBlock, isDue } from './leitner'

export type Phase = 'review' | 'learn' | 'check' | 'retry'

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

/** A failed sentence comes back at the end of the session, until it passes. */
export function withRetry(steps: readonly Step[], sentenceId: number): Step[] {
  return [...steps, { sentenceId, phase: 'retry' }]
}
