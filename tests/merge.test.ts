import { expect, it } from 'vitest'
import { markLearned } from '../src/lib/leitner'
import { merge, parse, serialize, type SyncData } from '../src/lib/merge'

const data = (progress: [id: number, updatedAt: number, box: number][], rest: Partial<SyncData> = {}): SyncData => ({
  progress: progress.map(([id, updatedAt, box]) => ({ ...markLearned(id, '2026-12-22'), updatedAt, box })),
  days: [],
  dailyNew: 10,
  dailyNewAt: 0,
  ...rest,
})

const phone = data([[1, 100, 2], [2, 300, 1], [3, 5, 1]], { days: ['2026-12-22', '2026-12-23'] })
const laptop = data([[1, 200, 1], [2, 200, 4], [4, 5, 1]], { days: ['2026-12-21', '2026-12-22'], dailyNew: 30, dailyNewAt: 9 })

it('keeps the most recent answer, even if it is worse, and all practice days', () => {
  const merged = merge(phone, laptop)
  expect(Object.fromEntries(merged.progress.map((item) => [item.id, item.box]))).toEqual({ 1: 1, 2: 1, 3: 1, 4: 1 })
  expect(merged.days.sort()).toEqual(['2026-12-21', '2026-12-22', '2026-12-23'])
  expect(merged.dailyNew).toBe(30)
})

it('gives the same result in either order, and when repeated', () => {
  const merged = merge(phone, laptop)
  expect(serialize(merge(laptop, phone))).toBe(serialize(merged))
  expect(serialize(merge(merged, laptop))).toBe(serialize(merged))
})

it('does not let the default settings of a new device win', () => {
  expect(merge(data([]), data([], { dailyNew: 5, dailyNewAt: 1 })).dailyNew).toBe(5)
})

it('survives a round trip and refuses damaged data', () => {
  expect(serialize(parse(serialize(phone)))).toBe(serialize(phone))
  expect(() => parse('{}')).toThrow()
  expect(() => parse('{"progress":[{}],"days":[],"dailyNew":1,"dailyNewAt":0}')).toThrow()
})
