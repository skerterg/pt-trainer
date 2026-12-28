import { describe, expect, it } from 'vitest'
import { addDays, currentBlock, gradeRecall, markLearned, stamp, streak, toDay } from '../src/lib/leitner'
import type { Progress, Sentence } from '../src/types'

const TODAY = '2026-12-22'
const inBox = (box: number): Progress => ({
  id: 1, box, due: TODAY, learnedOn: '2026-12-01', passedRecall: true, failedOn: null, updatedAt: 0,
})
const sentence = (id: number, block: number): Sentence => ({ id, block, en: '', pt: '', alt: [], introduces: [] })

describe('days', () => {
  it('uses the local date and crosses months, years and clock changes', () => {
    expect(toDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28')
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })
})

describe('gradeRecall', () => {
  it('climbs through 1, 3, 7, 14, 30 and 90 days, and stays in the last box', () => {
    let item = markLearned(1, TODAY)
    let day = TODAY
    const gaps: number[] = []
    for (let i = 0; i < 7; i++) {
      item = gradeRecall(item, true, day)
      gaps.push(Math.round((Date.parse(item.due) - Date.parse(day)) / 86_400_000))
      day = item.due
    }
    expect(gaps).toEqual([1, 3, 7, 14, 30, 90, 90])
    expect(item.box).toBe(6)
  })

  it('sends a fail to box 1, still due today', () => {
    expect(gradeRecall(inBox(5), false, TODAY)).toMatchObject({ box: 1, due: TODAY })
  })

  it('keeps a same-day retry in box 1, due tomorrow', () => {
    const failed = gradeRecall(inBox(5), false, TODAY)
    expect(gradeRecall(failed, true, TODAY)).toMatchObject({ box: 1, due: '2026-12-23' })
  })

  it('keeps the schedule when extra practice goes well before the due date', () => {
    const item = { ...inBox(3), due: '2026-12-27' }
    expect(gradeRecall(item, true, TODAY)).toEqual(item)
    expect(gradeRecall(item, false, TODAY)).toMatchObject({ box: 1, due: TODAY })
    expect(gradeRecall(item, true, '2026-12-27')).toMatchObject({ box: 4 })
  })

  it('moves up again on a later day', () => {
    const failed = gradeRecall(inBox(5), false, TODAY)
    expect(gradeRecall(failed, true, '2026-12-23')).toMatchObject({ box: 2, due: '2026-12-26' })
  })
})

describe('stamp', () => {
  it('dates changes, always later than the previous one, and leaves unchanged items alone', () => {
    const item = { ...inBox(1), updatedAt: 500 }
    expect(stamp(item, item, 900)).toBe(item)
    expect(stamp({ ...item, box: 2 }, item, 900).updatedAt).toBe(900)
    expect(stamp({ ...item, box: 2 }, item, 100).updatedAt).toBe(501)
    expect(stamp(item, undefined, 900).updatedAt).toBe(900)
  })
})

describe('currentBlock', () => {
  const all = [sentence(1, 1), sentence(2, 1), sentence(3, 2)]
  it('opens the next block only when every sentence has passed once', () => {
    const one = gradeRecall(markLearned(1, TODAY), true, TODAY)
    const two = markLearned(2, TODAY)
    expect(currentBlock(all, new Map())).toBe(1)
    expect(currentBlock(all, new Map([[1, one], [2, two]]))).toBe(1)
    expect(currentBlock(all, new Map([[1, one], [2, gradeRecall(two, false, TODAY)]]))).toBe(1)
    expect(currentBlock(all, new Map([[1, one], [2, gradeRecall(two, true, TODAY)]]))).toBe(2)
  })
  it('stays open when an already passed sentence fails later', () => {
    const passed = gradeRecall(markLearned(1, TODAY), true, TODAY)
    const failed = gradeRecall(passed, false, passed.due)
    expect(currentBlock([sentence(1, 1), sentence(3, 2)], new Map([[1, failed]]))).toBe(2)
  })
})

describe('streak', () => {
  it('counts back from today, or from yesterday before practice', () => {
    expect(streak(new Set(['2026-12-20', '2026-12-21', TODAY]), TODAY)).toBe(3)
    expect(streak(new Set(['2026-12-20', '2026-12-21']), TODAY)).toBe(2)
    expect(streak(new Set(['2026-12-20']), TODAY)).toBe(0)
  })
})
