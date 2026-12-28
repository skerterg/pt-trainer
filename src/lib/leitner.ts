import type { Day, Progress, ProgressMap, Sentence } from '../types'

/** Days until the next review, for boxes 1 to 6. */
export const INTERVALS = [1, 3, 7, 14, 30, 90] as const

export function toDay(date: Date): Day {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function addDays(day: Day, count: number): Day {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  // Noon, so a clock change can never shift the date.
  return toDay(new Date(year, month - 1, date + count, 12))
}

export function markLearned(id: number, today: Day): Progress {
  return { id, box: 0, due: today, learnedOn: today, passedRecall: false, failedOn: null, updatedAt: 0 }
}

export function gradeRecall(progress: Progress, passed: boolean, today: Day): Progress {
  if (!passed) {
    // Stays due today until the retry passes, even if the session is closed first.
    return { ...progress, box: 1, due: today, failedOn: today }
  }
  // Extra practice before the due date: getting it right early proves little, so the schedule stays.
  if (progress.passedRecall && !isDue(progress, today)) return progress
  const isRetry = progress.failedOn === today
  const box = isRetry ? 1 : Math.min(progress.box + 1, INTERVALS.length)
  return { ...progress, box, due: addDays(today, INTERVALS[box - 1]!), passedRecall: true }
}

/** Stamps a change. Always later than the previous one, even if this device's clock runs behind. */
export function stamp(item: Progress, previous: Progress | undefined, now: number): Progress {
  return item === previous ? item : { ...item, updatedAt: Math.max(now, (previous?.updatedAt ?? 0) + 1) }
}

export function isDue(progress: Progress, today: Day): boolean {
  return progress.due <= today
}

/** The first block with a sentence that has not passed a Recall yet, or null when all are done. */
export function currentBlock(sentences: readonly Sentence[], progress: ProgressMap): number | null {
  const open = sentences.filter((sentence) => !progress.get(sentence.id)?.passedRecall)
  return open.length === 0 ? null : Math.min(...open.map((sentence) => sentence.block))
}

/** Consecutive practice days ending today, or yesterday if today has no practice yet. */
export function streak(days: ReadonlySet<Day>, today: Day): number {
  let day = days.has(today) ? today : addDays(today, -1)
  let count = 0
  while (days.has(day)) {
    count++
    day = addDays(day, -1)
  }
  return count
}
